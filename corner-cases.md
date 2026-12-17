# Corner cases — the edge of the edge

Notes for machines and humans who audit arithmetic-heavy contracts. One idea runs through all of it:

> **An edge case is a boundary you can enumerate. A corner case is an intersection of boundaries that
> collapses to a single point in state space — and the profitable number is usually one unit away from
> the safe one.**

Two incidents, both from the same corner, eleven years of protocol engineering apart in everything but
the arithmetic:

| incident | date | loss | the corner |
|---|---|---|---|
| **KyberSwap Elastic** | 2023-11-22 | ~$48.8M | an input **one wei short** of the amount that reaches the tick, where the rounding error is **74× larger** than the remaining distance to the boundary |
| **Balancer V2 — Composable Stable Pools** | 2025-11-03 | ~$128M (range $120M–$128.6M) | an exact-out swap whose **requested output is floored before it enters the invariant**, on a balance set the attacker first drove to single digits |

Both are "just rounding". Neither can be found by sampling amounts. Both are solved, not searched.

---

## 0. Definitions, sharpened

**Edge case.** One predicate, evaluated at its boundary. `x == 0`, `x == type(uint256).max`,
`length == 0`, an empty array, a single-element array. Enumerable by listing the extremes of each
variable; testable with a table.

**Corner case.** Several boundaries meeting at once, where the *coincidence* decides the outcome:

```
corner = (a on its boundary) ∧ (b on its boundary) ∧ (the branch taken depends on the tie/order)
```

Three consequences that change how you audit:

1. **The triggering set can be a single point, and that point is a function of state** — call it `A*(S)`.
   It is not a constant in the code and it is not a range you can bracket blindly. You cannot fuzz for
   it; you solve for it.
2. **The state is part of the input.** The attacker's first job is not finding the number, it is
   manufacturing the state `S` in which a *reachable* number is profitable. That is what flash loans,
   `exitSwap`, `batchSwap` deficits and dust swaps are for: paying to move the system onto the point.
3. **The comment is often the specification the code violates.** In both cases below the defect is
   literally *"the line does not do what the comment above it says it does"*, and in both the
   one-unit correction the authors did add is annihilated by a one-unit error they did not.

The old phrasing — *"test the edges"* — produces `x = 0` and `x = MAX`. The useful phrasing is:
**at equality, which branch runs; at division, which integer does it collapse to; at each flag, who
can flip it and what did it price before the flip; at each scaled amount, how many units are lost and
how large is the balance it is lost from.**

---

## 1. Why the money is at the corner

**(a) Equality is a branch.** `>=` and `>` differ at exactly one point, and that point is where
"reached the target" and "did not reach the target" are decided. KyberSwap had already paid for this
lesson once, in May 2023, and patched a sibling of the same comparison (§2.1).

**(b) Two computations of the same quantity disagree by one unit.** `calcReachAmount` says "the target
is not reachable"; `calcFinalPrice` puts the price past it. Nothing reconciles them, and the code that
acts on the disagreement treats `!=` as "done" rather than "overshot" (§2.2).

**(c) Rounding direction is decided per call, and the calls compose.** A floor on an *output* before it
enters an invariant; a deliberate `+1` on the derived *input*; an invariant that "always rounds down".
Each is defensible alone; the composition is a systematic subsidy (§3.2).

**(d) The magnitude of a one-unit error is a function of the balance it is applied to.** The same
1-wei loss is `0.0000000000000004%` of a healthy balance and **3.85%** of a balance driven to nine
units (§3.4). So the state is not decoration — it is the multiplier.

**(e) Repetition and deferred settlement.** A per-hop bias can be compounded inside one `batchSwap`
(Vault settles at the end, internal balances in the meantime) or across a two-swap ratchet (§2.4). Dust
per call, unbounded per transaction.

The same failure exists in a form with no numbers in it at all — a caller-declared value summed across
a route and never reconciled with the settlement — which is a *structural* corner: the search space is
a grammar over the caller's data, not an integer range. It is out of scope here, and the checklist in
§6 covers it (items 8 and 10) so that a document about arithmetic does not pretend the class is
arithmetic.

---

## 2. Case 1 — KyberSwap Elastic: one wei short of a tick

### 2.1 The line, and its twin from seven months earlier

`contracts/libraries/SwapMath.sol`, `computeSwapStep` (July-2023 snapshot of
`KyberNetwork/ks-elastic-sc` — the tree the November exploit ran against):

```solidity
    if (
      (isExactInput && usedAmount > specifiedAmount) ||
      (!isExactInput && usedAmount <= specifiedAmount)
    ) {
      usedAmount = specifiedAmount;
    } else {
      nextSqrtP = targetSqrtP;
    }
```

The January-2023 tree (`ks-elastic-sc-legacy`) has `>=` where this has `>`:

```diff
     if (
-      (isExactInput && usedAmount >= specifiedAmount) ||
+      (isExactInput && usedAmount > specifiedAmount) ||
       (!isExactInput && usedAmount <= specifiedAmount)
     ) {
```

One character, commit `53bdaeb`, *"Adjust condition for calculating amount and price in computeSwapStep"*,
May 2023 — landed because of an earlier disclosure of a **different** double-count in the same function,
the one where a swap landing exactly on the boundary adds the liquidity twice. Its companion fix is in
`Pool.sol`:

```diff
       // if price has not reached the next sqrt price
       if (swapData.sqrtP != swapData.nextSqrtP) {
-        swapData.currentTick = TickMath.getTickAtSqrtRatio(swapData.sqrtP);
+        if (swapData.sqrtP != swapData.startSqrtP) {
+          // update the current tick data in case the sqrtP has changed
+          swapData.currentTick = TickMath.getTickAtSqrtRatio(swapData.sqrtP);
+        }
         break;
       }
```

Read as a sentence: *"if the price did not reach the target, the swap is finished; recompute the tick
from wherever the price ended up."* Both clauses are wrong at exactly one value —
`swapData.sqrtP == swapData.nextSqrtP` — and the May patch guards a second equality inside it
(`sqrtP == startSqrtP`: a swap so small the price did not move). The November exploit lives one step
further in: a state where `nextSqrtP < sqrtP`, which `!=` reads as *"finished"* instead of *"overshot"*.

### 2.2 Where the overshoot comes from

`estimateIncrementalLiquidity`, price-increasing exact-input branch (verbatim):

```solidity
      } else {
        // deltaL = feeInFeeUnits * absDelta * / (currentSqrtP * 2)
        // Because nextSqrtP = (liquidity + absDelta / currentSqrtP) * currentSqrtP / (liquidity + deltaL)
        // so we round up deltaL, to round down nextSqrtP
        deltaL = FullMath.mulDivFloor(
          C.TWO_POW_96,
          absDelta * feeInFeeUnits,
          C.TWO_FEE_UNITS * currentSqrtP
        );
      }
```

The comment says *round up deltaL, to round down nextSqrtP*; the call is `mulDivFloor`. `deltaL` is in
the **denominator** of `calcFinalPrice`:

```solidity
      uint256 tmp = FullMath.mulDivFloor(absDelta, C.TWO_POW_96, currentSqrtP);
      if (isExactInput) {
        return FullMath.mulDivFloor(liquidity + tmp, currentSqrtP, liquidity + deltaL);
      } else {
```

so flooring it shrinks the denominator and makes `nextSqrtP` **larger** — the price rounds *up*, in the
one direction that can carry it past a boundary the caller was told it would not reach.

**A rounding directive that exists only as a comment** is the highest-value species in this document:
the code compiles, is internally consistent, passes the happy path, and is wrong by one unit in the
direction that pays. Written as a test (`assert(nextSqrtP <= targetSqrtP)`) it could not have shipped.

### 2.3 How wide is the window? Not one wei — seventy-four times the gap

The published trigger values look like typos and are not:

| quantity | value |
|---|---|
| reach amount computed by `calcReachAmount` | `244080034447360000000` |
| input the attacker actually sent | `244080034447359999999` |
| second swap, reach vs input | `387170294533120000000` vs `387170294533119999999` |
| third (wstETH) sample, reach vs input | `1056.056735638220800000` vs `1056.056735638220799999` |

Always one wei short, because the attacker took the largest amount that still takes the
"insufficient to reach the target" branch.

Why that is engineering rather than luck. With the state of the exploited pool (`baseL =
74,692,747,583,654,757,908`, `sqrtP = 20,693,058,119,558,072,255,665,971,001,964`, tick boundary at
`…255,662,180,724,088`):

```
gap from current price to the tick boundary : 3,790,277,876
change in nextSqrtP from one unit of deltaL : 280,494,573,887
ratio                                       : 74.0x
```

The rounding error is **74 times larger than the entire remaining distance to the tick**. So no needle
is needed: the attacker arranges for the remaining distance to be *smaller than the error* (by trading
right up to the boundary first), and then a whole band of amounts is exploitable and findable by
bisection. `reach − 1` is just the far end of the band.

