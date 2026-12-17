Polkadot Asset Hub — a `Credit` that outlived the rollback that was supposed to undo it

name  : Polkadot Asset Hub, XCM executor — `WithdrawAsset` leaking a fungibles `Credit` outside the transactional layer
date  : 2026-10-24 14:43 UTC (first supply erasure) → 26 Oct 11:54 UTC (fixed runtime live). Exploited in two waves, 24 and 26 October; dotUSD's recorded supply corrected on 30 October
impact: **$1,381,000 of Polkadot Treasury liquidity** (Parity, in DOT terms), of which **~$280,000 was recovered** from arbitrage bots run by ecosystem partners → **~$1.1M net**. No user funds touched; dotUSD stayed fully backed (PSM reserve of 4.21M USDT never moved). 4,060,101 dotUSD were deleted from recorded total supply while still sitting in the pool, and the DOT/dotUSD pool — whose only liquidity provider is the Treasury — was drained from 2.63M DOT + 2.73M dotUSD to ~46,000 of each. Without an on-chain rescue using the same mispricing deliberately, the figure would have been ~$5.4M
type  : an accounting invariant broken by execution order. In Substrate, `TotalIssuance` is meant to equal the sum of all account balances, and a `fungibles::Credit` is not an inert number — dropping it *writes* `DecreaseIssuance`. `WithdrawAsset` in the XCM executor collected the withdrawn credits into a binding declared **outside** `TransactionalProcessor::process(|| …)`. When the second asset of a two-asset withdrawal failed, the storage layer correctly rolled the debit back — and then the credit was dropped outside that layer, where its issuance decrement survived. Balance restored, supply destroyed, repeatable at will. The second half is economic: `pallet-assets::reducible_balance` returns `amount.min(details.supply)`, and the Hub's DEX reads pool reserves through it, so a supply figure below the pool's real holdings made the pool price dotUSD as scarce
src   : `paritytech/polkadot-sdk`, `polkadot/xcm/xcm-executor/src/lib.rs` at `eff6017465e6` (master immediately before the fix) — the `WithdrawAsset` arm verbatim in src.md §1, with the sibling `ReserveAssetDeposited` arm (§2) as the correct pattern
        fix: PR #11910, "XCM hardening - fix some regressions", merged 2026-06-25 as `764925dbff…` — the binding and the `holding` credit move inside the closure. src.md §5, fix.md §1. The regression it added is the clearest statement of the invariant anyone wrote: *"a partial-fail multi-asset `WithdrawAsset` must not leak a `Credit` imbalance across the transactional rollback and should preserve the `TotalIssuance == Σ balances` invariant."*
        introduction: PR #10384, merged 2026-02-16 — the refactor that made real imbalances flow through the executor instead of plain numbers
        PoC: none published, and none needed; the attack messages are on-chain and Parity reproduced the bug without Snowbridge. poc.md §1-§3 reconstructs message, mispricing and extraction, §4 marks what is source-verified vs reported

## What actually happened

    one XCM message  = WithdrawAsset([1000 dotUSD, 1 unit of an asset that must fail])
    execution        = dotUSD sorts first, withdrawn OK, credit collected into `withdrawn`;
                       the second asset fails → instruction errors → TransactionalProcessor rolls back
    the leak         = `withdrawn` was constructed before the closure, so it drops after it:
                       Credit::drop → DecreaseIssuanceWithEvent → supply -= 1000, permanent
    the repetition   = each message erases its own amount; 9 bursts over two days erased 4,060,101 dotUSD

Then the economic half, which is what turned a bookkeeping error into money:

    pool believes dotUSD held = min(real balance, recorded supply)   ← pallet-assets reducible_balance
    supply 153,884  vs  real balances 4,213,885 across 63 accounts
    ⇒ the pool prices its dotUSD reserve as if it held 153,884 instead of ~4M
    ⇒ dotUSD looks scarce in the pool; DOT is sold to it at a price nobody else would offer

Anyone could mint dotUSD 1:1 for USDT at the Peg Stability Module, feed it to the pool, and take DOT out
above fair value. The PSM's 4.21M USDT and every user wallet were untouched throughout.

