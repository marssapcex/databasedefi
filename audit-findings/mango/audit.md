Mango v3 — one price, written by one key, spent as collateral

name  : Mango Markets v3 (Solana, program 4MangoMjqJ2firMokCjjGgoK8d4MXcrgL7XJaL3w6fVg) — folder mango
date  : trade 2022-10-11 ; indictment 2023-01-09 ; convictions vacated / acquittal 2025-05-23 and 2025-05-28 ; government appeal pending (2d Cir. No. 25-1782)
impact: ~$110,000,000 withdrawn against a price the trader moved; ~$67M returned under a DAO governance deal, ~$47M retained; bad debt borne by the protocol's lenders and MNGO holders
type  : oracle-derived collateral — position value and unrealized profit both computed from a single price that one admin key writes, with freshness as the only check, and no borrow cap of any kind
src   : blockworks-foundation/mango-v3 @ main — program/src/oracle.rs, processor.rs (set_oracle, withdraw), state.rs (get_val, get_health, check_valid) — src.md §1-7
        fix: the v4 rewrite — state/stable_price.rs, state/bank.rs — fix.md
        PoC: none published; the trade is reconstructed in poc.md
        court: United States v. Eisenberg, No. 1:23-cr-00010 (AS) (S.D.N.Y.), Opinion and Order Dkt. 220 (2025-05-23), 784 F. Supp. 3d 579

## The design, in the code's own terms

Mango v3 was a margin exchange and a lending pool in one program. An account held cash, spot positions and
perpetual positions; `get_health` valued them and returned a single number; anything the account wanted to do —
trade, withdraw, borrow — was accepted if that number stayed non-negative. The number, then, was the protocol.
Everything below is about where one of its inputs came from.

Mango v3 supported three oracle types (`oracle.rs`): Pyth, Switchboard, and `Stub`. The stub oracle is the one that
matters, and it is three fields:

    magic, price, last_update

The `price` is written by `set_oracle`, which checks that the signer is the group admin and nothing else: no
comparison to the previous value, no cap on the move, no averaging window, no second source. `last_update` is
stamped with the current time, so the value is always "fresh". The risk engine then reads it verbatim —
`I80F48::from_num(oracle.price)` — and the only validity test the program applies to a price is `check_valid`:
`last_update >= now - 2 * valid_interval`. Freshness. Not correctness, not plausibility, not stability.

The MNGO markets ran on that stub, priced off-chain from the MNGO books on FTX, AscendEX and Serum.

## What the trader did