(Numbers above: our own integer-exact transcription of the three formulas, script in §8; the trigger
values in the table are from the cited analyses.)

### 2.4 The sequence, and why each step is forced

1. **Empty the range you are about to poison.** Push the price with a large swap until the current tick
   sits where the liquidity is essentially the attacker's own. (Published: a first flash swap of ~500
   ETHx worth into a pool holding 2.8 ETHx — 246.754 ETHx in for 32,389.63 USDC.)
2. **Park the price just above a tick boundary.** `cur − sqrtP(tick)` is now ~10^9 in sqrt units, i.e.
   smaller than the rounding error. This is the state-construction step, and it is *paid for*: every wei
   of price movement costs swap fees and slippage. This is the "use real money / flash loan to push the
   state" part of the folklore, and it is a line item, not a free action.
3. **Send `reach − 1`.** The pool concludes the tick was not reached, sets `nextSqrtP` from
   `calcFinalPrice`, and that value is past the boundary. `sqrtP != nextSqrtP` → `break`:
   **`_updateLiquidityAndCrossTick` never runs**, `baseL` is not updated — but `swapData.currentTick` is
   recomputed from the overshot price, so the books now say "on the other side of the tick" while the
   liquidity still says "on this side".
4. **Swap back.** The price genuinely descends through that boundary, `_updateLiquidityAndCrossTick`
   runs, and the liquidity that was never removed is added back. `baseL ≈ 2L` for a range that holds
   `L`, so the reverse swap prices against doubled liquidity and returns more than it took in.
5. **Repay.** Published: 6.364 WETH and 1.117 frxETH from one pool; ~$48.8M across chains.

The asymmetry to remember: **one path updated the price, the other updates the liquidity, and they were
allowed to disagree.** The fix is not a better `!=`; it is the invariant `nextSqrtP <= sqrtP(tick)` on
the "did not reach" branch, enforced, plus its mirror on the way back.

### 2.5 Why the reverse swap pays: the tick and the liquidity are updated by different branches

After step 3 of §2.4 the pool is in a state that the loop itself cannot represent: the price is past the
boundary, but the tick was recomputed from the price while the liquidity was not recomputed at all. Two
lines are responsible. The one that fires:

```solidity
      // if price has not reached the next sqrt price
      if (swapData.sqrtP != swapData.nextSqrtP) {
        if (swapData.sqrtP != swapData.startSqrtP) {
          // update the current tick data in case the sqrtP has changed
          swapData.currentTick = TickMath.getTickAtSqrtRatio(swapData.sqrtP);
        }
        break;
      }
```

and the one that therefore does not:

```solidity
      swapData.currentTick = willUpTick ? tempNextTick : tempNextTick - 1;
      // if tempNextTick is not next initialized tick
      if (tempNextTick != swapData.nextTick) continue;
```

The bookkeeping that follows from the `break` is the asymmetry that pays. `currentTick` is now the tick
*above* the liquidity range (the price overshot it), while `baseL` still belongs to the range below. So in
the next, reverse swap the pool computes `tempNextTick` from a `currentTick` that is one too high — the
"nearest initialised tick" is now the one it thinks it already crossed — and when the price descends
through that boundary, `_updateLiquidityAndCrossTick` runs and **adds** liquidity that was never removed.
`baseL ≈ 2L` for a range holding `L`, and the reverse leg prices against it.

That is the difference between this incident and the May 2023 one: in May the price sat *exactly* on the
boundary and the repair was "do not recompute the tick if the price did not move". In November the price
was moved *past* the boundary without crossing it in the books, which is a state the assertion set of the
contract does not describe, let alone forbid. **A loop whose exit condition is `!=` has no way to express
"overshoot"** — and an invariant, `nextSqrtP <= sqrtP(tick)` on the not-reached branch, is exactly the way
to say it.

---

## 3. Case 2 — Balancer V2, Composable Stable Pools: a floor that becomes the truth

**2025-11-03, 07:46:47 UTC.** One deployment transaction started it; Hypernative's monitor caught it
within minutes. Affected: **Composable Stable Pools v5 on Balancer V2** (and the forks built on the same
library — Beets, BEX), across Ethereum, Base, Arbitrum, Avalanche, Optimism, Gnosis, Polygon, Berachain
and Sonic. **~$128M** total in the figures people quote ($128M–$128.6M per PeckShield / Check Point /
DefiLlama; ">$125M including forks" per BlockSec; ≈$113M Balancer + ≈$3.8M Beets + ≈$12.4M BEX). V3 was
untouched — it does the scaling in the vault — and CSP **v6** was still inside its pause window and was
auto-paused. Two Ethereum pools alone (osETH/WETH and wstETH/WETH) gave up ≈19,239 ETH.

### 3.1 The line, and the fact that it exists twice

`pkg/pool-utils/contracts/BaseGeneralPool.sol`, `_swapGivenOut` (last touched 2022-10-27 — this is the
code that ran):

```solidity
    function _swapGivenOut(
        SwapRequest memory swapRequest,
        uint256[] memory balances,
        uint256 indexIn,
        uint256 indexOut,
        uint256[] memory scalingFactors
    ) internal virtual returns (uint256) {
        _upscaleArray(balances, scalingFactors);
        swapRequest.amount = _upscale(swapRequest.amount, scalingFactors[indexOut]);

        uint256 amountIn = _onSwapGivenOut(swapRequest, balances, indexIn, indexOut);

        // amountIn tokens are entering the Pool, so we round up.
        amountIn = _downscaleUp(amountIn, scalingFactors[indexIn]);

        // Fees are added after scaling happens, to reduce the complexity of the rounding direction analysis.
        return _addSwapFeeAmount(amountIn);
    }
```

and again, in the BPT path that the `exitSwap` / `joinSwap` route takes
(`pkg/pool-stable/contracts/ComposableStablePool.sol`, `_swapWithBpt`, L323-L327):

```solidity
        _upscaleArray(registeredBalances, scalingFactors);
        swapRequest.amount = _upscale(
            swapRequest.amount,
            scalingFactors[isGivenIn ? registeredIndexIn : registeredIndexOut]
        );
```

Same call, same direction, two homes. **The struct field `swapRequest.amount` — the number the caller
sent — is overwritten in place by a lossy transform, and everything downstream treats the result as the
truth.** That is the whole bug in one sentence, and it is worth noticing that the second occurrence is on
the path the attacker uses to *construct the state*, which is why the drain and the exploit share one
code path.

The transform (`pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol`, L35-L40):

```solidity
function _upscale(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    // Upscale rounding wouldn't necessarily always go in the same direction: in a swap for example the balance of
    // token in should be rounded up, and that of token out rounded down. This is the only place where we round in
    // the same direction for all amounts, as the impact of this rounding is expected to be minimal.
    return FixedPoint.mulDown(amount, scalingFactor);
}
```

That comment is the specification, the warning and the post-mortem at once:

* *"the balance of token **in** should be rounded up, and that of token **out** rounded down"* — correct,
  and it is exactly the distinction that `_swapGivenOut` violates, because on that path the value being
  scaled is the **output**, and the pool then derives its **charge** from it;
* *"this is the only place where we round in the same direction for all amounts"* — true, and the reason
  the ambiguity survives review: one helper, one direction, two opposite requirements;
* *"as the impact of this rounding is expected to be minimal"* — a **relative** claim about an amount the
  attacker chooses, i.e. no claim at all;
* and in the sibling comment quoted by OpenZeppelin, the precondition is named outright: *"there's no
  rounding error unless `_scalingFactor()` is overriden."* The override was added on 2021-07-16, when
  `MetaStablePool` started multiplying the decimal scaling factor by a **rate**. From that day the
  "minimal" assumption was void on exactly the pool family that used rates — and the OpenZeppelin audit
  that had blessed the pattern covered `StablePool` and `WeightedPool`, which did *not* override
  `_scalingFactor()`. **The bug was documented, in a comment, for four years, with its precondition
  spelled out.**

One more layer, which only shows up when you read the override rather than the helper: the factor passed
into `_upscale` is itself produced by a `mulDown`. `ComposableStablePoolRates._scalingFactors()` computes
`_getScalingFactor(i).mulDown(_getTokenRate(i))` — the decimal factor times a **rate read through a
cache** — so the value is floored twice before the invariant sees a balance, and it is *state*, not a
constant: it differs per pool, per chain, and per refresh. §9.2 takes that apart.

### 3.2 What a floor actually costs, exactly

`_upscale(a, f) = ⌊a·f / 1e18⌋`, so the loss is the discarded remainder:

```
loss(a, f) = (a·f mod 1e18) / 1e18      ∈ [0, 1)   scaled units
```

Two consequences that decide the whole attack:

1. **The attacker maximises the *relative* loss by choosing `a`**, since the discarded remainder is
   bounded above by 1 unit while `a` can be driven arbitrarily small. `a` that lands `a·f` just below an
   integer is a 100%-of-increment truncation.
