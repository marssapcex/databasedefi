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
§5 covers it (items 8 and 10) so that a document about arithmetic does not pretend the class is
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

(Numbers above: our own integer-exact transcription of the three formulas, script in §7; the trigger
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

---

## 3. Case 2 — Balancer V2, Composable Stable Pools: the invariant loses a unit it was told to keep

### 3.1 The path

`pkg/pool-utils/contracts/BaseGeneralPool.sol`, `_swapGivenOut` (last touched 2022-10-27 — the version
that ran in November 2025):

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

Every line here except one is defensible. `_upscaleArray` moves balances to 18-decimal accounting;
`_downscaleUp` rounds the **input** up, in the protocol's favour, as the comment says; fees are added
after scaling so the direction analysis stays clean. The odd line is the second: the caller's
**requested output** is upscaled with a function that floors — and it is floored *before* the invariant
math, so the pool computes how much it must be paid for a payout slightly smaller than the one it will
make.

The helper, comment included (`pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol`, last touched
2022-10-28):

```solidity
function _upscale(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    // Upscale rounding wouldn't necessarily always go in the same direction: in a swap for example the balance of
    // token in should be rounded up, and that of token out rounded down. This is the only place where we round in
    // the same direction for all amounts, as the impact of this rounding is expected to be minimal.
    return FixedPoint.mulDown(amount, scalingFactor);
}
```

Read that comment as the assumption under test: *"the impact of this rounding is expected to be
minimal."* It is minimal **relative to the amount**, and the amount is the attacker's to choose. The
floor loses at most one unit of 1e18 fixed point. Choose an amount whose 18-decimal representation is
`9`, and you have just lost up to 11% of it.

### 3.2 Two one-unit corrections in opposite directions, in the same units

Downstream, `StableMath._calcInGivenOut` (L164-L199) computes the required input and closes with a
deliberate safety nudge:

```solidity
        // Amount in, so we round up overall.
        balances[tokenIndexOut] = balances[tokenIndexOut].sub(tokenAmountOut);
        …
        return finalBalanceIn.sub(balances[tokenIndexIn]).add(1);
```

and the invariant it is solved against is floor-only by design:

```solidity
        // Always round down, to match Vyper's arithmetic (which always truncates).
```

Both the `+1` and the `_upscale` loss are **one unit of 1e18 fixed point**. The `+1` exists to absorb
exactly the kind of truncation that the invariant's Newton iterations produce — and a few lines earlier,
up in `_swapGivenOut`, a floor has already injected a `−(0 … 1)` into the amount the input is computed
*for*. At the corner these annihilate: the protocol's one-unit safety margin is spent cancelling an
accidental one-unit discount, and what remains is a systematic undercharge.

That is the cleanest way to say what "composing rounding directions" means: **two careful decisions,
each locally correct, cancel each other out, and the composite is the bug.** No single line is wrong
enough to be caught in review.

### 3.3 Why the invariant is the thing that breaks

For a Stable Pool the swap math is solved against `D`, and `D` is what a BPT is worth:

```
D  = invariant(balances, A)      (Newton iterations, every division floors)
BPT price ≈ D / totalSupply
```

A fee-charging swap is *supposed* to be strictly `D`-increasing: `D_after >= D_before` is the
postcondition that pays the LPs. An exact-out swap that undercharges the input breaks it in the other
direction: value leaves, `D_after < D_before`, and the shortfall is socialised across every BPT holder.
An ex-post check of one line —

```solidity
assert(D_after >= D_before);   // for a fee-paying swap, with the fee as the margin
```

— converts this into a revert. It is not in the code.

### 3.4 How large can a one-unit error be? It is a function of the balance

The stray unit lands in the invariant's input, and `∂D/∂b_i ≈ D/(n·b_i)`, so the *relative* damage is
`≈ 1/(n·b_i)`: it is not a property of the error, it is a property of the balance it is applied to.
Solving the n = 2 invariant exactly (script in §7) and perturbing **one** balance by one unit:

| balance of token out (1e18 units) | D | `D(b−1)/D` | loss of D |
|---|---|---|---|
| `9e18` (= 9 tokens) | 9.78e20 | 1.000000000 | ~1e-17 % |
| `9e15` | 2.75e20 | 1.000000000 | ~1e-14 % |
| `9e3` | 3.07e16 | 0.999962962 | **3.70e-3 %** |
| `90` | 6.60e15 | 0.996282502 | **0.372 %** |
| `9` (9 wei of nominal value) | 3.07e15 | 0.961499751 | **3.85 %** |

So the exploit is not "find a rounding error" — it is **drive a balance to single digits, then apply the
error to it**. That is the state construction, and it is why the affected set was
`exact-out reachable ∧ rate provider present ∧ liquidity low enough`: the first gives the error, the
second gives the scaling factor that makes the floor non-trivial, the third gives the denominator that
makes it large.

### 3.5 The operation

Reported shape of the 2025-11-03 event:

1. **Shrink the pool.** Composable Stable Pools hold their own BPT as a token, and the V2 Vault lets a
   `batchSwap` *flash-swap* it — take BPT out on credit, settle at the end of the batch. An `exitSwap`
   first drains the pool to near-nothing; this is the state-construction step of §3.4, and it is what
   turns a 1-unit error into a percentage.
2. **Run the biased hops.** Many small exact-out swaps, amounts chosen (not sampled) so each one
   undercharges by the stray unit; the Vault settles once, so nothing arbitrages the pool between hops.
3. **Harvest the deflated BPT.** `D` is now below its true value, so the BPT the attacker still owes is
   cheap; repaying it in the token that was drained returns the value difference. The published traces
   describe the attacker measuring parameters against the scaling factor, amplification, BPT rate and fee
   before each hop.

Scope, as reported: Composable Stable pools (`v5`, with expired pause windows) on Ethereum, Base,
Avalanche, Gnosis, BNB Chain, Polygon, Sonic, Arbitrum and Optimism; ~$128M–$128.6M per
PeckShield/Check Point/DefiLlama, ">$125M including forks" per BlockSec; Balancer V3 and the other V2
pool types unaffected; Certora's review attributed the failure to rounding in the root-invariant
computation and confirmed V3 rounds correctly.

---

## 4. The search problem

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
| **structural** | no `A` at all; a predicate over the call graph or a flag | grammar fuzz / differential tests / "who can flip this flag" review (§5, items 8, 10) |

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

## 5. What to do while auditing — twelve checks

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
    fixed locally reappears in the sibling function.

---

## 6. Fix patterns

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

## 7. Reproduction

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

## 8. The adversary, as a capability

No names, no biography — only what it changes about your threat model.

The people who find this class are not running scanners. Reporting on the later of the two incidents
describes an operator who completed a master's degree in pure mathematics at 18 and was preparing for
doctoral work, spent roughly a month writing the exploit script, and answered a bounty offer by pointing
out that the trades were within the protocol's own rules. Whether the attribution is right is not the
point; the *capability profile* is, and it is the one you should assume:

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

## 9. Provenance

| claim | status |
|---|---|
| `computeSwapStep` `>=` → `>` and the `startSqrtP` guard | **source-quoted** — diff of `ks-elastic-sc-legacy` vs `ks-elastic-sc`, commit `53bdaeb` (2023-05-09) |
| `estimateIncrementalLiquidity` floors `deltaL` under a comment that says round up | **source-quoted** — `SwapMath.sol` L186-L194 of the July-2023 tree |
| `Pool.sol` `if (swapData.sqrtP != swapData.nextSqrtP) { … break; }` | **source-quoted** — L412-L419 of that tree (pre-fix: L404-L408 of the legacy tree) |
| reach-vs-input `…999`/`…000`, `3 wei` sub-swap, 500 ETHx flash loan, 6.364 WETH profit | **reported** — BlockSec, CertiK, 100proof, Elysia analyses |
| the 74× sensitivity ratio and the `deltaL` derivative | **derived by us** — script in §7 |
| `_swapGivenOut`, `_upscale`, `_downscaleUp`, `_downscaleDown` | **source-quoted** — `balancer-v2-monorepo` @ `21dc0f223b…` (`BaseGeneralPool.sol`, L68-L85) and `e7918601ba…` (`ScalingHelpers.sol`, L35-L48); both files unchanged since 2022-10, i.e. these are the versions in production in 2025 |
| `_calcInGivenOut`'s `+1` and `_calculateInvariant`'s "Always round down" | **source-quoted** — `StableMath.sol` @ `b46023f7c5…`, L164-L199 and L57-L71 |
| the `+1` and the `_upscale` floor being the same unit, and cancelling at the corner | **derived by us** from those three functions |
| the `D`-vs-one-unit table and the `≈ 1/(n·b)` scaling | **derived by us** — script in §7 |
| 2025-11-03 event: date, chains, `v5` pools with expired pause windows, V3 unaffected | **reported** — Balancer's statement, Certora, BlockSec |
| ~$128M–$128.6M (PeckShield, Check Point, DefiLlama) and ">$125M including forks" (BlockSec) | **reported** |
| the operation sequence in §3.5 (exitSwap, batch flash-swap of BPT, calculated hops) | **reported** — reconstructed from Balancer's and third-party analyses; not re-run by us |
| KyberSwap loss ~$48.8M, date 2023-11-22, chains | **reported** |
| the capability profile in §8 (academic background, one month of development) | **reported**, and deliberately anonymous: no name, no legal history, no attribution asserted |