The record (indictment, CFTC complaint, trial evidence, and the court's own summary) describes three moves.

**Fund both ends.** Two Mango accounts were opened and funded with about $5,000,000 USDC between them. One went
long MNGO-PERP; the other went short roughly the same size. Offsetting positions are not a hedge the program
understands — it values each account on its own — but the pair means the squeeze's cost to the short side accrues
to the same owner, and the net exposure left open is small.

**Walk the price up, tick by tick.** Buying MNGO on the three venues that fed the stub oracle lifted each venue's
book: clear the best ask, the next ask is higher, repeat. The stub price was rewritten as the aggregate moved, each
write legitimate to the program because it was current. The reported result is roughly a 13-fold rise within about
30 minutes (CFTC), described elsewhere as more than 1,000% inside 20. Because `get_val` multiplies the position by
that price and folds the unsettled profit into the account's value, the long account's *collateral* rose with it —
unrealized, immediate, undiscounted, counted at full weight in `get_health`.

**Borrow out.** `withdraw` with `allow_borrow` enabled, repeatedly, across SOL, BTC, USDC, USDT and SRM, gated by
one inequality: `check!(health >= ZERO_I80F48, ...)`. There is no per-token borrow limit, no per-window cap, no cap
relative to the depth of the market whose price moved — grep the whole v3 program for `borrow_limit`,
`deposit_limit`, `withdraw_limit`, `max_borrow` or `supply_cap` and there is nothing to find. Over
$100,000,000 left the platform. When the price fell back minutes later, the short account was the profitable side,
and that paper gain was borrowed against too.

So: nothing was broken, nothing was forged, no key was stolen. The program was asked a question it was built to
answer, was given an input it had no way to question, and answered yes.

## What was actually wrong — five lines of design

1. **A price is a single key's opinion.** `set_oracle` accepts any number from the admin. The security of every
   account on the platform reduces to the operational discipline of whoever holds that key and the integrity of the
   off-chain aggregation behind it — neither of which is in the program, and neither of which was auditable by a user.
2. **The only property tested is freshness.** `check_valid` asks whether the number is recent. A price can be 13x
   off and pass every check the program performs, because recency is the only one it performs.
3. **Unrealized profit is collateral at full weight.** `get_val` computes the position's value and its unsettled pnl
   from the same price; `get_health` adds both. There is no delay, no haircut on gains created within a window, no
   requirement that a gain survive one block. This is the specific line that turns a price move into spendable money.
4. **No caps on what can be borrowed, per token or per window.** The only constraint is account health, which is the
   thing being manipulated. A protocol whose solvency ratio is the manipulated variable has no independent limit.
5. **No self-generated-collateral check.** The program never asks whether the price it is using was produced by the
   account that benefits. Two accounts, one owner, one of them the buyer that moved the mark — invisible to a
   program that sees only positions and prices.

The "code is law" argument did not have to invent anything: those five facts are the code.

## The court

The United States charged Avraham Eisenberg on 2023-01-09 in the Southern District of New York with commodities
fraud, commodities manipulation and wire fraud. After a nine-day trial a jury convicted him on all three counts in
April 2024. He moved under Federal Rule of Criminal Procedure 29 for a judgment of acquittal, and on 2025-05-23
Judge Arun Subramanian granted it in a 35-page opinion, Dkt. 220, reported at 784 F. Supp. 3d 579.

The two commodities counts were **vacated for want of venue**. The court applied the Second Circuit's two-step —
identify the conduct constituting the offense, then locate it — and found that the government had not placed any
essential conduct in Manhattan. He traded from Puerto Rico; he did not call, email or travel to New York; the
platform had no New York tie. The government's two hooks were a compliance vendor in Manhattan used by AscendEX,
which noticed the trading, and a Mango user in Poughkeepsie who tried to withdraw during the squeeze; the court held
neither was an essential element of the offense. It said plainly what that disposition means, quoting *Smith v.
United States*, 599 U.S. 236 (2023): reversal on venue "plainly does not resolve the bottom-line question of
criminal culpability". The counts may be brought again where the conduct occurred.

The wire fraud count ended differently — with a **judgment of acquittal**, entered 2025-05-28 (Dkt. 223) — because
the court found insufficient evidence of a materially false statement. Its reasoning is the part that outlives the
case. Mango Markets had, at the time, no terms and conditions, no policy against manipulation, and no rule requiring
a borrower to repay; the consequence of not repaying was liquidation, which is an outcome, not a promise. On the
government's theory that the borrow button implied an intent to repay: "there were no terms and no negotiations.
There was just the word 'borrow.' That word could have been 'Access Collateral,' 'Utilize Assets,' or anything else
for that matter." And on collateral value: the platform computed the value itself, so clicking withdraw represented
nothing untrue.

It is important not to overstate the result. The court rejected the defence's other arguments — that the evidence
did not show manipulative intent, that the rule of lenity applied, that the jury was misdirected, that the inflated
collateral was immaterial. It found the evidence sufficient that "Eisenberg's manipulation increased the value of his
collateral on Mango Markets, which in turn caused the platform's algorithm to permit him to borrow and withdraw far
more cryptocurrency than he otherwise would have been allowed to." So: not innocent in substance, and not convicted
of anything that stands, for two different reasons — the commodities counts because they were tried in the wrong
place, the wire fraud count because the platform had said nothing that could be made false.

The government noticed an appeal on 2025-07-22 (Dkt. 228); it is Second Circuit No. 25-1782, with the government's
brief filed 2025-12-22 arguing that "borrow" carries an intent to repay and that Mango's user guide set expectations.
The SEC and CFTC civil actions have been stayed pending that appeal. Until the Second Circuit rules, the only thing
that can be said with certainty is this: an acquittal on the merits cannot be retried, a vacatur for venue can.

## The part that is not a legal question

The ruling does not say the trade was harmless, and the code does not become correct when a court finds no one to
punish. What the opinion establishes is narrower and more useful for builders: an automated system's acceptance of a
transaction is not a representation by the user, and a permissionless protocol without published rules has a very
thin fraud case to work with. The corollary is that the protocol must defend itself in code, because after the fact
there may be nothing else.

v4 is that defence, written by the same team years later (fix.md): the price used for health is a smoothed, delayed
`stable_price` that cannot follow a squeeze, borrows are capped per token per time window, and collateral weights
shrink as a bank fills. None of it is exotic. All of it was absent in v3, and all of it was absent for the ordinary
reason — the protocol was designed to be permissionless and liquid, and every one of those controls costs some
liquidity or some latency.

## Timeline

    2022-10-11        two accounts funded with ~$5M USDC; offsetting MNGO-PERP positions; MNGO bought on FTX,
                      AscendEX and Serum; stub oracle rewritten as the aggregate rose ~13x over ~30 minutes;
                      >$100M withdrawn against the inflated collateral; price falls, short leg borrowed against too
    2022-10-12..15    ~$67M returned after an on-chain governance vote; ~$47M retained, described by the trader as
                      a bounty for a disclosed design flaw
    2022-12-27        arrested in Puerto Rico
    2023-01-09        three-count indictment, S.D.N.Y.
    2024-04           convicted on all three counts after a nine-day trial
    2025-05-23        Rule 29 granted (Dkt. 220): commodities counts vacated for venue, acquittal on wire fraud
    2025-05-28        judgment of acquittal entered (Dkt. 223)
    2025-07-22        government files notice of appeal (Dkt. 228)
    2025-12-22        government briefs the Second Circuit (No. 25-1782)
    2026              appeal pending; SEC and CFTC civil cases stayed behind it