2. **`f = 1e18` never loses anything.** So WETH, USDC, DAI are immune, and only rate-bearing tokens
   (wstETH, osETH, rETH, cbETH) can carry the error. The on-chain factors in the two Ethereum pools were
   `1.073369637857500505e18` (osETH) and `1.239655095734259789e18` (wstETH).

Worked. Rows 1–2 use the two factors quoted in the published reconstruction of the attack; rows 3–5 use the
on-chain wstETH factor. Every one of them is non-unitary — that is the precondition:

| `a` (requested output) | `f` | `a·f/1e18` | charged basis | error |
|---|---|---|---|---|
| 4 wei | 1.218116415279760760e18 (trace) | 4.8725 | **4** | −17.9% of the value moved |
| 17 wei | 1.058132408689971699e18 (trace) | 17.9883 | **17** | the entire 0.988 increment is gone |
| 17 wei | 1.239655095734259789e18 (wstETH) | 21.0741 | **21** | −0.35% |
| 9 wei | 1.239655095734259789e18 (wstETH) | 11.1569 | **11** | −1.41% |
| 6,669 wei | 1.239655095734259789e18 (wstETH) | 8267.2598 | **8267** | −0.0031% |

The `17 wei`, chosen-factor row is the sharpest statement of the class: **the pool discarded 100% of the increment and
kept the principal.** Not "rounding error", not "dust" — the value that was supposed to move did not move,
while the tokens did.

And the fee cannot pay for it. On an exact-out swap the pool charges
`amountIn / (1 − fee)`; at a 0.01% tier, a hop whose true input is ~17 units earns ~0.0017 units of fee,
against a giveaway of up to 0.98 units. **The fee is ~0.2% of the loss.** The mechanism that is supposed
to make every swap value-accreting for LPs is two orders of magnitude too small to absorb the error it
was meant to cover.

### 3.3 Why only the exact-out direction

In `_swapGivenIn` the floored quantity is the **input**: rounding it down charges the user slightly less
than they sent, which is the safe direction, and the output is then rounded down as well — the pool keeps
the change. In `_swapGivenOut` the floored quantity is the **value that leaves the pool**, and it becomes
the basis of the charge. The user still receives the exact native amount they asked for (the Vault pays
`swapRequest.amount` in token units); only the *model* of it is smaller. So:

```
what the pool thinks it gave away : ⌊a·f⌋          scaled units
what it actually gave away        :  a·f           scaled units
what it charged                   :  charge(⌊a·f⌋)  — solved against a smaller removal
```

The invariant is then recomputed **from the wrong post-state** — `ComposableStablePool._onRegularSwap`
calls `StableMath._calculateInvariant(currentAmp, balances)` fresh on every swap (L296) — and
`D` is what the BPT is worth:

```
BPT price ≈ D / totalSupply        D below truth  ⇒  BPT below truth
```

### 3.4 The invariant is ill-conditioned exactly where the attacker pushes it

```
A·n^n·Σx_i + D  =  A·n^n·D + D^(n+1) / (n^n·Π x_i)
```

Two properties the attack depends on:

* **the `D^(n+1) / Π x_i` term is singular as any `x_i → 0`** — a balance of a few wei makes the product
  dominate, and the Newton iteration converges to a `D` that systematically understates the pool;
* **high amplification flattens the surface** toward the hyperplane `D ≈ Σx_i`, so the iteration's
  sensitivity to the smallest balance rises exactly as the attacker wants.

That is why a one-unit error is not one unit of damage. Solving the n = 2 invariant exactly and perturbing
**one** balance by one unit (script in §8):

| balance of the rate-bearing token (1e18 units) | D | `D(b−1)/D` | loss of D |
|---|---|---|---|
| `9e18` (= 9 tokens) | 9.78e20 | 1.000000000 | ~1e-17 % |
| `9e15` | 2.75e20 | 1.000000000 | ~1e-14 % |
| `9e3` | 3.07e16 | 0.999962962 | **3.70e-3 %** |
| `90` | 6.60e15 | 0.996282502 | **0.372 %** |
| `9` (nine wei of nominal value) | 3.07e15 | 0.961499751 | **3.85 %** |

The relative damage of a *fixed* absolute error is `≈ 1/(n·b)`: **it is a property of the balance, not of
the error.** Which is why the attack opens by emptying the pool, and why the affected set was precisely
`exact-out reachable ∧ rate provider present ∧ liquidity pushable to near-zero`. Three conditions, and the
third is not a property of the code at all — it is a property of *when* you look.

### 3.5 Why nobody saw it: the error was cancelled by a correct rounding, elsewhere

The BPT leg of the same trade rounds the other way, deliberately (`StableMath._calcTokenInGivenExactBptOut`,
L266-L268 and L286-L294):

```solidity
        // Token in, so we round up overall.

        uint256 newInvariant = bptTotalSupply.add(bptAmountOut).divUp(bptTotalSupply).mulUp(currentInvariant);
        …
        uint256 taxableAmount = amountInWithoutFee.mulUp(taxablePercentage);
        uint256 nonTaxableAmount = amountInWithoutFee.sub(taxableAmount);

        // No need to use checked arithmetic for the swap fee, it is guaranteed to be lower than 50%
        return nonTaxableAmount.add(taxableAmount.divUp(FixedPoint.ONE - swapFeePercentage));
```

`divUp`, `mulUp`, `divUp` — three deliberate round-ups in a row, all in the protocol's favour. And this is
where the bug hides: because the BPT charge rounds **up** while `_upscale` rounded **down**, the two errors
are the same order of magnitude and, in the pool sizes and ratios the attacker operated in, they
**cancelled**. The pool charged the same BPT whether the scaled output had been `13` or `14`. A public
Quint model of the exploit states the consequence plainly: three "natural" invariants (conservation of
balances, fee accounting, D-monotonicity in the obvious form) all *missed* it; the invariant that caught it
was **storage consistency — the `D` the pool stores must not exceed the `D` its actual balances support.**

This is the most transferable lesson in the document, and it is a tooling lesson, not an arithmetic one:
**an accidental floor and a deliberate ceil on the same value produce a bug with no signature.** Your
tests assert *amounts*; the bug lives in the gap between the stored state and the true state. Assert the
reconciliation, not the arithmetic:

```solidity
// after the swap, with balances as they really are (not as the pool modelled them)
assert(D_stored <= D(balances_true));      // the pool may not claim more value than it holds
assert(totalSupply*rate_stored <= D_stored);
```

### 3.6 The operation, in three phases

Reported reconstruction, which reads like a numerical-optimisation exercise because it was one:

**Phase 1 — make the balances small enough for a floor to matter.** Because a Composable Stable Pool holds
its own BPT as a token, and because the V2 Vault settles a `batchSwap` only at the end, the attacker could
*flash-swap* BPT: take it out on credit, owe it until settlement, hold no capital. An `exitSwap` then
drained the pool. In one documented pool, BPT swaps pushed the two working balances to exactly
`100,000,000,000` wei each — a round number, chosen, not sampled.

**Phase 2 — the ping-pong.** Repetitions of a three-swap cycle: move the target balance to `trick + 1`,
swap the target token *out* again (this is the hop whose `_upscale` truncates), then reverse, truncating the
balance down to strip its high digits, and swap back. In the published trace: 30 cycles, micro-swaps of
**17–69 wei**, with **31 of them landing at exactly 17 wei** of output — the amount that maximises
`a·f mod 1e18`. After 25 repetitions of the pattern in one pool, the pair of balances had gone from
`(100,000,000,000 | 100,000,000,000)` to `(299 | 6,551,708,809)` — the pool was now operating at the
scale where a single unit is a percent of `D`.

**Phase 3 — mint against the broken `D`.** With `D` deflated, BPT is cheap. Nine more swaps, `{WETH, osETH}
→ BPT`, with outputs that are *exact powers of ten* (`1e4, 1e7, … 1e22` wei of BPT), each step a thousand
times the last: the attacker re-deposited the drained tokens and received far more BPT than the pool's true
value justified — enough to repay the flash-swapped BPT and keep the difference. Settlement never happened
in the same call: the proceeds accumulated as Vault **internal balances**, withdrawn afterwards with
`manageUserBalance(WITHDRAW_INTERNAL)`, which is why the theft looks like a withdrawal, not a swap.

### 3.7 What would have stopped it

