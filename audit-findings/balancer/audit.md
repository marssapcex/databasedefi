Balancer — a rounding that paid out zero, and a rate that forgot itself at zero supply

name  : Balancer V2 Boosted Pools — ERC4626 / Aave Linear Pools and the Composable Stable Pool that reads their rate — folder balancer
date  : reported 2023-08-11 via Immunefi; public warning 2023-08-22; exploited 2023-08-27 (Balancer and Beethoven X); a second, unrelated front-end incident 2023-09-20
impact: at disclosure, ~$242M of TVL was reachable — about 20% of Balancer's ~$1B — and ~$40M of it was still reachable after mitigation. It was then exploited anyway: ~$0.9-1.0M drained from Balancer and ~$1.1M from its fork Beethoven X (~$2.12M combined), five days after the warning
type  : precision / rounding with an accounting side effect — `_downscaleDown` returns zero for a dust output while the input still credits the pool's BPT balance, inflating the rate; and when virtual BPT supply reaches zero the maths falls into an initialisation branch that prices everything 1:1. `batchSwap` lets both happen with no capital
src   : balancer/balancer-v2-monorepo — pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol (`_downscaleDown`), pkg/pool-linear/contracts/LinearMath.sol (the `bptSupply == 0` branches), pkg/pool-linear/contracts/LinearPool.sol (swap dispatch, `_getVirtualSupply`) — src.md §1-3
        PoC: immunefi-team/bugfix-reviews-pocs — test/Balancer/rounding-error-aug2023/BalancerPoC.sol and src/Balancer/rounding-error-aug2023/AttackContract.sol, quoted verbatim in poc.md
        fix: no patch exists for the deployed Linear Pools — see fix.md. The remediation was pause + Recovery Mode + wrapper replacement + V5 redeploy, and Balancer said so itself

## Two figures in the record, and one correction

The report and the reward are documented by Immunefi's own bug-fix review: whitehat
**GothicShanon89238**, submitted **2023-08-11**, and a bounty of **1,000,000 USDC** — described as the
largest Balancer has paid. Balancer's own September 2023 write-up separately records **$130,000** to
the same researcher for the related "rate provider manipulation" finding that came out of the same
engagement. Both figures appear in primary sources; they are most likely two payouts for two reports
(the first low-severity, escalated to critical), and this folder records both rather than picking one.

The correction that matters more: **the vulnerability was not stopped.** Balancer warned on
2023-08-22, paused what it could, and 95% of LPs withdrew — but Linear Pools deployed in 2021-22 were
outside Balancer's pause window, and on **2023-08-27** attackers took roughly $900K-1.0M from Balancer
and about $1.1M from Beethoven X, a fork, using the disclosed mechanism. The bounty bought a
four-day head start, not immunity.

## What a Linear Pool is, and where the rounding lives

A Linear Pool holds three things: a **main** token (DAI), a **wrapped** yield-bearing version of it
(waDAI), and the pool's own **BPT**. The BPT supply is minted in full at initialisation
(`_INITIAL_BPT_SUPPLY = 2**112 - 1`) and held by the pool, so the *circulating* supply is
`totalSupply - bptHeld`, the "virtual supply". Everything in the pool is priced against it.

    rate = (nominal main balance + wrapped balance) / virtual supply

Swaps between main and wrapped are meant to be one-for-one plus the wrapper's own rate. BPT can be
swapped for either of them, in both directions, and everything is normalised to 18 decimals through a
**scaling factor** — `1e12` for a 6-decimal token like USDC. The scaling helpers are four one-line
functions, and one of them is the bug (src.md §1):

    function _downscaleDown(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
        return FixedPoint.divDown(amount, scalingFactor);
    }

`divDown` is integer division. For USDC, a nominal amount below `1e12` downscales to **zero**. That is
correct in isolation — you cannot send a fraction of a wei — and it is what the exploit walks through.

## Bug one, as the PoC describes it

The whitehat's summary is one sentence long: *"when a user attempts to exchange 1 wei of the Wrapped
token, the pool only deducts 1 wei from the underlying token"* — because the computed output is dust,
`_downscaleDown` returns 0, and the pool takes the input and gives nothing.

The accounting consequence is what matters. A swap of BPT-in / main-out with `amountOut` rounded to
zero still **credits the pool with the BPT input** — it is recorded as an increase in the BPT balance,
which *reduces the virtual supply*. Numerator unchanged, denominator down, so `rate` goes **up**.
Repeat it twenty times in one `batchSwap` and the rate is no longer a market fact; it is a number the
attacker set.

## Bug two: the zero-supply branch

`LinearMath` has an initialisation branch in every BPT function, and it reads like this (src.md §2):

    if (bptSupply == 0) {
        // BPT typically grows in the same ratio the invariant does. The first time liquidity is added
        // however, the BPT supply is initialized to equal the invariant …
        return _toNominal(mainIn, params);
    }