## Timeline, with the part that hurts

    2026-02-16  PR #10384 merged to master — introduces the leak (not a security PR; a refactor)
    2026-06      reported through Parity's bug bounty; rated **medium**, because dotUSD had not launched
    2026-06-24  fix committed inside PR #11910 as "defense-in-depth: partial WithdrawAsset failure has no side-effects"
    2026-06-25  PR #11910 merged; backported to stable2603 on 26 June
    2026-07-03  stable2606 released **without the fix** — it had already been cut for the release branch
    2026-10-20  the reporter refers to PR #11910 in a public Polkadot Forum comment. Parity sees it, asks for
                removal, comment deleted hours later; Parity's assessment: it "may have provided attackers with
                sufficient context to identify and exploit the vulnerability"
    2026-10-22  fix backported to stable2606 (PR #13531) — three days before the attack
    2026-10-24  14:43 UTC: one bridge message erases 1 dotUSD, confirming the bug still works
                16:05-17:35: 203 Snowbridge messages from Ethereum in five bursts, 20 nested failing withdrawals
                each, erase 2.48M dotUSD; arbitrage bots buy the mispriced DOT; pool 2.63M → 1.28M DOT
                19:52 UTC: Runtime 2.5.1 proposed as OpenGov referendum 1960
    2026-10-26  01:07-05:04: four more bursts erase another 1.58M dotUSD (attacker ran its own relayer after
                Snowfork halted theirs on the 24th)
                11:54 UTC: Runtime 2.5.1 live, block 22,317,499, spec 2005000 → 2005001 — new burns stop,
                but the supply figure is still wrong and ~$4M is still extractable
                15:43 UTC: a Fellowship member (on-chain identity `bkchr`) empties the pool into a controlled
                account — 3.95M dotUSD, 55 iterations of mint/swap/redeem — which is the rescue
    2026-10-30  Runtime 2.5.2 (referendum 1961) rebuilds recorded supply from balances, no balance changed
    2026-11-09  ~$280,000 recovered from cooperating arbitrage operators → net ~$1.1M

## Corrections to the version of this that circulates

**The bug needed no bridge and no privilege.** Snowbridge was the delivery route (203 messages from Ethereum on
the 24th), and the early instinct was to blame it; Parity reproduced the failure with a local XCM, and the fix's own
regression test drives the executor directly "because going through extrinsic masks the issue". The bug is in the
executor, on the receiving chain, for any message from anywhere.

**The June fix did not "get left out because it was rated medium" — it missed a release cut-off.** Both are true and
the second is the mechanical one: PR #11910 was merged 25 June, backported to stable2603 on the 26th, and stable2606
— the line Asset Hub's runtime is built from — was released on 3 July without it, and was only patched on 22 October.
A medium rating justifies not blocking a release; nothing in the process noticed that a *merged security fix* had not
reached the branch that ships. The prdoc files it under "defense-in-depth" and the description talks about deposit
retries, dust and BLS keys. WithdrawAsset, supply and burned funds are not mentioned.

**"The hacker profited" is not established.** Parity is explicit: on-chain evidence has not shown that whoever used
the `WithdrawAsset` bug also took the arbitrage. The $1.381M is the Treasury's loss measured in DOT value, and the
money went to whoever ran the bots — including ecosystem partners who later returned ~$280k.

**"Users lost nothing" is true and also means everyone who holds DOT paid.** The pool's only liquidity provider was
the Polkadot Treasury, i.e. the community's balance sheet.

## Honest assessment

The bug is a two-line scoping error in a 2,000-line file, and it is invisible to every check except the one that was
written for it: "does the imbalance drop inside the transactional layer?" That is why the fix is not an `if` but a
move — `withdrawn`, `total_surplus` and the `holding.subsume_assets` call all go inside the closure, so the credit
can only be dropped where the rollback can still undo it. The regression test asserts the invariant in the only form
that matters: `TotalIssuance == Σ balances`, after a partial failure, with the executor driven directly.

What makes this incident worth keeping is the second-order failure. Parity had the fix, in master, four months before
the attack, with a test that names the exact hazard. It did not reach a production runtime, and no process check
caught a merged bounty fix missing a release branch. Then a researcher who had done everything right mentioned the
PR number in a public forum post, four days before the first message. The remaining protection was an invariant
nobody was asserting at runtime — `recorded supply == sum of balances` — which `reducible_balance`'s `min()` quietly
turned into a pricing input instead of a sanity check. A DEX that reads reserves through a "balance capped by supply"
accessor is trusting an accounting invariant it never verifies; make supply wrong and the pool becomes a
money-losing oracle.

Three things to carry: an imbalance type that writes on `Drop` makes every binding a potential state change, so scope
determines semantics; a fix in master is not a fix in production, and release branches need a "did every security
merge land here" check; and any consumer of `min(balance, supply)` should treat a supply shortfall as an alarm, not a
price.