| fix | why it works | cost |
|---|---|---|
| `_upscale` → `mulUp` on the exact-out path | removes the error at its source: the pool never charges for less than it pays out | one helper call, two sites |
| `assert(D_after >= D_before)` on a fee-charging swap | the fee exists to make `D` monotone; a swap that lowers it is not a swap | one line, and it also catches every future variant |
| stored-vs-true `D` reconciliation at the end of `onSwap` | catches the class the other two might miss — errors that cancel in the amounts | one extra invariant solve, or a cached bound |
| do the scaling in the vault (V3's design) | there is exactly one place that converts units, so one rounding policy | an architecture, not a patch |

The protocol did none of these in place: V2 Composable Stable Pools were paused/retired, the v6 pools were
inside their pause window and were auto-paused, and the incident is now an argument for V3's structure.

## 4. The two cases, side by side

| | KyberSwap Elastic | Balancer V2 Composable Stable |
|---|---|---|
| date / loss | 2023-11-22 / ~$48.8M | 2025-11-03 / ~$128M |
| the boundary that broke | **equality**: `sqrtP == nextSqrtP` decides "finished" vs "overshot" | **quantisation**: `⌊a·f/1e18⌋` decides what the pool thinks it paid out |
| the defect in one line | a rounding directive that exists only as a comment (`mulDivFloor` under *"round up deltaL"*) | a `mulDown` applied to a value that the same function then charges for |
| what the attacker chose | one number: `A = reachAmount − 1` | a pair: the balance to drive down, and the amount whose scaling remainder is maximal |
| the state they had to manufacture | price parked within `error` of the tick (a few swaps) | pool drained until a balance is single-digit wei (exitSwap + flash-swapped BPT) |
| why one unit is enough | error (2.80e11) ≫ remaining distance (3.79e9) — **74×** | error (up to 1 unit) vs balance `b` — **3.85% of D at b = 9** |
| the multiplier | the doubled `baseL` on the reverse swap | `D/(n·b)` sensitivity + repetition inside a deferred-settlement batch |
| what made it invisible | the comment said what the code should do; nobody tested the postcondition | a correct `mulUp` on the BPT charge cancelled the floor; amounts looked right |
| the invariant that catches it | `nextSqrtP <= sqrtP(tick)` on the not-reached branch | `D_stored <= D(balances_true)` (storage consistency, not conservation) |
| how many code sites | one function | **two** (`BaseGeneralPool._swapGivenOut` and `ComposableStablePool._swapWithBpt`) |
| the fix that generalises | strict inequality + the postcondition | round the value you pay out **up** + the postcondition |

Two shapes of the same failure, and the difference matters for detection: KyberSwap's corner is a
**decision** taken on one comparison, so a single assertion after the decision would have caught it.
Balancer's corner is an **error that cancels**, so no assertion about amounts would have caught it — only a
reconciliation between what the pool stored and what it holds.

## 5. The search problem

Both cases are one problem in two costumes. Note the threat model first: it is a **solver**, not a
sampler. Every number in this document was *derived* — read the formula, invert it, compute the exact
input, pay the fees to put the state where it needs to be. A defence that only survives random amounts
(obscure decimals, odd tick spacing, unusual amplification) is worth nothing against that.

Formally:

```
find (S, A) such that  Profit(S, A) > 0
  S = post-state of a permissionless call sequence  (manufactured, and paid for)
  A = an amount the attacker chooses, usually 1 unit below a threshold that depends on S
```

| regime | what `A*` looks like | how it is actually found |
|---|---|---|
| **pinned** (KyberSwap) | a band of width `(rounding error − distance to boundary)`; often a handful of wei | compute the error and the distance analytically, then bisect on `A` |
| **relative** (Balancer) | not a threshold but a *ratio*: `error/balance`; the attacker picks the balance | solve `∂Profit/∂b` for the balance, then read `A` off the same equations |
| **structural** | no `A` at all; a predicate over the call graph or a flag | grammar fuzz / differential tests / "who can flip this flag" review (§6, items 8 and 13) |

Practical rules that survive contact with a chain:

* **`A*` is a function of `S`, so construct `S` first.** In KyberSwap the real cost was step 2 of §2.4
  (parking the price within `error` of the boundary); in Balancer it was step 1 of §3.5 (draining the
  pool). Both are payable operations, and both are why the attackers used flash liquidity: not to have
  money, but to have the *balance sheet* to move state inside one transaction.
* **Bisect, don't fuzz.** A one-dimensional threshold search is `O(log range)` `eth_call`s against an
  archive node, or a loop in a Foundry test. A blind fuzzer over 256-bit amounts will never sample the
  right wei; a solver holding the formula needs one binary search.
* **Make the property the object, not the amount.** `assert(nextSqrtP <= targetSqrtP)`;
  `assert(D_after >= D_before)`; `assert(_downscaleDown(out) != 0 || out == 0)`. Feed those to a
  symbolic runner (`halmos`, `hevm`) or an assertion-mode fuzzer (`echidna --test-mode assertion`) and
  let the tool find the corner you cannot enumerate.
* **Prefer differential oracles.** Two code paths that should agree *are* the oracle:
  `calcReachAmount` inside the loop vs `TickMath.getTickAtSqrtRatio` outside it; the pool's scaled
  balance vs `token.balanceOf`; the declared minimum vs the settled transfer. Assert equality with
  tolerance **exactly zero** and let the tool find the input that breaks it.
* **Enumerate regimes, not values.** For every flag or sentinel: which formula does it select, what is
  that formula's value at the flip point, and who can write it. A flag that selects a formula is a
  second implementation, usually untested.

---

## 6. What to do while auditing — eighteen checks

1. **Mark the equality column of every comparison.** For each `>`, `>=`, `<`, `<=`, `!=`: what happens
   *at* equality, and is the tie aligned with the protocol's interest? The ones you cannot answer are
   the findings.
2. **Every `!=` between two computed quantities hides a `>` and a `<`.** `if (a != b) { /* branch */ }` is
   sound only if `a > b` is impossible on that path. Find the assert that proves it, or the branch is a
   bug (KyberSwap's `sqrtP != nextSqrtP`).
3. **For every `mulDiv*`: whose favour, and does the comment agree?** Two of the lines quoted above are a
   mismatch between comment and code, and one is a correct comment whose *premise* ("the impact is
   expected to be minimal") is false under attacker-chosen magnitudes.
4. **For every division: which integer does it collapse to?** `x / k == 0` for `x < k` is a regime, not
   a rounding. Then check whether the result enters state (a rate, `deltaL`, a weight, an amount in).
5. **For every `_upscale`/`_downscale*`, name the unit and the direction** and ask whether the same
   quantity is scaled twice in different directions on one path.
6. **Write the postcondition of the update, not just its precondition.** `nextSqrtP <= targetSqrtP`;
   `D_after >= D_before` for a fee-charging swap; `Σ paid ≤ Σ received`. Every incident in this document
   is "the postcondition was never written".
7. **Batch and repetition:** can a one-unit error be applied N times inside one transaction, or with
   settlement deferred? Then the dust is the unit of the exploit, not its noise.
8. **Declared vs measured:** does a check consume a number the caller supplied as if it were an
   observation (minimum out, slippage, expected amount, quoted rate)? If yes, the check is a tautology.
9. **Books vs balances:** for every accounting variable, name its writer. Any function that reads a real
   `balanceOf` in one place and a stored balance in another is a divergence waiting for a donation.
10. **Regime switches:** every boolean/sentinel that selects a formula — who can flip it, and what does
    the formula read at the flip point.
11. **The ±1 table.** For each threshold `A*` you derive, test `A*−2, A*−1, A*, A*+1`. If your harness
    cannot even construct `A*`, you have not understood the code yet.
12. **When you find one, audit its siblings.** Exact-in vs exact-out, up vs down, deposit vs withdraw,
    the pool type you found it in vs the family of pool types sharing the library. A class found once and
    fixed locally reappears in the sibling function — in Balancer it was present twice *in the same
    incident*, in the general swap path and again in the BPT path.
13. **Flag every in-place mutation of a caller-supplied amount.** `x = transform(x)` where the transform
    is lossy (floor, upscale, clamp, decimal conversion) means everything after that line reasons about a
    number nobody sent. Balancer's `swapRequest.amount = _upscale(swapRequest.amount, …)` is the whole bug
    in one assignment.
14. **Audit cancellations, not just directions.** When one path floors and another ceils the same value,
    the bug has no signature in amounts: conservation, fee accounting and amount-level fuzzing all pass.
    Only a stored-vs-true reconciliation (`D_stored <= D(balances_true)`) sees it.
15. **Enumerate the population behind any finding.** For an arithmetic bug the instances are the factory's
    pools, in every chain and every fork. Attach the count, and state the predicate in terms of state
    (`f`, `n`, decimals, depth) rather than in terms of the function you found it in.
16. **Grade severity against state, then replay across instances.** Ask what the bug costs in a pool whose
    balance is one wei, in a pool with a rate provider, and in a pool with six-decimal tokens. If the three
    answers differ by an order of magnitude, the finding is a family with a distribution, not a constant.
17. **Treat a revert as an oracle.** A `require(denominator > 0)`, a `BAL#004`, any revert that fires on a
    boundary makes that boundary *callable*: an attacker can binary-search it on chain with the code's own
    arithmetic, as §10.2 shows. If the edge of your math is probe-able and one unit inside it is
    profitable, the revert is not a safety net — it is a map.
18. **Ask whether the whole sequence fits in one deployment.** A constructor can read state, compute
    calldata in memory, and take the money before the transaction is a minute old — there is no calldata
    pattern for a monitor to match. If one deployment suffices, mempool defence is the wrong control and
    only an assertion inside the pool (a postcondition) is the right one.

---

## 7. Fix patterns

| pattern | shape | where it applies |
|---|---|---|
| **Postcondition assert** | one line after the update, with the fee as the margin: `assert(nextSqrtP <= targetSqrtP)`, `assert(D_after >= D_before)` | both cases below |
| **Canonical rounding direction** | every quantity the protocol will receive rounds against the caller; every quantity it will pay rounds down; the comment states which | KyberSwap's intended `mulDivCeiling`; Balancer's `_downscaleUp` |
| **Never floor an amount that enters a pricing function** | if the value is an *input* to the invariant/curve, round it up regardless of who "should" lose the unit, and give it back at the end | Balancer `_swapGivenOut` |
| **Strict inequality at a boundary** | if "reached" and "almost reached" must differ, use `>` *and* handle the `==` case explicitly | KyberSwap, May 2023 (`>=` → `>`) |
| **Non-zero floors** | if a downscale to zero is reachable for a non-zero amount, that is a *mode*, not a rounding — decide it explicitly instead of letting integer division decide it | any scaled-token pool |
| **Right-sized safety nudges** | a `+1` must be larger than the worst accumulated floor on the same path, or it is decoration | Balancer `_calcInGivenOut` |
| **Band, not one-sided** | validation of a self-declared number needs both bounds, and the bounds must be observations | the structural class |

Common denominator: **never allow two code paths that should agree to disagree silently.** One assert per
pair is cheaper than one incident per pair.

---

## 8. Reproduction

Both arithmetic claims are one-screen scripts; they run offline and need no chain.

**KyberSwap — is the error bigger than the remaining distance?** (price-increasing exact-input branch,
integer-exact transcription of `SwapMath`):

```python
Q96, FEE_UNITS, FEE = 1 << 96, 100_000, 400
L   = 74_692_747_583_654_757_908                     # baseL from the published SWAP event
cur = 20_693_058_119_558_072_255_665_971_001_964     # sqrtP at the moment of the poisoned swap
tgt = 20_693_058_119_558_072_255_662_180_724_088     # sqrtP of tick 111,310

def delta_l(a, bump=0):                              # estimateIncrementalLiquidity, mulDivFloor
    return (Q96 * (a * FEE)) // (2 * FEE_UNITS * cur) + bump

def next_sqrt_p(a, bump=0):                          # calcFinalPrice, isExactInput
    tmp = (a * Q96) // cur
    return ((L + tmp) * cur) // (L + delta_l(a, bump))

a = 244_080_034_447_360_000_000
print(cur - tgt)                                     # 3,790,277,876      distance to the tick
print(abs(next_sqrt_p(a) - next_sqrt_p(a, 1)))       # 280,494,573,887    one unit of deltaL
                                                      # ratio: 74.0x
```

**Balancer — how much of `D` is one unit worth?** (n = 2 invariant solved by bisection; a float model of
`_calculateInvariant`, adequate for relative magnitudes):

```python
def D(b1, b2, A=200.0):
    f = lambda d: d**3/(4*b1*b2) + (4*A - 1)*d - 4*A*(b1 + b2)
    lo, hi = 0.0, 2*(b1 + b2)
    for _ in range(300):
        mid = (lo + hi)/2
        hi, lo = (mid, lo) if f(mid) > 0 else (hi, mid)
    return (lo + hi)/2

for b2 in (9e18, 9e15, 9e3, 90.0, 9.0):              # balance of token out, 1e18 units
    print(b2, 1 - D(1e21, b2 - 1)/D(1e21, b2))       # loss of D from ONE unit
# 9e18  ~1e-17     9e15 ~1e-14     9e3  3.70e-3     90  3.72e-1     9  3.85e-2  (as a fraction)
```

**Balancer — how much does a floor discard, for the amounts in the trace?** (Two lines of integer
arithmetic; this is the `loss = a·f mod 1e18` table of §3.2.)

```python
def loss(a, sf):                       # _upscale(a, sf) = (a*sf)//1e18
    return (a * sf) % 10**18

for a, sf, name in ((4,   1218116415279760760, "wstETH-ish"),
                    (17,  1058132408689971699, "trace amount=17"),
                    (6669, 1239655095734259789, "wstETH on-chain")):
    l = loss(a, sf)
    print(f"{name:18} a={a:>6}  a*f/1e18={(a*sf)//10**18:>6}  discarded={l/1e18:6.3f} units"
          f"  = {100*l/(a*sf):5.2f}% of the value moved")
# wstETH-ish         a=     4  a*f/1e18=     4  discarded= 0.872 units  = 17.91% of the value moved
# trace amount=17    a=    17  a*f/1e18=    17  discarded= 0.988 units  =  5.49% of the value moved
# wstETH on-chain    a=  6669  a*f/1e18=  8267  discarded= 0.260 units  =  0.003% of the value moved
```

**The ±1 harness**, the only test you need once you have `A*`:

```solidity
function test_boundary_table() public {
    uint256 aStar = math.reachAmountForTick(tick);        // your own derivation
    for (uint256 d = 0; d < 3; ++d) {
        (uint160 next, , , ) = math.computeSwapStep(liquidity, sqrtP, target, int256(aStar - d), true, false);
        assertLe(next, target, "price overshot the tick on the 'not reached' branch");
    }
}
```

If `aStar − 1` trips the assertion and `aStar` does not, you have reproduced §2 in two lines and defended
it in one.

---

## 9. One implementation, many instances

The two sections above read as if there were one pool. There were dozens, on nine chains, and mostly the
same bytecode behind them. That is the part of the work arithmetic alone does not explain: a factory
deploys one implementation, so the **vulnerability is invariant** — and the **solution is not**.

### 9.1 The population is a predicate, not a code path

Every ComposableStablePool in existence runs the same `_upscale`. Almost none of them could be attacked.
Instances differ in the four numbers §3 treats as parameters — `f` (the effective scaling factor), `n` (the
token count), `A` (amplification), `b` (each balance) — and the attack pays only where `f ≠ 1e18` (a rate
provider) and `b` can be driven to single digits. Balancer's own summary of the affected set is exactly
that: *exact-out ∧ rate-provider ∧ low-liquidity*. None of those three words names a line of code; all
three name state.

KyberSwap's predicate has the same shape in a different space: is there a **vacuum** — a band above the
current tick with no resting liquidity — close enough that one swap reaches it, and can I mint my own
range inside it? In the ETHx/USDC instance the vacuum sat at tick 305000 and the attacker minted across
`[305000, 305408]`; in the wstETH/ETH instance the price first had to be pushed from 1.05 to 0.0000152.
Different lattice, different depth, same predicate.

So the first tool is a **query**: enumerate the factory's pools, evaluate the predicate, rank by
`TVL × 1/(n·b)`. A fuzzer cannot do this step, because the target is not a byte pattern — it is a join
between contract state and arithmetic.

### 9.2 Composition changes the algebra, so nothing transfers

`n` is not what a front-end calls the pool. A composable pool registers its **own BPT as a token**, so a
"two-token" pool enters the invariant with `n = 3`, and the `wstETH/rETH/sfrxETH` pools with `n = 4`: a
different `n^n` in every term of §3.4, and a different `1/(n·b)`. A solver written for the three-token case
returns the wrong amount on the four-token one.

The effective scaling factor is not a decimal constant either.
`ComposableStablePoolRates._scalingFactors()` builds it as `_getScalingFactor(i).mulDown(_getTokenRate(i))`
— decimals times a **rate read through a cache** — so:

* two pools holding the same tokens on two chains can have different `f`, because their rate caches were
  refreshed at different times;
* `f` moves while the attack runs, because `_getTokenRate` is state, not a constant;
* the floor is applied **twice** — once building the factor, once in `_upscale` (§3.1) — before the
  invariant ever sees a balance. For 18-decimal tokens the first floor is exact (`1e18 × rate`), for a
  six-decimal token it is not.

KyberSwap has the same non-transferability on the other axis: the tick lattice is a per-pool parameter, the
resting liquidity is a per-pool distribution, so the amount that lands one wei short of the reach is
different in every pool.

### 9.3 The state is built per instance, from scratch

The target is often a decimal constant — which is what makes the operation legible — but the path to it is
not, and does not carry over:

* Balancer: an `exitSwap` plus BPT flash-swaps until the two working balances were *exactly*
  `100,000,000,000` wei (a round number, chosen); then ping-pong cycles whose micro-swaps landed at 17 wei
  31 times; then a BPT ladder at `1e4 … 1e22`.
* KyberSwap: drain to the vacuum, then `mint` a range — 3.4 wstETH across 408 ticks — and immediately
  `burn` 0.56 of it, reportedly *to make the subsequent numbers line up*; then two swaps of 1,056 and
  3,911 wstETH. The burn is the tell: the state was being tuned to the arithmetic, not the reverse.

Published pool-by-pool results from the same campaign, same bug:

| instance | tokens in the invariant | rate-bearing token(s) | taken |
|---|---|---|---|
| osETH/WETH-BPT (Ethereum) | 3 | osETH `1.073369…e18` | 4,623 WETH + 6,851 osETH |
| wstETH/WETH-BPT (Ethereum) | 3 | wstETH `1.239655…e18` | 1,963 WETH + 4,259 wstETH |
| wstETH/rETH/sfrxETH (Ethereum, two pools) | 4 | three rates | 191 wstETH + 2,148 sfrxETH + 220 rETH, and 4 ETH from the sibling |
| wstETH/rETH/cbETH (BEX, Berachain) | 3 | two rates | 462 ETH |
| rETH/WETH (Base) | 3 | rETH | 41 ETH |
| weETH/WETH (Base) | 3 | weETH | < 1 ETH |

24,733 ETH from the Ethereum set, and under one ETH from a Base pool in the same campaign — with identical
code. The spread is `1/(n·b)` meeting each pool's depth: the arithmetic was the same everywhere, the
*severity* was a property of the instance.

### 9.4 Across chains there is no transaction

There is no atomicity between chains, and the campaign had to be **scheduled**, not broadcast:

* **Defence has a clock.** First alarm 07:46 UTC; Hypernative's automation had every CSPv6 pool paused by
  08:06–08:07. So the exploitable set was the pools whose pause windows had already *expired* — a
  governance parameter that differs per pool and per chain, not a line of Solidity. The multi-chain
  schedule was racing a timer whose value changes on every deployment.
* **Each chain is its own race.** Separate block times, gas markets, mempools, RPCs. The same primitive on
  nine chains is nine independent MEV contests, and a copycat landing second takes nothing but the state
  you prepared.
* **Take and move are decoupled.** Proceeds were parked as Vault **internal balances** and withdrawn later
  (`manageUserBalance(WITHDRAW_INTERNAL)`), so the expensive part — nine chains of state construction —
  ran first and the sweep ran once, afterwards, when the price impact of the other chains was known.
* **KyberSwap ran the same pattern on six chains over hours**: one flash loan per pool, pools independent
  of each other, proceeds consolidated across chains afterwards.

The capability this reveals is not "a big transaction". It is **portfolio management under adversarial
timing**: N independent solves, each with its own cost and its own ordering constraint, against a defence
that is closing.

### 9.5 Forks are instances you did not ship

BEX on Berachain and Beets on Sonic ran the same code with their own `A`, own tokens, own balances, and the
attacker treated them as more instances of the same predicate. Fixing the upstream repository, or pausing
the pools you operate, does nothing for a fork you do not control; the unit of both attack and defence is
the **implementation family**, enumerated.

### 9.6 What this changes in the report

* **Severity is a function, not a label.** For this class write it against state: the loss is ~zero when
  `f = 1e18`, and `≈ (1 − 1/f)·D` when `b` has been driven to one unit. The same bytecode is a non-event in
  a deep 18-decimal pool and a total loss in a thin rate-bearing one. A severity that does not mention
  `f`, `n` and `b` is not yet a severity.
* **The population is part of the finding.** A finding on one pool is a claim about every instance that
  satisfies the predicate — including forks, and including pools a factory will deploy next month from a
  template you left enabled.
* **One test is one point.** A suite that runs a three-token pool with default parameters tests a single
  point of a domain the attacker treats as a space to search and solve.

---

## 10. How the numbers were produced

§9 says the solution is per instance. This section is the machine that produced the solutions — and both
incidents left it on chain, which is why we can describe it instead of guessing. Neither attacker fuzzed.
Both built a **solver**: read the instance's parameters, search the boundary with the *reference
arithmetic itself*, step one unit inside it, then emit a scripted sequence.

### 10.1 What had to be read first, per pool

| | Balancer ComposableStablePool | KyberSwap Elastic pool |
|---|---|---|
| token set | registered tokens **including its own BPT** ⇒ `n = 3` or `4` | two tokens, plus every initialised tick |
| precision | scaling factor per token `f_i = ⌊10^(18−d_i)·rate_i⌋`, rate read through a cache | tick spacing ⇒ the lattice of reachable `sqrtP` |
| shape of the curve | amplification `A` — **200,000** in the osETH pool vs **5,000,000** in the wstETH pool | `baseL` per range, `reinvestL` global, current `sqrtP` and tick |
| cost per unit of state | swap fee, `D` sensitivity `1/(n·b)` | fee units, and `deltaL` (fee liquidity) which the overshoot depends on |
| balances | the two working balances, driven to `100,000,000,000` wei and then below 300 | liquidity in the target band, which the attacker *supplies* |

Two pools, same day, same code, amplification differing by 25×: the amount of state that has to be
manufactured is a different number before a single swap is written.

### 10.2 The arithmetic was put on chain, and the revert was the oracle

Balancer's operation deployed two contracts:

* a **coordinator** (`0x54b535…a30d`) that reads pool state from the Vault, builds the swap list, submits
  one `batchSwap`, and later drains its own internal balance;
* a **math helper** (`0x679b36…381e`) with one entrypoint, selector `0x524c9e20`, taking
  `(balances[], scalingFactors[], tokenIn, tokenOut, amountOut, amp, fee)` — the parameter tuple of
  §10.1, nothing else. Its error strings are Balancer's own (`BAL#004`), i.e. it is the protocol's
  `StableMath` re-deployed as a *probe*.

That choice is the instructive part. The attacker did not trust an off-chain Python port of the invariant
— one port bug and the whole campaign is wrong on nine chains. They put the reference arithmetic in the
EVM, with the exact integer semantics that will run the attack, and then used the **revert as a signal**:
`BAL#004` is a division by zero, which is the singularity of §3.4 (`x_i → 0`) announcing itself. The
boundary is not something you have to model; it is something you can *ask*.

KyberSwap did not need a helper contract: `calcReachAmount`, `estimateIncrementalLiquidity` and
`calcFinalPrice` are `pure`, so the same queries can be made by `eth_call` against the deployed pool.

### 10.3 Search the boundary, then step one unit inside it

Both cases have the same one-dimensional structure, and both are solved by the same three lines:

```
X* = the last X for which the code still takes the "normal" branch     # monotone ⇒ binary search
X  = X* ∓ 1                                                            # the corner is one unit wide
emit(X)
```

* **Balancer**: binary-search the *depth* at which the invariant still solves with the real scaling
  factors, then use the boundary to fix the micro-swap size. And that size differs per pool exactly as the
  arithmetic predicts — `trickAmt = 17` wei in the osETH pool (rate ≈ `1.058e18`) and `trickAmt = 4` wei
  in the wstETH pool (rate ≈ `1.218e18`): different remainders, different magic numbers, same solver.
* **KyberSwap**: `A* = calcReachAmount(liquidity, sqrtP, targetSqrtP, fee, …)`, then `A = A* − 1`. One
  extra objective makes the choice sharp rather than arbitrary: the overshoot comes from `deltaL`, the fee
  liquidity, which grows with `absDelta` — so the attacker wants the **largest** amount that still fails
  the reach test. `A* − 1` is simultaneously "just short of the tick" and "maximum fee liquidity", and
  that is why the tactic works over a band and not at a single value.

### 10.4 Sweep in decades, not in steps

Gas is per swap and the useful state range is *exponential* in the balance, so the sequences are
geometric ladders rather than loops:

* Balancer, phase 1 (swaps 0–21): `5,258 → 52.58 → 0.526 → …`, each step **÷100** — 22 swaps to cross
  four decades of balance;
* Balancer, phase 3 (swaps 112–120): BPT output `1e4, 1e7, … 1e22`, each **×1000** — nine swaps to cross
  nine decades and re-mint at ~2.5% of the phase-1 rate;
* the loop bound (`25` iterations) and the starting balance (`100,000,000,000`) were computed **off
  chain** and passed in as parameters, so the on-chain program is a fixed-shape script with a few
  numbers.

A ladder is the discrete form of a logarithm: it is how you take a system from "balance is 10^9 wei" to
"balance is 9 wei" without a million transactions, and it is the reason the published trace is 226 swaps
rather than an unbounded loop.

### 10.5 One template, N instances: the constants live in the arguments

The decompiled coordinator has a constructor that *builds* the `BatchSwapStep[]` in memory — the 226
steps are computed, not stored — from an `address[] targetPools` argument, and it holds one parameter
struct per pool (`trickIndex`, `trickRate`, `trickAmt`, `startingRate`). The published reconstruct puts
`trickIndex = 2` (osETH) with `trickAmt = 17` beside `trickIndex = 0` (wstETH) with `trickAmt = 4`, and
121 swaps against pool 1 versus 105 against pool 2.

(A caution about the public record: one widely quoted analysis describes the constructor as "65 identical
cycles". 65 is the number of **fee transfers** to the Protocol Fees Collector; the `Swap` events number 226
and form three different phases. Counting events beats summarising them — see §13.3.)

That is the answer to "how does one exploit fit many pools": the **code** is invariant — the loop, the
ladder, the search — and everything that differs (which index, which rate, which remainder, how many
steps) is a constant the solver emits. Same structure as the protocol's own factory deployment, used
against it. And because the whole theft runs inside the **constructor**, there is no calldata in the
mempool to pattern-match: the transaction looks like a deployment until it has already settled.

### 10.6 The solver, in one block

```
for pool in enumerate(factory_pools + forks):                  # §9.1: the predicate is over state
    p = read_state(pool)                                       # tokens, decimals, rates, A, fee, balances
    if not viable(p): continue                                 # f == 1e18 or too deep ⇒ no corner at all
    depth = binsearch(b -> probe.still_solves(p with balance b))   # revert (BAL#004) = boundary
    ladder = [p.b0 / 100**k for k in range(4)] + [bpt * 1000**k for k in range(9)]
    steps  = compile(p, depth, ladder)                         # per-pool constants, one code path
    payloads.append(steps)
deploy(coordinator).run(payloads)                              # per chain; constructor does the work
```

Read it as a defence document rather than an exploit recipe: every line is a question you can ask of your
own code. Is the predicate state-based (§9.1)? Is there a probe-able boundary — a revert that marks where
the math stops solving (§10.2)? Is there a monotone quantity an attacker can binary-search (§10.3)? Does
the profit scale in decades, so a logarithmic ladder is cheap (§10.4)? Can the whole sequence fit in one
deployment (§10.5)? For both protocols the answer was yes five times.

---

## 11. The adversary, as a capability

No names, no biography — only what it changes about your threat model.

The people who find this class are not running scanners. Reporting on the later of the two incidents
describes months of work by someone with formal training in the mathematics behind the invariant, whose
operations stayed inside the protocol's own rules throughout. The attribution is not the point; the
*capability profile* is, and it is the one you should assume:

* they read the maths, invert it, and compute the input — so parameters chosen "to be weird" (odd
  decimals, unusual tick spacing, bespoke amplification) create no security margin at all;
* they budget for fees and slippage, because moving state is a cost, not an obstacle — assume the
  attacker is willing to spend real money to reach the corner, and to use flash liquidity so that the
  balance sheet to do it exists inside one transaction;
* they engineer the *magnitudes* as deliberately as the trigger: a one-unit error is worthless against a
  healthy balance and 3.85% against a nine-wei balance, and choosing the balance is part of the attack.

Auditing assumption that follows: **assume the extremal input is chosen adversarially and exactly**, and
that any bound in the code will be evaluated at equality by someone who has solved for it.

---

## 12. Provenance

| claim | status |
|---|---|
| `computeSwapStep` `>=` → `>` and the `startSqrtP` guard | **source-quoted** — diff of `ks-elastic-sc-legacy` vs `ks-elastic-sc`, commit `53bdaeb` (2023-05-09) |
| `estimateIncrementalLiquidity` floors `deltaL` under a comment that says round up | **source-quoted** — `SwapMath.sol` L186-L194 of the July-2023 tree |
| `Pool.sol` `if (swapData.sqrtP != swapData.nextSqrtP) { … break; }` | **source-quoted** — L412-L419 of that tree (pre-fix: L404-L408 of the legacy tree) |
| reach-vs-input `…999`/`…000`, `3 wei` sub-swap, 500 ETHx flash loan, 6.364 WETH profit | **reported** — BlockSec, CertiK, 100proof, Elysia analyses |
| the 74× sensitivity ratio and the `deltaL` derivative | **derived by us** — script in §8 |
| `_swapGivenOut`, `_upscale`, `_downscaleUp`, `_downscaleDown` | **source-quoted** — `balancer-v2-monorepo` @ `21dc0f223b…` (`BaseGeneralPool.sol`, L68-L85) and `e7918601ba…` (`ScalingHelpers.sol`, L35-L48); both files unchanged since 2022-10, i.e. these are the versions in production in 2025 |
| `_calcInGivenOut`'s `+1` and `_calculateInvariant`'s "Always round down" | **source-quoted** — `StableMath.sol` @ `b46023f7c5…`, L164-L199 and L57-L71 |
| the `+1` and the `_upscale` floor being the same unit, and cancelling at the corner | **derived by us** from those three functions |
| the `D`-vs-one-unit table and the `≈ 1/(n·b)` scaling | **derived by us** — script in §8 |
| 2025-11-03 event: date, chains, `v5` pools with expired pause windows, V3 unaffected | **reported** — Balancer's statement, Certora, BlockSec |
| ~$128M–$128.6M (PeckShield, Check Point, DefiLlama) and ">$125M including forks" (BlockSec) | **reported** |
| the operation sequence in §3.5 (exitSwap, batch flash-swap of BPT, calculated hops) | **reported** — reconstructed from Balancer's and third-party analyses; not re-run by us |
| `_swapWithBpt`'s second `_upscale` on a requested output | **source-quoted** — `ComposableStablePool.sol` L323-L327 @ `12c3026fd9c0c5132b1d0aef7b340b399ca32308` |
| `_calcTokenInGivenExactBptOut` rounds the BPT-priced input up (`divUp`/`mulUp`) | **source-quoted** — `StableMath.sol` L257-L295 |
| `_scalingFactor()` override turning the scaling factor non-unitary (2021-07-16), and the comment that names this as the only way `_upscale` can lose precision | **reported** — OpenZeppelin's analysis; the `_upscale` comment itself is **source-quoted** |
| the `mulUp` BPT charge cancelling the `mulDown` upscale, and the storage-consistency invariant that catches it | **reported** — Quint's model of the exploit; we reproduce the arithmetic, not their model |
| 2025-11-03 07:46:47 UTC, Hypernative detection, CSPv5 vs v6, forks (Beets, BEX), chains | **reported** |
| ≈19,239 ETH from the two Ethereum pools; `100,000,000,000` → `(299 \| 6,551,708,809)` after 25 repetitions; 30 ping-pong cycles, 31 micro-swaps at 17 wei; BPT mint cascade `1e4 … 1e22`; `manageUserBalance(WITHDRAW_INTERNAL)` | **reported** — CertiK and Bearby traces, BlockSec |
| scaling factors `1.073369637857500505e18` (osETH) and `1.239655095734259789e18` (wstETH) | **reported** — on-chain values as published |
| the fee-vs-loss ratio (~0.2% at a 0.01% tier) and the `1/(n·b)` framing | **derived by us** from the quoted formula |
| KyberSwap loss ~$48.8M, date 2023-11-22, chains | **reported** |
| ComposableStablePool registers its own BPT as a token, so a "two-token" pool has `n = 3` | **source-quoted** — `ComposableStablePoolStorage.sol` token slots and `_scalingFactor0..5` setup, L58-L119 |
| the effective scaling factor is `_getScalingFactor(i).mulDown(_getTokenRate(i))`, i.e. decimals × a *cached, mutable* rate, floored once more | **source-quoted** — `ComposableStablePoolRates.sol` L270-L283 |
| affected chains: Ethereum, Base, Avalanche, Gnosis, Berachain, Polygon, Sonic, Arbitrum, Optimism; forks BEX (Berachain) and Beets (Sonic) | **reported** — Balancer's preliminary incident report |
| the pool-by-pool list and per-pool amounts in §9.3 (osETH/WETH, wstETH/WETH, wstETH/rETH/sfrxETH, ezETH/WETH, rsETH/WETH, weETH/rETH on Ethereum; wstETH/rETH/cbETH on BEX; rETH/WETH, weETH/WETH, cbETH/WETH on Base) | **reported** — the compilation of drained pool IDs published after the incident |
| 24,733 ETH across the Ethereum pools; the two Ethereum pools ≈19,239 ETH | **reported** — two independent tallies; the difference is the other Ethereum pools in the list |
| Hypernative's first alarm 07:46 UTC and CSPv6 pools paused by 08:06–08:07 | **reported** — Balancer's report |
| the per-pool severity spread being `1/(n·b)` against each pool's depth | **derived by us** from §3.4 and the published amounts |
| KyberSwap on six chains (Ethereum, Arbitrum, Optimism, Polygon, Base, Avalanche); per-chain totals differ between trackers, the chain count does not | **reported** — Rekt, CertiK, The Block, Neptune Mutual |
| KyberSwap per-pool construction: 10,000 wstETH flash loan, price pushed 1.05 → 0.0000152, 3.4 wstETH minted across `[0.0000146, 0.0000153]`, 0.56 burned, swaps of 1,056 and 3,911 wstETH; vacuum at tick 305000 with a 408-tick range in the ETHx/USDC instance | **reported** — CertiK's walkthrough and the published analysis of the ETH/wstETH pool |
| the reading that the burn "tuned the state to the arithmetic" | **our interpretation** of the reported magnitude, flagged as such |
| the two-contract architecture: coordinator `0x54b535…a30d` and a math helper at `0x679b36…381e` with one entrypoint `0x524c9e20(balances[], scalingFactors[], tokenIn, tokenOut, amountOut, amp, fee)` | **reported** — Coinspect and BlockSec; that the helper is Balancer's own `StableMath` re-deployed is **inferred** from its `BAL`-prefixed error strings |
| binary search over the invariant boundary, with `BAL#004` (division by zero) used as the boundary signal | **reported** — Coinspect's reconstruction |
| the coordinator's per-pool parameters `trickIndex`, `trickRate`, `trickAmt` (`17` osETH pool, `4` wstETH pool), `startingRate`, and `121` vs `105` swap steps | **reported** — decompiled pseudocode (Coinspect, Bearby), *not* source; the field names are the decompiler's |
| 226 `Swap` events in the first transaction, the ÷100 exit ladder and the ×1000 BPT mint ladder, 65 fee transfers declining from `0.414` osETH to `3e-18` osETH | **reported** — Bearby's decoding of the trace and Check Point's analysis |
| `A = 200,000` (osETH pool) and `A = 5,000,000` (wstETH pool) | **reported** — from the pools' on-chain parameters |
| the starting balance `100,000,000,000` and the iteration count (`25`) being computed off chain and passed in | **reported** — BlockSec |
| the theft completing inside the contract's constructor | **reported** — Check Point, and consistent with the single-deployment transaction |
| KyberSwap: `A = calcReachAmount(...) − 1`, chosen as the largest amount that still fails the reach test because the overshoot grows with `deltaL` | **reported** rationale (BlockSec) + **derived by us** from `calcFinalPrice`'s dependence on `deltaL` |
| `calcReachAmount` / `estimateIncrementalLiquidity` / `calcFinalPrice` being `pure`, hence queryable by `eth_call` | **source-quoted** — `SwapMath.sol` of the pre-fix tree |
| the capability profile in §11 (mathematical training, months of work) | **reported**, and deliberately anonymous: no name, no legal history, no attribution asserted |

## 13. Sources, ranked by what they can carry

Public accounts of these two incidents contradict each other in ways that matter, so this is a working
list rather than a bibliography: what each source is *evidence for*, and where it is wrong or weaker than
a neighbour.

### 13.1 Balancer V2, Composable Stable Pools (2025-11-03)

| source | use it for | caveat |
|---|---|---|
| [**Bearby — "Anatomy of the Balancer V2 ComposableStablePool Hack"**](https://blog.bearby.io/blog/balancer-v2-stable-pool-hack-2025/) | the **best account of the transaction**: 226 `Swap` events decoded (121 on the osETH pool, 105 on the wstETH pool), the three phases, the ÷100 exit cascade and ×1000 BPT-mint cascade, `A = 200,000` vs `A = 5,000,000`, the exact internal-balance deltas, the `mulDown` relative-loss table at 1/8/9/17/69 wei, and `cast` commands that reproduce every number | a blog, not a peer-reviewed write-up; per-token totals differ from other analyses at the wei level |
| [**Coinspect — "Balancer V2 Stable Pools Exploit: Rate Manipulation"**](https://www.coinspect.com/blog/balancer-rate-manipulation-exploit/), and the case page ["Balancer V2 Stable Pools Rate Manipulation"](https://www.coinspect.com/learn-evm-attacks/cases/balancer-v2-stable-pools-rate-manipulation) | the **solver**: SC1/SC2 split, selector `0x524c9e20`, the helper's parameter tuple, binary search with `BAL#004` as the boundary signal, the `trickIndex`/`trickRate`/`trickAmt` fields, and decompiled `SC1_decompiled.sol` / `SC2_decompiled.sol` alongside a runnable reproduction | the Solidity on that page is a *reproduction*, not the attacker's source; field names are the decompiler's and some constants are tidied |
| [**Check Point Research — "How an Attacker Drained $128M from Balancer Through Rounding Error Exploitation"**](https://research.checkpoint.com/2025/how-an-attacker-drained-128m-from-balancer-through-rounding-error-exploitation/) | first-hand monitoring timeline; that the theft happened **inside the constructor**; the three-address structure; the 65 transfers to the Protocol Fees Collector declining `0.414 → 3e-18` osETH | two errors, both instructive: it says "**six** networks" where Balancer's own report names nine, and reads the 65 **fee transfers** as "65 identical cycles", which the 226 decoded `Swap` events contradict |
| [**Balancer's preliminary incident report**](https://x.com/balancer/status/1986104426667401241) | the only authoritative statement of **scope**: nine chains, CSPv5 with expired pause windows, CSPv6 auto-paused by Hypernative, V3 and other pool types unaffected, forks BEX/Beets | a thread, no transaction-level detail |
| [**rekt — "Balancer: Rekt II"**](https://rekt.news/balancer-rekt2) | the **pool-by-pool list with pool IDs and amounts**, plus the fork totals (BEX ≈ $12.86M recovered, Beets ≈ $3.4M on Sonic) | secondary aggregation; figures move as recoveries land |
| [**OpenZeppelin — "Understanding the Balancer V2 exploit"**](https://www.openzeppelin.com/news/understanding-the-balancer-v2-exploit) | why the precondition existed: the 2021-07-16 `_scalingFactor()` override in `MetaStablePool`, and which pools the old audit actually covered | analysis of the pattern, not of the 2025 operation |
| [**Quint — "balancerbug"**](https://quint.sh/posts/balancerbug) | the invariant that *would* have caught it: `D_stored ≤ D(balances_true)`, and the three natural invariants that miss | a modelling post; its model is not the deployed code |

### 13.2 KyberSwap Elastic (2023-11-22/23)

| source | use it for | caveat |
|---|---|---|
| [**BlockSec — "Yet Another Tragedy of Precision Loss"**](https://blocksec.com/blog/yet-another-tragedy-of-precision-loss-an-in-depth-analysis-of-the-kyber-swap-incident-1) | the **root cause at line level**: `estimateIncrementalLiquidity` floors `deltaL` under a comment that says round up (`mulDivFloor`, L189), the `!=` test, and the doubled liquidity in the events: `74,692,747,583,654,757,908 → 149,385,495,167,309,515,816` | pool-specific; read with the companion post below |
| [**BlockSec — "Masterful Exploitation of Rounding Errors with Exceedingly Subtle Calculations"**](https://blocksec.com/blog/kyberswap-incident-masterful-exploitation-of-rounding-errors-with-exceedingly-subtle-calculations) | the **per-pool script**, six steps, on the frxETH/WETH pool `0xfd7b…`: 2,000 WETH Aave flash loan, 6.850 WETH to push price into the vacuum, mint-then-burn to fix the range and total liquidity, 387.170 WETH placed so `nextTick == currentTick`, 0.06 frxETH back out for 396.244 WETH | describes one pool; do not generalise its amounts |
| [**CertiK — "KyberSwap Elastic"**](https://www.certik.com/blog/kyberswap-elastic) | the **ETHx/USDC instance** end to end (500 ETHx flash loan, tick 305000, the 408-tick range, `usedAmount` = `…360000000` vs input `…359999999`), and the per-chain loss table | total differs from other trackers; per-chain splits conflict across sources |
| [**KyberSwap — post-mortem of the Elastic exploit**](https://blog.kyberswap.com/post-mortem-kyberswap-elastic-exploit/) | the protocol's account, the pre-fix `>=` in `computeSwapStep` and the May-2023 change to `>`, and the exact `sqrtP` values (`339155191902819413739723733068166101` vs the tick-305408 price `…12225936896397443374`) | written by the affected party; no solver detail |
| [**SharkTeam report (PDF)**](https://www.sharkteam.org/report/analysis/20231127001A_en.pdf) | the reach/input digits for the wstETH/ETH pool (`1,056.056735638220800000` vs `…799999`) and the tick `-111311` vs `-111310` | a short PDF; no multi-pool treatment |
| [**rekt — "KyberSwap: Rekt"**](https://rekt.news/kyberswap-rekt) / [**The Block**](https://www.theblock.co/news/regulation/2023-11-22-dex-protocol-kyberswap-appears-to-lose-47-million-in-possible-exploit-264432) / [**Neptune Mutual**](https://medium.com/neptune-mutual/how-was-the-kyber-network-exploited-f0e553352dd0) | the **six-chain scope** and the per-chain totals, which differ between them (`$20.7M` vs `$16.8M` on Arbitrum, etc.) | aggregator-grade; the chain *count* is stable, the split is not |

### 13.3 Reading order, and the rule

For the arithmetic, read the code (§2, §3, §10 quote it verbatim) and use these pages for the *operation*.
For the operation, prefer the source that decoded events over the source that summarised them: Bearby's 226
`Swap` events beat "65 identical cycles"; Balancer's nine-chain list beats "six networks"; BlockSec's
`74,692,747,583,654,757,908 → 149,385,495,167,309,515,816` beats any prose about "double counting". When
two accounts disagree, the tie-break is always the same — **which one counted the events**, and can you
reproduce the count with `cast`.

