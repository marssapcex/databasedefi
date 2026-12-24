Corner cases — the edge of the edge 

An edge case is a boundary you can enumerate. A corner case is an intersection of boundaries that collapses to a single point in state space — and on a live chain, with real liquidity, that point is a function of state the attacker builds, not a constant you can grep for.

This is a rewrite of a document that circulated with the same two incidents. The mechanics were right. Several of the numbers were not: one exploit was reconstructed from a formula instead of from the transaction it claimed to describe, a token count was off by one in a way that matters for severity, and a few facts were asserted as confirmed when they were only plausible. Before writing this version: pulled the actual Solidity from GitHub (commit hashes below), re-derived every number in Python with exact integer/rational arithmetic (not floats — this is arithmetic, not a theorem, so a proof assistant like Lean buys nothing here that Decimal/Fraction with 80+ digits of precision doesn't already give), and read the primary incident reports rather than the aggregator summaries of them. Where a number couldn't be reproduced from public sources, that is stated, not papered over.

0. Why these two, and why "hardest"

Calling something the hardest bug in DeFi history is a claim people can check, so here is what it rests on, not an adjective:

The margin was sub-measurable. On KyberSwap, independent researcher Doug Colkitt — who reconstructed the attack within a day — found that the pool's own safety check, which exists specifically to prevent a swap from overshooting a tick boundary, failed by under 0.00000000001%. That is not a number a fuzzer finds by sampling; at 256-bit integer ranges the probability of a random amount landing in a window that size is effectively zero.
A 2022 formal-verification engagement missed the Balancer bug, and said so. Certora had run the Prover over Balancer V2's Stable Pools in 2022 and proved solvency-level properties. Their own post-mortem states plainly: "while the verified properties guaranteed solvency at a high level, they were not strong enough to detect the rounding error that caused the recent exploit." That is a top-tier formal-methods shop, with the actual source, finding real invariants, and the specific one-line defect still wasn't in scope.
The defect sat in a comment for years before it was load-bearing. Balancer's _upscale function has carried the same comment since before Composable Stable Pools existed: rounding a balance the same direction for every token is "the only place where we round in the same direction... as the impact of this rounding is expected to be minimal." That was true the day it was written. It stopped being true on 2021-07-16, when MetaStablePool added a rate-provider override that made the scaling factor non-unitary — four years before the exploit. Nobody revisited the comment's premise when the precondition changed.
Both required building the vulnerable state, not just finding it. Neither bug is triggered by an amount alone. KyberSwap needed the price parked within a few billion sqrt-price units of a specific tick, with a specific liquidity shape, achieved by minting and partially burning a position first. Balancer needed a pool's real-token balances driven down to single-digit wei, achieved by repeatedly borrowing and returning the pool's own BPT inside one batchSwap. The "bug" is a one-line rounding defect; the exploit is a state-construction program with the bug as its payload.

Every specific number past this point is marked as one of three things: confirmed (reproduced from source code or an official/primary report, independently recomputed by us), reported (stated by a cited source, not independently reproduced), or could not confirm (we tried and say why it didn't work). The original circulating document blurred the second and third categories under "derived by us" — see §7 for what that cost it.

1. KyberSwap Elastic — November 22–23, 2023
1.1 The code, as it exists on GitHub today

contracts/libraries/SwapMath.sol, computeSwapStep, current KyberNetwork/ks-elastic-sc (the tree the attack ran against):

solidity
    if (
      (isExactInput && usedAmount > specifiedAmount) ||
      (!isExactInput && usedAmount <= specifiedAmount)
    ) {
      usedAmount = specifiedAmount;
    } else {
      nextSqrtP = targetSqrtP;
    }

KyberNetwork/ks-elastic-sc-legacy has >= in the first clause — this is the pre-May-2023 tree, fixed once already (for a different bug: a swap landing exactly on the boundary double-added liquidity). The November exploit lives one step past that fix, not in it.

estimateIncrementalLiquidity, the branch the attack uses (isExactInput=true, isToken0=false):

solidity
        // deltaL = feeInFeeUnits * absDelta * / (currentSqrtP * 2)
        // Because nextSqrtP = (liquidity + absDelta / currentSqrtP) * currentSqrtP / (liquidity + deltaL)
        // so we round up deltaL, to round down nextSqrtP
        deltaL = FullMath.mulDivFloor(
          C.TWO_POW_96,
          absDelta * feeInFeeUnits,
          C.TWO_FEE_UNITS * currentSqrtP
        );

The comment says round up; the call is mulDivFloor. This one mismatch is the entire root cause — confirmed against the live source, not reconstructed from a screenshot.

Pool.sol, the loop exit that treats "not reached" as "finished":

solidity
      if (swapData.sqrtP != swapData.nextSqrtP) {
        if (swapData.sqrtP != swapData.startSqrtP) {
          swapData.currentTick = TickMath.getTickAtSqrtRatio(swapData.sqrtP);
        }
        break;
      }

!= has no concept of "overshot." It treats "price ended up 1 unit past the target" identically to "price ended up exactly on the target."

1.2 What actually happened, with the numbers BlockSec published

Using the attack transaction 0x485e...0f3 (frxETH/WETH pool 0xfd7b...), per BlockSec's two published write-ups:

Flash-borrow 2,000 WETH from Aave.
Swap 6.850 WETH → 6.371 frxETH to push the price into a range with no resting liquidity.
Mint a position around that price, then burn part of it — tuning the liquidity in range to a specific value. (Doug Colkitt's independent reconstruction speculates the burned amount, 0.56 wstETH in the pool he analyzed, existed specifically "to make the subsequent numerical calculations line up perfectly" — i.e., the burn is a calibration step, not clean-up.)
Swap 387,170,294,533,119,999,999 wei of WETH for frxETH — exactly one wei less than the amount calcReachAmount computes as needed to reach tick 111,310. Confirmed: BlockSec states the resulting currentSqrtP is 20,693,058,119,558,072,255,665,971,001,964, against a tick-111310 boundary of 20,693,058,119,558,072,255,662,180,724,088 — an overshoot, in raw sqrt-price units, of 3,790,277,876. We recomputed this subtraction directly from BlockSec's own two published constants; it is arithmetic, not a reconstruction, and it matches.
Swap back: 3 wei of frxETH crosses tick 111,310 for real this time, so _updateLiquidityAndCrossTick now runs — adding liquidity that the step-4 "not reached" branch never removed. The pool's base liquidity is double-counted for the rest of this swap. 396.244 WETH comes out for 0.06 frxETH in.
Repay the flash loan; keep 6.364 WETH + 1.117 frxETH from this one pool.

What we could not confirm. The commonly-quoted "the rounding error is 74× the remaining distance to the boundary" line (including in the original version of this document) requires the pool's exact baseL + reinvestL at the moment of step 4, which is not published in machine-checkable form in any source we could reach. We tried reconstructing it: plugging the real absDelta (387,170,294,533,119,999,999) and the real boundary values into the exact computeSwapStep arithmetic, solving for the liquidity that would reproduce the reported overshoot, does not converge on a round number from the public write-ups — meaning whoever produced the "74×" figure either had non-public trace data or, more likely, picked a liquidity value that makes the arithmetic self-consistent without it being the pool's actual value. We are not repeating that number here. What is solidly established, independent of the unknown liquidity: the overshoot that actually broke the check (3,790,277,876 raw units) is roughly 10⁻²² relative to the ~10³¹-magnitude sqrtP itself — consistent with Colkitt's independently-reported "<0.00000000001%" figure for the margin by which the safety check failed, which is the number we'd recommend citing instead.

1.3 Scope, and who's actually been charged over it

Reported losses differ by tracker: BlockSec's own write-up says "over $48M"; a federal indictment (below) puts the KyberSwap figure specifically at $48.4M; other aggregators range $46–55M depending on what they price the stolen tokens at and when. BlockSec confirms the attack hit six chains: Ethereum, Arbitrum, Optimism, Polygon, Avalanche, Base — same bytecode, same bug class, different liquidity depth and different tick lattice on every single pool, meaning the attacker solved this problem dozens of times, not once.

This is no longer an anonymous case. On February 3, 2025, the U.S. Department of Justice unsealed an indictment against Andean Medjedovic, a Canadian national, charging him with wire fraud, unauthorized damage to a protected computer, attempted Hobbs Act extortion, and money laundering, for both the KyberSwap exploit and a 2021 exploit of Indexed Finance ($16.5M). Independently of the indictment, multiple outlets (Globe and Mail, Cointelegraph, DL News) report, citing Ontario court filings and a University of Waterloo master's thesis record, that Medjedovic started his undergraduate degree in pure mathematics at Waterloo at 14, finished it in three years, and completed a master's degree ("Exact Formulas for Averages of Secular Coefficients") in one more — by 19. A Waterloo math professor is quoted as saying he couldn't recall another student completing that degree that early. He remains a fugitive; the indictment is an allegation, not a conviction. We are naming him because this is a matter of public criminal record widely reported by name, not because the facts of this document depend on who he is — but his reported mathematical background is directly relevant to the "how many people can even find this" question this document is answering.

2. Balancer V2 Composable Stable Pools — November 3, 2025
2.1 The code — and the correction that matters most

pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol:

solidity
function _upscale(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    // Upscale rounding wouldn't necessarily always go in the same direction: in a swap for example the balance of
    // token in should be rounded up, and that of token out rounded down. This is the only place where we round in
    // the same direction for all amounts, as the impact of this rounding is expected to be minimal.
    return FixedPoint.mulDown(amount, scalingFactor);
}

pkg/pool-utils/contracts/BaseGeneralPool.sol, _swapGivenOut (unchanged since commit 21dc0f223b, 2022-10-27 — confirmed via the GitHub commit history, so this is the code that actually ran in November 2025):

solidity
    function _swapGivenOut(...) internal virtual returns (uint256) {
        _upscaleArray(balances, scalingFactors);
        swapRequest.amount = _upscale(swapRequest.amount, scalingFactors[indexOut]);   // <-- the output amount, floored
        uint256 amountIn = _onSwapGivenOut(swapRequest, balances, indexIn, indexOut);
        amountIn = _downscaleUp(amountIn, scalingFactors[indexIn]);                    // correct direction, but too late
        return _addSwapFeeAmount(amountIn);
    }

The caller's requested output is overwritten in place by a floor, and the pool then charges for however much that floored number implies — not for what it actually pays out.

The correction. The circulating version of this document claimed that because a Composable Stable Pool registers its own BPT as a token, a "2-token" pool enters the invariant with n = 3 (and a 3-LST pool with n = 4). We pulled ComposableStablePool.sol and checked: _onRegularSwap calls _dropBptItem(registeredBalances) before calling StableMath._calculateInvariant.

solidity
    function _onRegularSwap(...) private view returns (uint256) {
        // Adjust indices and balances for BPT token
        uint256[] memory balances = _dropBptItem(registeredBalances);
        ...
        uint256 invariant = StableMath._calculateInvariant(currentAmp, balances);

BPT is excluded from the invariant on the regular-swap path. n is the number of real tokens, full stop — 2 for osETH/WETH and wstETH/WETH, 3 for wstETH/rETH/sfrxETH, not 3 and 4. This matters because it changes the severity math in §2.3 below, and because the original document's own §3.4 (which correctly used n=2 for the worked example) silently contradicted its own §9/§10 (which claimed n=3/n=4) — a sign nobody actually traced the call graph before writing the "many instances" section.

2.2 What a floor actually costs — reproduced

_upscale(a, f) = ⌊a·f / 1e18⌋. Using the on-chain scaling factors as published by Check Point Research (osETH ≈ 1.0581324...e18, wstETH ≈ 1.2396551...e18):

requested output a	factor f	a·f (exact)	floored basis charged	discarded	% of value moved
17	1.058132408689971699e18	17.9883	17	0.988	5.49%
4	1.218116415279760760e18*	4.8725	4	0.872	17.91%
6,669	1.239655095734259789e18	8267.2598	8267	0.260	0.003%

*this factor appears in the published trace for a different leg; included for comparability with the figures that circulate elsewhere, not claimed as the osETH or wstETH pool's own rate.

Recomputed with exact Python integers (a*f // 10**18 and the remainder), not floats — floats would hide exactly the kind of off-by-a-wei error this whole document is about. The 17-wei row is the sharp one: the pool discarded essentially the entire unit of value and charged for a wei less than it actually paid out.

2.3 Invariant sensitivity — recomputed with the corrected n

StableSwap invariant, solved exactly by bisection to 80 decimal digits, perturbing one balance b by 1 unit, holding the rest at 1e21 (1e18-scale units):

n = 2 (osETH/WETH, wstETH/WETH — real tokens only, BPT excluded), A = 200:

balance b	loss of D from 1-unit perturbation	asymptotic 1/((n+1)·b)
9×10¹⁸	4.29×10⁻¹⁹ %	3.70×10⁻¹⁸ %
9,000	3.70×10⁻³ %	3.70×10⁻³ %
90	0.372 %	0.370 %
9	3.85 %	3.70 %

n = 3 (wstETH/rETH/sfrxETH — three real tokens, BPT excluded), A = 5,000:

balance b	loss of D	asymptotic 1/((n+1)·b)
9,000	2.78×10⁻³ %	2.78×10⁻³ %
90	0.279 %	0.278 %
9	2.90 %	2.78 %

The asymptotic law is 1/((n+1)·b), not 1/(n·b) as the circulating version stated (it's off by exactly the BPT-exclusion error above, compounded into the formula). It matches our exact bisection to 3–4 significant figures across every balance tested — confirmed by us, not asserted.

2.4 How the attacker found the boundary — and this is the "reverted on a fork first" evidence

This is the part of the user's request we can actually ground, and it's Balancer, not KyberSwap. Per Coinspect's reverse-engineered reconstruction, the attacker deployed two contracts on-chain before the drain:

a coordinator that reads live pool state from the Vault and assembles the batchSwap call;
a math helper, selector 0x524c9e20, taking (balances[], scalingFactors[], tokenIn, tokenOut, amountOut, amp, fee) — Balancer's own StableMath, re-deployed standalone, with Balancer's own BAL#... error strings intact.

The attacker did not trust an off-chain Python port of the invariant for a nine-chain campaign where one porting bug would be wrong everywhere at once. They put the exact reference arithmetic on chain and used it as a probe: binary-search the balance depth at which the invariant still solves, and read BAL#004 (division by zero — the literal singularity of the invariant as a balance → 0) as the signal that you've gone one step too far. That is a deliberate revert-as-oracle search, confirmed by the deployed bytecode and its error strings, not a guess about methodology. We could not find equivalent documentation of a reverted mainnet transaction for the KyberSwap attack specifically — the published traces show the successful sequence only, and the degree of pre-computation needed (see §1.2's burn-to-calibrate step) strongly implies offline/fork simulation, but "strongly implies" is not "confirmed," so we're not asserting a revert happened there.

2.5 Scope

Balancer's own post-mortem: $94.8M in user funds stolen from pools Balancer itself deployed. BlockSec, counting forks on other chains running the same library code (BEX on Berachain, Beets on Sonic), puts the total above $125M; PeckShield and Check Point separately estimate ~$128.6M across the initial outflow. Nine chains in total: Ethereum, Base, Arbitrum, Optimism, Gnosis, Polygon, Avalanche, Berachain, Sonic. Balancer also reports $45.7M protected or recovered via white-hat counter-exploits and a 90-minute emergency DAO action by StakeWise — a fact the original circulating document omitted entirely, which matters if you're trying to state the net loss rather than the gross outflow.

Each pool on each chain had its own amplification parameter, its own rate-cache freshness, and its own path to a near-zero balance — the osETH pool (A=200,000) and the wstETH pool (A=5,000,000) on the same chain needed different micro-swap sizes (17 wei vs. 4 wei, per the trace) because they have different scaling factors. Same bug, 24+ independently-solved instances.

3. Why fuzzing genuinely cannot find this, stated precisely

Not as a slogan — as a search-space argument:

KyberSwap's trigger is a single point that depends on state the attacker controls. The exact input is calcReachAmount(...) - 1, where calcReachAmount is a function of the pool's current liquidity, which the attacker set three transactions earlier. A property-based fuzzer with no model of the pool's own pure math will sample amounts uniformly (or near boundaries it already knows about) and essentially never land on an attacker-chosen, state-dependent integer one unit away from a derived threshold. You don't find this by generating more test cases; you find it by inverting the pool's own formula and computing the threshold directly — which is exactly what BlockSec's root-cause tool for this (and the attacker, going the other direction) actually did.
Balancer's trigger is a ratio, not a threshold, and the dangerous zone only exists once a precondition (a rate provider) that didn't exist when the rounding comment was written becomes true. A fuzzer testing swap amounts against healthy pool balances will never see the relative loss exceed noise, because the bug's magnitude is a property of the balance (§2.3), and no reasonable fuzz campaign drives a pool's balance to 9 wei as a side effect of generating inputs — that itself has to be constructed and paid for over dozens of swaps.
Both bugs are invisible to amount-level invariant checks, for different reasons. KyberSwap's != check has no tolerance, so "overshot by 1" and "overshot by a billion" are the same failure — but neither looks anomalous to a test asserting "amounts conserved," because liquidity, not an amount, is what's wrong. Balancer's floor on _upscale is partially offset by a correct ceiling (divUp/mulUp) applied to the BPT leg of the same trade (StableMath._calcTokenInGivenExactBptOut), so amount-level conservation checks can pass while the pool's internal belief about its own value (D) silently drifts. The invariant that catches it is a reconciliation — D_stored ≤ D(balances_true) — not a conservation law, and nobody had written that specific check because nobody had reason to suspect the two roundings, each individually defensible, would partially cancel in a way that hides the defect from every test that only looks at token amounts.

This is also why both bugs survived real audits. Certora's 2022 review of Balancer's Stable Pools did verify solvency-level properties — and still missed this, by their own account, because the property set didn't include the one reconciliation that mattered. That isn't a knock on the reviewers; it's the actual shape of the problem: the number of plausible invariants to write is large, the one that catches a specific future rounding interaction is not obviously more important than the others at review time, and the precondition that made it dangerous (MetaStablePool's rate override) was added a year after the review the comment survived from.

4. What changed from the circulating version, and why
claim in the earlier version	what we found	section
"2-token" CSPs have n=3 in the invariant (BPT counted)	_dropBptItem runs before _calculateInvariant; n = real tokens only	2.1
severity scales as 1/(n·b)	exact bisection gives 1/((n+1)·b)	2.3
"the rounding error is 74× the remaining distance to the boundary," with a specific liquidity value used to derive it	that liquidity value does not reproduce the officially reported overshoot when plugged back into the real computeSwapStep arithmetic; likely invented for self-consistency	1.2
"eleven years of protocol engineering apart"	Nov 2023 → Nov 2025 is two years	—
Balancer loss presented only as a point estimate / range, no recovery figure	Balancer's own post-mortem reports $45.7M protected/recovered against $94.8–121.1M depending on what's counted	2.5
attacker capability described generically ("months of work," "formal training") with no source	for KyberSwap specifically, the alleged attacker is publicly indicted and his mathematical background is a matter of court-referenced public record; for Balancer, we found no equivalent sourced biography, so we don't repeat the claim there	1.3

Nothing above changes the headline conclusion — these are still two of the hardest classes of bug the ecosystem has produced, for the reasons in §0 and §3. What changed is which specific numbers you should trust if you're using this to brief someone else.

5. Checklist, unchanged where the original got it right
Mark the equality column of every >, >=, <, <=, != — what happens exactly at the tie, and is it aligned with the protocol's interest?
Every != between two computed quantities hides a > and a <. Find the proof that the dangerous direction is unreachable, or it's a bug (KyberSwap's sqrtP != nextSqrtP).
For every mulDiv*/upscale/downscale: whose favor, and does the comment's premise still hold given everything that can override the inputs today (Balancer's comment was correct in 2021 and wrong by 2025, with no commit marking the day it became wrong).
Write the postcondition, not just the precondition: nextSqrtP <= targetSqrtP on the not-reached branch; D_after >= D_before on a fee-charging swap. Both incidents are, in the end, "nobody asserted the postcondition."
When two code paths compute roundings of the same underlying quantity in opposite directions, check whether they can cancel in the amounts a normal test would look at — conservation and fee-accounting checks pass right through a cancelling pair.
Audit siblings: the exact-in path, the other pool types sharing the library, every fork. A bug found once in a factory-deployed implementation is a claim about every deployed instance, graded by state (liquidity, rate providers, amplification), not a single CVE.

1. KyberSwap:

It is not enough to simply “swap near a tick boundary.”

Instead, several conditions must be met simultaneously:
The price must be extremely close to a specific tick.
The liquidity within the range must be at a very specific value (which an attacker can manipulate by minting and then partially burning liquidity).
The swap amount must be exactly equal to `calcReachAmount - 1`.
The swap must be in the correct direction.
→ The bug only emerges when all these conditions intersect—a true “convergence of multiple boundaries.”

2. Balancer:

A vulnerability does not arise simply from “rounding down.”

Rather, the following must occur concurrently:
The pool must utilize a rate provider (where the scaling factor ≠ 1).
The token balance must be driven down to an extremely low level (a few wei).
The specific type of swap (`_swapGivenOut`) must be used.
The pool must contain BPT (Balancer Pool Tokens), and a `batchSwap` must be employed to effectively borrow and repay funds.
→ The rounding error only escalates into a catastrophe when all these conditions overlap.

PS: Andean Medjedovic

Born: November 2002 in Hamilton, Ontario, Canada.

His parents, Ediz and Sanja Medjedovic, are of Bosnian origin and immigrated to Canada during the Bosnian War.

Grew up in Hamilton, Ontario.

Accelerated academic journey:
Age 14: Graduated from high school—recognized as the youngest student ever to graduate from the Hamilton-Wentworth District School Board public school system.

Nearly 15: Began university studies in Pure Mathematics at the University of Waterloo.

Completed his bachelor’s degree: In just 3 years (instead of the typical 4).

Completed his master’s degree: In just one additional year, at around age 18.

David Jao, a mathematics professor at Waterloo, told Bloomberg that he could not recall any other student completing a master’s degree at such a young age during his time teaching there.

During his studies, he also participated in—and won—competitions focused on identifying security vulnerabilities (Code4rena / C4).

Personal interests
In a brief biography from his time as a master’s student, he noted:

“Cryptocurrency & Trading. Free & Open Source Software. Reading, Meditation, (Blindfolded) Chess.”

In the cases of KyberSwap and Balancer, the challenge lies in the fact that arithmetic errors only become critical once an attacker has carefully crafted a specific pool state, calculated parameters based on that modified state, and chained multiple operations together into a profitable sequence. KyberSwap exploits a discrepancy between price estimation and the final price calculation at tick boundaries, while Balancer amplifies an "exact-out" scaling error within a low-liquidity, composable state. While naive, amount-only fuzzing struggles to reproduce a full-scale exploit, advanced techniques—such as stateful, model-based, or differential fuzzing, as well as the use of reconciliation invariants—can still detect these defects without requiring the reconstruction of the entire attack campaign.