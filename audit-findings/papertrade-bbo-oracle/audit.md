Papertrade — a price feed that was correct, and a payout curve that was size-blind

name  : Papertrade (HyperEVM, chain 999) — synthetic perp venue, Martingaler LP; `PriceOracle` reading Hyperliquid's BBO mid through precompile `0x…080e`
date  : launch 2026-10-10 10:00 ET; activity 22:01–02:31 UTC into 2026-10-11; team statement 2026-10-11 15:42 UTC. **No code fix, no patch commit** — see below
impact: **~$1.28M net out of one account** (1,279,106.19 USDC more withdrawn than deposited, CertiK's reconciliation), LP drawn down from ~$5M to ~$2.4M. Gross at peak was ~$1.73M before a −$450K liquidation on the final batch. Team says most of it was returned through new accounts; nobody has verified that, and the examined wallet's withdrawals still exceed deposits by $1.28M
type  : **not a hack, not a code bug** — no unauthorised access, no broken invariant, no lossy arithmetic. A market-structure flaw: the settlement price for a synthetic position was the midpoint of Hyperliquid's inside quotes (*one* venue, *one* book), and the payout curve was deliberately made independent of position size. Two facts compose:
          1. ~0.12% of price movement costs ~$20M of ETH to buy on Hyperliquid — cheap relative to what a 1000× position pays for it;
          2. the asymmetric-impact haircut that was supposed to tax size (`term2`) had `referenceNotional = $100,000` hard-coded instead of the position's notional, so a $10M position paid **20× the dollars of a $500K position at the same haircut percentage** — the docs say this out loud, and it was a deliberate gas/per-trade design choice, not an oversight
src   : `docs.papertrade.xyz` **contract set 1** snapshot (last updated 2026-10-06 — pre-launch, pre-incident), preserved at `/v1/`, which publishes the entire pricing and settlement spec: `price = (bid + ask) / 2`, "PriceOracle reverts if the precompile returns zero or a crossed book (ask < bid), but it has no maximum-deviation, time-weighted-price, or lookback breaker", and the exact PnL formula with its parameters (src.md §1-§4)
        **There is no Solidity source.** CertiK states plainly: "Original Solidity/build remains unverified" — the on-chain implementation at `0x3997ffc8…` was analysed from collected disassembly (BBO read at PC `0x08f5`, midpoint arithmetic at `0x01ea–0x01f6`) and from historical call traces. No verified source, no build, no repository, therefore no pre-fix code excerpt and no patch diff can be quoted — and none is invented here. What replaces them: the v1 docs (a spec written by the developers before the exploit), the decoded receipts and traces, and the **contract set 2** docs diff, which is where the real change is recorded (src.md §6, fix.md §1)
        PoC: no attacker tooling published; the account's transactions are public and CertiK traced them. poc.md §1-§4 rebuilds the two-leg trade and **reproduces the settled payout to the last digit** from the documented formula; §5 separates source-verified, reported and derived

## Verdict: this is not a hack

Worth saying before anything else, because the label decides how the folder is read. Nothing here is unauthorised,
nothing is broken, no invariant is violated, no access control fails, no arithmetic overflows, no accounting drifts. A
price the protocol **chose** to trust was moved by about $3, and the protocol **paid out exactly as designed** — the
settlement reproduced in poc.md §2 matches the published formula to the last digit.

So: a well-capitalised trader found a venue that paid to be traded against, and took the money, legally, on the terms the
protocol published. The failure is in the design parameters — a size-blind payout against a single-book oracle — not in
the code. Calling it "hacking" is a category error, and a convenient one: it lets the design off the hook. The industry
label is "oracle manipulation" (DefiLlama files it that way); the accurate label is "arbitrage against a documented,
deliberate mispricing".

It also matters who won. The last batch lost $450K when the book refilled and **the market faded him** — smart money
buying the dip he created, and a 660× short that needed the manipulated price to persist for a few more minutes instead
met a liquidation. A protocol whose only real defence is that other traders are faster is not defending itself; it is
renting defence from the market, at a price the market sets.

## Who the counterparty was

Not a "hacker". HyperTracker's page for `0x2025137a…840e`, read 2026-12-18 (screenshot, two months after the incident):

    days tracked            714
    all-time PnL            +$12,613,731.30  (+306.21%)
    all-time volume         $14,297,143,768.49
    total equity            $3,320,765.82
    funding (net)           +$1,293.91
    current exposure        0.01x, "indecisive" — flat
    tags                    Tidal Whale / Money Printer

Press coverage of the incident at the time put the same account at ~$13.1M net profit on ~$14.2B of volume since
February 2025 (The Block, CertiK). The small differences are snapshot drift — an equity curve moves with open positions,
and these dashboards are third-party aggregations, not protocol records.

Three things follow, and none of them is a defence of Papertrade:

  - **$1.28M is about 10% of that wallet's lifetime PnL.** The eight-hour run was one good session for a professional
    who had done 10,000+ ETH fills on the venue supplying the price. Calling him an attacker while calling the venue a
    victim inverts the relationship: he was a paying customer of a book that quoted him terms he could act on.
  - **~0.09% of PnL per unit of volume** ($12.6M / $14.3B) is a high-turnover, short-horizon profile — maker liquidity,
    arbitrage, fast inventory turns. That is exactly the profile that can absorb a 0.12% push and sell it back, which is
    why §poc.md §5's "the market faded him" reading is the strongest one available.
  - **The standing position was $3.3M of equity, now flat.** Whatever the eight hours were, they were not a one-off
    gambit by someone who needed the money; they were a trade by someone who trades this size continuously.

What this does not establish: that the Papertrade trades were manipulation rather than informed short-horizon trading —
a profitable record is not proof of intent. It establishes the *category* of the counterparty, which is all the "hack"
label needs in order to fail.

## What the venue was

No order book, no matcher, no funding, no slippage. Every trade is a synthetic swap between the user and the Martingaler
LP. Open reads the BBO mid and locks it; close reads the BBO mid again and settles the PnL against the LP. Leverage up
to 1000×, per-position notional capped at $10M, directional open-interest headroom of +$1B per side with a keeper that
only re-targets outside a $900M–$1.1B hysteresis band. Profitable closes pay a 0.2bps deadband, an asymmetric-impact
haircut, and a 2% win fee. Losing closes mint PAPER.

## The trade, in one paragraph

Open a $10M ETH long with $10K of margin. Buy ~6,000 ETH on Hyperliquid, moving its inside quotes by ~$3 (0.12%).
Close the Papertrade position at the moved mid: with 1000× leverage, 0.12% of price is 1.2× the margin. Sell the ETH
back. Repeat 337 times over eight hours, and on the last batch open **thirty** shorts at 660× — $297M of notional,
each position just under the $10M ceiling — sell 6,590 ETH, and watch the mid fall $2.95.

The Hyperliquid leg is the price feed; the Papertrade leg is the payout. The cost of the first was ~$231M of turnover
and ~$52K of fees. The second produced $1.73M of profit, of which $450K was given back when thirty shorts could not be
closed at the manipulated price and were liquidated three hours later.

## Honest assessment

**"No code was broken" is true, and the label "hack" is doing damage.** The oracle returned exactly what Hyperliquid's book said, and the
docs had already named this risk: *"Papertrade accepts that residual risk when it reads BBO without a breaker."* A
protocol that documents its own attack path and ships anyway is not being deceived — it is making a bet on the cost of
moving Hyperliquid's book, and that bet was mispriced by roughly an order of magnitude, because $231M of turnover was
enough to move the mid 0.1% at will.

**The size-blind haircut is the finding that generalises.** Papertrade adapted Rollbit's market-impact model, whose
`term2` scales with the position's own notional so the haircut grows with size. They replaced it with a per-market
constant and documented why: at 1000× leverage, size-scaling "would push traders toward many small positions ... without
making the per-trade economics any better for anyone". That reasoning is about *gas*, and it removed the only control
that made the payout sublinear in exposure. Combined with a per-position cap and no per-account aggregate cap, exposure
became additive: thirty positions of $9.9M is $297M.

**The economic controls that did exist were the wrong order of magnitude.** The 0.2bps deadband is 2% of a 10bps move.
The haircut at 3.5bps keeps ~70% of the gain. Since the attack's move (0.1–0.12%) is 5–6× the deadband, every layer of
friction reduced the profit and none of them touched its sign.

**The one genuinely strong control was operational, and it is the one nobody credits.** The market had a permanent
retirement switch (`pauseMarket`, freezing the BBO for closes) and a global opens gate, plus a relayer that can decline
to relay. Whatever stopped the last batch — relayer gating, or simply the price reverting before the close settled —
the position ended in liquidation rather than a $250K payout. Asymmetric, discretionary and unverifiable, but it is
what ended the incident.

**On the "$1.28M returned" claim.** Two things make it hard to check: the claim is about *other* accounts, and the
loss-mints-PAPER mechanism means a losing account is also paid in a claim on the LP's future overflow. A trader who
"gives back" $450K of LP money and receives 17.6M PAPER in return has not necessarily disgorged anything — PAPER is a
claim on the same pool. Neither the return claim nor the LP's net loss was published with addresses or hashes.