That is right the first time a pool is used, when supply genuinely is zero because nothing exists yet.
But `bptSupply` here is the **virtual** supply, and by draining the pool's BPT holding an attacker can
drive it to zero on a live pool. Then every subsequent conversion — BPT in, main out, and the reverse —
takes the initialisation path and prices at ~**1:1 nominal**, ignoring the rate entirely.

So the two bugs point in opposite directions, which is what made the attack profitable rather than
merely destructive: bug one **pumps** the rate, so the parent Composable Stable Pool — which caches
each constituent pool's rate and trusts it — pays out too much for the inflated Linear-Pool BPT; bug
two **resets** the rate to 1:1, so the attacker repays the BPT they borrowed at the un-pumped price.

## Why it needed no capital, and no fee

Three properties of the design, all of them features:

    flash swaps        `batchSwap` settles at the end of the transaction, so the attacker can borrow
                       BPT from the pool, trade with it, and return it in the same call
    no fee when balanced
                       Linear Pools charge only when the main balance leaves its target band, so the
                       whole loop — including hundreds of dust swaps — is free
    a huge BPT balance Linear Pools pre-mint `2**112 - 1` BPT, so "borrowing" enough BPT to move the
                       rate is always possible

## The attack, in the form that was reported

**Step 1.** Flash-swap BPT for main and wrapped tokens inside the Linear Pool, pushing both balances
towards zero — this is what makes the dust arithmetic dominate.

**Step 2.** Many `GIVEN_OUT` swaps between wrapped and main at amounts small enough that
`_downscaleDown` returns 0. The pool takes the input, pays nothing, and the BPT balance rises: the
rate falls or rises depending on direction, and here it is aimed.

**Step 3.** With the rate displaced, the parent `bb-a-USD` Composable Stable Pool — which reads and
caches the constituent rate — exchanges the inflated bb-a-token for the others at the wrong price.

**Step 4.** Drive the virtual supply to zero so the initialisation branch takes over, then repay the
flash-swapped BPT at ~1:1 against the pumped rate. Whatever the difference is, is the profit.

The published PoC simplifies this to a single direction (`swapDecrease`, twenty dust swaps per call,
500 calls) against `bb-a-DAI` on a mainnet fork at block 17,893,427 and reports **320,891 DAI** taken
in one transaction with **no starting capital**.

## What actually happened in the wild

2023-08-27 was not the PoC; it was the same class of arithmetic used with both `GIVEN_IN` and
`GIVEN_OUT` — the second direction Balancer had not fully explored — against pools that could not be
paused. SlowMist's reconstruction of one transaction: 300,000 USDC flash loan from Aave, ~94,508 USDC
in, ~59,964 bb-a-USDC + 68,201 bb-a-DAI + 74,280 bb-a-USDT out, exit to underlying, repay, **~108,843
USD profit**. Across Balancer and Beethoven X the total is put at ~$2.12M. Then on 2023-09-20 the
Balancer front end itself was altered, zeroing balances of users who interacted with it — a different
failure, recorded here only so the two are not confused.

## The fix, which is not a diff

Deployed Linear Pools had no upgrade path and, unlike V5 Composable Stable Pools, no Recovery Mode:
Balancer could not pause them, and said so. The remediation was therefore layered (fix.md):

    Recovery Mode on V5 Composable Stable Pools     swaps off, proportional exits still possible
    wrapper replacement                             the affected pools' wrapped tokens were upgradeable
                                                    — their implementations were swapped to block
                                                    swaps while still allowing unwrapping
    a withdrawal UI + a published pool list         for everything else, the only move was to leave
    V5 redeployment                                 invariant bounds enforced on rate manipulation, a
                                                    single exempt-yield flag, donation-resistant wrappers

The code-level lessons are sharper than the operational ones, and both were available before the
incident:

    a division that can return zero is a control-flow branch, not a rounding nuisance — any pool
    accounting that credits an input against a zero output must revert

    an initialisation branch keyed on a *derived* quantity (virtual supply) is reachable on a live pool
    — `supply == 0` must mean "not yet initialised", never "everything has been withdrawn"

## The sequel, and why this case stays in the collection

In November 2025 the same arithmetic family — `_upscale`'s `mulDown`, applied to balances whose
magnitude had been pushed down until truncation dominated — drained $120M+ from Balancer V2 stable
pools and forks, with the exploit walking `amount * scalingFactor mod 1e18` to maximise the discarded
remainder. Different function, different pools, identical shape: **a fixed-point helper that rounds in
one direction is a price oracle for anyone who can choose the magnitude of the inputs.**

Two years apart, with a $1M bounty and a public post-mortem in between, the lesson did not take,
because the lesson was filed as "rounding error" instead of "the pool trusts arithmetic that is only
approximately true, and an attacker can choose where the approximation lands". That is the sentence
worth keeping.
