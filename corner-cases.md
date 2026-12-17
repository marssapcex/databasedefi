# Corner cases — the edge of the edge

Notes for machines and humans who audit arithmetic-heavy contracts. Everything here is one idea:
**an edge case is a boundary you can enumerate; a corner case is a product of conditions where the
boundary stops being a line and becomes a single point — and where the profitable number is usually
one wei away from the safe one.**

Four incidents are used as the spine, in increasing order of distance from "numeric":

| incident | date | loss | what the attacker had to solve |
|---|---|---|---|
| Indexed Finance | 2021-10-14 | ~$16.5M | a **regime flag** (`ready`) that prices a token from a fabricated denominator, and a donation that moves real balances outside the accounting |
| Balancer (Linear/Boosted) | 2023-08-27 | ~$2.12M ($242M at risk) | an output that **rounds to zero** because it is smaller than the token's scaling factor |
| KyberSwap Elastic | 2023-11-22 | ~$48.8M | an input **one wei short** of the reach amount, where a rounding error larger than the remaining distance to the tick flips the branch |
| Rhea / Burrowland | 2026-04-16 | ~$18.4M | no number at all — a **predicate over the shape of the route** |

The Rhea entry is in this list on purpose. It is the counter-example that keeps the taxonomy honest: not
every sophisticated exploit is a magic number, and a checklist that only hunts for magic numbers misses it.

---

## 0. Definitions, sharpened

**Edge case.** One predicate, evaluated at its boundary. `x == 0`, `x == type(uint256).max`,
`array.length == 0`, `x == x` after a subtraction that saturates. You find these by listing the
extremes of every variable, and you can usually test them with a table.

**Corner case.** Two or more boundaries crossing at once, where the *order* or *coincidence* of the
checks decides the outcome:

```
corner = (a is at its boundary) ∧ (b is at its boundary) ∧ (the branch taken depends on the tie)
```

Three consequences that matter for auditing:

1. **The set of triggering inputs can be a single point**, and that point is a function of state
   (`A*(S)`), not a constant. You cannot fuzz for it; you have to solve for it.
2. **The state is part of the input.** The attacker's first job is not finding the number, it is
   manufacturing the state `S` in which a reachable number is profitable. That is what flash loans,
   `exitSwap`, dust swaps and donations are for.
3. **Correct behaviour at the boundary is often not what the comment says.** In two of the four cases
   below the defect is exactly *"the code does not do what the comment on the line above says it does"*.

The old phrasing — *"test the edges"* — produces `x=0` and `x=MAX`. The useful phrasing is:
**for each comparison, what does the code do at equality; for each division, which integer does it
collapse to; for each flag, who can flip it and what did it price before the flip.**

---

## 1. Why the money is at the corner

Five structural reasons, each with a real instance in this document.

**(a) Equality is a branch.** `>=` and `>` differ only at one point, and that point is exactly where
"reached the target" and "did not reach the target" are decided. [KyberSwap, §2.1]

**(b) Quantisation.** Integer division maps an interval of reals onto a single integer, and one of
those integers is `0`. A non-zero quantity becoming zero is not an edge case of the *value*; it is a
corner case of the *representation*. [Balancer, §3]

**(c) Regime switches.** A boolean that means "this token is initialised" silently selects a
different pricing formula. Whoever can flip the flag controls which formula is used.
[Indexed, §4]

**(d) One-way bias plus repetition.** Rounding that always favours one side is dust per call and
unbounded per batch, because Vault-style batches settle at the end and nothing re-arbitrages between
hops. [Balancer, §3.4]

**(e) Local guarantees composed into a global claim.** Each leg's minimum is true; their sum is a
fiction. There is no numeric boundary at all, so a fuzzer aimed at amounts finds nothing.
[Rhea, §5]

---

## 2. Case 1 — KyberSwap Elastic: one wei short of a tick

### 2.1 The line, and its twin from seven months earlier

`contracts/libraries/SwapMath.sol`, `computeSwapStep` (as of the July-2023 snapshot of
`KyberNetwork/ks-elastic-sc`, which is the tree the November exploit ran against):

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

The sibling tree (`ks-elastic-sc-legacy`, January 2023) has `>=` where this has `>`:

```diff
     if (
-      (isExactInput && usedAmount >= specifiedAmount) ||
+      (isExactInput && usedAmount > specifiedAmount) ||
       (!isExactInput && usedAmount <= specifiedAmount)
     ) {
```

That single-character change is commit `53bdaeb`, *"Adjust condition for calculating amount and price
in computeSwapStep"*, May 2023, and it landed because of a May 2023 disclosure of a **different**
double-count in the same function — the one where the swap lands exactly on the boundary and the
liquidity gets added twice. Its companion fix is in `Pool.sol`:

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

Read that as a sentence: *"if the price did not reach the target, the swap is finished; recompute the tick
from wherever the price ended up."* Both branches of that sentence are wrong at exactly one value —
`swapData.sqrtP == swapData.nextSqrtP` — and the May patch guards a second equality inside it
(`sqrtP == startSqrtP`, i.e. a swap so small the price did not move). The November exploit lives one
step further in: a state where `nextSqrtP < sqrtP`, which the loop's `!=` interprets as *"the swap is
finished"* rather than *"the price overshot"*.

### 2.2 Where the overshoot comes from

`estimateIncrementalLiquidity`, the price-increasing exact-input branch (verbatim):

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

The comment says *round up deltaL, to round down nextSqrtP*. The call is `mulDivFloor`. `deltaL` sits in
the **denominator** of `calcFinalPrice`:

```solidity
      uint256 tmp = FullMath.mulDivFloor(absDelta, C.TWO_POW_96, currentSqrtP);
      if (isExactInput) {
        return FullMath.mulDivFloor(liquidity + tmp, currentSqrtP, liquidity + deltaL);
      } else {
```

so flooring it makes the denominator smaller and `nextSqrtP` **larger** — the price rounds *up*, in the
one direction that can carry it past the tick boundary the caller was told it would not reach.

This is the highest-value species of bug in the whole document: **a rounding directive that exists only
as a comment.** The code is internally consistent, compiles, passes the happy-path tests, and is wrong
by one unit in the direction that matters. If the sentence had been written as a test
(`assert(nextSqrtP <= targetSqrtP)`), the bug could not have shipped.

### 2.3 How wide is the window? Not one wei — seventy-four times the gap

The published trigger values are the ones to keep in mind, because they look like typos and are not:

| quantity | value |
|---|---|
| reach amount computed by `calcReachAmount` | `244080034447360000000` |
| input the attacker actually sent | `244080034447359999999` |
| second swap: reach vs input | `387170294533120000000` vs `387170294533119999999` |
| third (wstETH) sample: reach vs input | `1056.056735638220800000` vs `1056.056735638220799999` |

One wei. Always one wei, because the attacker picked the largest amount that still takes the
"insufficient to reach the target" branch.

Now the part that makes it *engineering* rather than luck. With the state of the exploited pool
(`baseL = 74,692,747,583,654,757,908`, `sqrtP = 20,693,058,119,558,072,255,665,971,001,964`, tick
boundary at `…255,662,180,724,088`):

```
gap from current price to the tick boundary : 3,790,277,876
change in nextSqrtP from one unit of deltaL : 280,494,573,887
ratio                                       : 74.0x
```

The rounding error is **74 times larger than the entire remaining distance to the tick**. So the
attacker does not need to find a one-wei needle; they need to arrange for the remaining distance to be
*smaller than the error*, which they do by trading right up to the boundary first (§2.4 step 2). Once
that is true, a whole band of amounts is exploitable, and the band is easy to find by bisection.

(Arithmetic: this repository's own transcription of the three formulas, run locally; the numbers are
ours, the trigger values in the table are from the cited analyses.)

### 2.4 The sequence, and why each step is forced

1. **Empty the range you are about to poison.** Push the price with a large swap until the current
   tick sits in a region where the liquidity is essentially the attacker's own. (The attacker first
   flash-swapped ~500 ETHx worth into a pool holding 2.8 ETHx, spending 246.754 ETHx for 32,389.63
   USDC.)
2. **Park the price just above a tick boundary.** The distance `cur − sqrtP(tick)` is now ~10^9 in
   sqrt units, which is smaller than the rounding error. This is the state-construction step, and it is
   the one that costs money: every wei of price movement here is paid in swap fees and slippage.
3. **Send `reach − 1`.** The pool concludes the tick was not reached, sets `nextSqrtP` from
   `calcFinalPrice`, and that value is past the boundary. `sqrtP != nextSqrtP` → `break`: **no
   `_updateLiquidityAndCrossTick`**, no `baseL` update — but `swapData.currentTick` is recomputed from
   the overshot price, so the bookkeeping now says "we are on the other side of the tick" while the
   liquidity still says "we are on this side".
4. **Swap back.** The price now genuinely descends across that boundary, `_updateLiquidityAndCrossTick`
   runs, and the liquidity that was never removed is added back. `baseL` becomes `≈ 2L` for a range
   that holds `L`. Flywheel: the second swap's price is computed against doubled liquidity, so
   `swapDwonside` returns more WETH than the attacker put in.
5. **Repay the flash loan.** Published result: 6.364 WETH and 1.117 frxETH profit from one pool;
   ~$48.8M across chains.

The lesson is in step 3's asymmetry: **one code path updates the price, the other updates the
liquidity, and they are allowed to disagree.** In a correct AMM they cannot — `nextSqrtP` is the
arithmetic consequence of the liquidity that will be used for the next step. The fix is not a better
`!=`; it is the invariant `nextSqrtP <= sqrtP(tick)` on the "did not reach" branch, enforced, and the
same invariant in the other direction on the way back.

---

## 3. Case 2 — Balancer: an output that is not small, it is zero

### 3.1 The scaling layer

`pkg/pool-linear/contracts/LinearPool.sol`, `_onSwapGeneral` (tag of May 2023, pre-exploit):

```solidity
        if (request.kind == IVault.SwapKind.GIVEN_IN) {
            // The amount given is for token in, the amount calculated is for token out
            request.amount = _upscale(request.amount, scalingFactors[indexIn]);
            uint256 amountOut = _onSwapGivenIn(request, balances, params);

            // amountOut tokens are exiting the Pool, so we round down.
            return _downscaleDown(amountOut, scalingFactors[indexOut]);
        } else {
            // The amount given is for token out, the amount calculated is for token in
            request.amount = _upscale(request.amount, scalingFactors[indexOut]);
            uint256 amountIn = _onSwapGivenOut(request, balances, params);

            // amountIn tokens are entering the Pool, so we round up.
            return _downscaleUp(amountIn, scalingFactors[indexIn]);
        }
```

and the two helpers (`pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol`):

```solidity
function _upscale(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    // Upscale rounding wouldn't necessarily always go in the same direction: in a swap for example the balance of
    // token in should be rounded up, and that of token out rounded down. This is the only place where we round in
    // the same direction for all amounts, as the impact of this rounding is expected to be minimal.
    return FixedPoint.mulDown(amount, scalingFactor);
}
```

```solidity
function _downscaleDown(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    return FixedPoint.divDown(amount, scalingFactor);
}
```

`_downscaleDown(x, 1e12)` — the divisor for a 6-decimal token inside an 18-decimal accounting system —
returns `0` for every `x ∈ [0, 10^12)`. Not "a little too small". **Zero.** The swap succeeds, returns
nothing, and the input is credited to the pool's balance.

### 3.2 Why zero output is a profit

For a Linear Pool the yield-bearing token's rate is `balance / supply` (nominalised). A swap that puts
value *in* and takes nothing *out* is, from the pool's point of view, a **donation**: balance up,
supply unchanged, rate up. Then:

* `_updateTokenRateCache` writes that inflated rate into the cache;
* the **boosted** pool above it reads the cached rate as its scaling factor;
* the boosted pool now believes its own BPT is worth ~40× more than it was (`1,012,181,365,780,643,700`
  → `40,240,000,000,000,000,000` in the published trace), and repays the flash-borrowed BPT at par.

Two corners, not one: `amountOut < scalingFactor ⇒ 0`, **and** the second mode where `totalSupply`
reaches 0 and the code falls back to `rate = 1` (`_INITIAL_BPT_SUPPLY`-style reset). Either alone is
survivable; the pair in one transaction is not.

### 3.3 The three preconditions, and why "the function is buggy" is not enough

Balancer's own framing, and the useful part for an auditor: the rounding is only *exploitable* when

1. the exact-out / rounding-down path is reachable (Linear Pools: yes; even when balanced, they charge
   no fee, so micro-swaps are free),
2. a **rate provider** sits in the middle, converting a rounding error into a *price* error,
3. liquidity is **low enough** that the absolute error is a non-trivial fraction of it.

Stable Pools have (1); MetaStable Pools have (1)+(2) but not (3) in practice; Composable/Boosted pools
had all three. This is why the alert said "some pools" and not "Balancer is broken". **When you write
the finding, the affected set is `(path reachable) ∧ (magnifier present) ∧ (magnitude large)`, and
that intersection is the finding — the three-line code quote is not.**

### 3.4 The same archetype, sixty times bigger

Reported, not re-derived here: the November 2025 Balancer incident (~$120M across chains) is the same
species in `_swapGivenOut`: the requested *output* is upscaled with the floor-rounding `_upscale`, so
the invariant computation believes the trader takes slightly less than they do, the required input is
understated, and `D` — hence the BPT price — is dragged down; a batch of hops compounds it, and low
liquidity magnifies it. Same three preconditions, different line, 60× the loss two years later. If a
class is found once and the fix is local, expect the class again in the sibling function; that is a
checklist item, not a coincidence (§7, item 6).

---

## 4. Case 3 — Indexed Finance: a flag that changes the price formula

`contracts/balancer/IndexPool.sol` (`indexed-finance/indexed-core`), input-token resolution:

```solidity
  function _getInputToken(address token)
    internal
    view
    returns (Record memory record, uint256 realBalance)
  {
    record = _records[token];
    require(record.bound, "ERR_NOT_BOUND");

    realBalance = record.balance;
    // If the input token is not initialized, we use the minimum
    // initial weight and minimum initial balance instead of the
    // real values for price and output calculations.
    if (!record.ready) {
      record.balance = _minimumBalances[token];
      uint256 realToMinRatio = bdiv(
        bsub(record.balance, realBalance),
        record.balance
      );
      uint256 weightPremium = bmul(MIN_WEIGHT / 10, realToMinRatio);
      record.denorm = uint96(badd(MIN_WEIGHT, weightPremium));
    }
  }
```

and the flag's only writer:

```solidity
  function gulp(address token) external override _lock_ {
    Record storage record = _records[token];
    uint256 balance = IERC20(token).balanceOf(address(this));
    if (record.bound) {
      if (!record.ready) {
        uint256 minimumBalance = _minimumBalances[token];
        if (balance >= minimumBalance) {
          _minimumBalances[token] = 0;
          record.ready = true;
          emit LOG_TOKEN_READY(token);
          uint256 additionalBalance = bsub(balance, minimumBalance);
          uint256 balRatio = bdiv(additionalBalance, minimumBalance);
          uint96 newDenorm = uint96(badd(MIN_WEIGHT, bmul(MIN_WEIGHT, balRatio)));
          if (newDenorm > 2 * MIN_WEIGHT) newDenorm = uint96(2 * MIN_WEIGHT);
          record.denorm = newDenorm;
          record.lastDenormUpdate = uint40(now);
          _totalWeight = badd(_totalWeight, newDenorm);
          emit LOG_DENORM_UPDATED(token, record.denorm);
        }
      }
      _records[token].balance = balance;
    } else {
```

Three corner-shaped facts in twenty lines:

1. **A second pricing mode exists.** While `!ready`, the pool prices the token using
   `_minimumBalances[token]` — a number the *controller* set — not the token's real balance. The comment
   admits it ("we use the minimum initial weight and minimum initial balance instead of the real
   values"). Any attacker who can trade against a token that is bound but not ready is trading against a
   fabricated denominator.
2. **The flag flips on `>=`, and equality is the cheapest possible outcome.** `balance == minimumBalance`
   ⇒ `additionalBalance = 0` ⇒ `balRatio = 0` ⇒ `newDenorm = MIN_WEIGHT`. So the *exact* boundary case
   assigns the **lowest permissible weight** to a token that is, at that instant, worth precisely its
   documented minimum. If a token is about to be swapped in, `MIN_WEIGHT` is the most favourable
   valuation the pool can produce. (Derived here from the source; whether the October 2021 attacker used
   the equality case specifically is not something we claim.)
3. **`record.balance` is a book, not a measurement.** It is synced only by `gulp()` and by the pool's own
   pull/push helpers. A plain `transfer` to the pool changes the real balance and leaves the book alone,
   which means the pool can be moved between regimes by an action that goes through none of its checks.
   `joinPool`'s only size limit is the caller's own `maxAmountsIn` per token per call:

```solidity
      uint256 tokenAmountIn = bmul(ratio, record.balance);
      require(tokenAmountIn != 0, "ERR_MATH_APPROX");
      require(tokenAmountIn <= maxAmountsIn[i], "ERR_LIMIT_IN");
```

Reported from the incident and the court filings: `$157M` of flash loans, `$109M` spent buying nearly all
of one pool's UNI (which the pool used as its benchmark for total value), UNI's internal price reaching
**860×** its market price while the pool's own valuation estimate fell by **~380×**, and then a
`$2.4M` Sushi **donation** — not a swap — that pushed a newly introduced token past whatever limit was
supposed to constrain it, allowing the attacker to mint index tokens at the collapsed valuation and
redeem them for the real assets. ~$16.5M out of two pools for roughly 3 ETH in fees.

Why this belongs in a document about corners: the *exploit* is not an overflow, an underflow, or a
boundary in a loop. It is a **regime switch whose trigger is an accounting variable that the attacker
can move with an action the accounting does not see** — and the switch changes the *formula*, not a
parameter. An auditor enumerating extreme values of amounts never finds this; an auditor asking
"which state variables select a code path, and who can change them without going through the code that
maintains them" finds it immediately.

---

## 5. Case 4 — Rhea/Burrowland: a corner with no numbers in it

The full analysis is in [`audit-findings/rhea-burrowland-route-double-count/`](audit-findings/rhea-burrowland-route-double-count/audit.md).
Kept to one paragraph here, because it is the counter-example:

```rust
        let min_amount_out = actions.iter().filter(|a| a.get_token_out() == token_out).map(|a| a.get_min_amount_out()).sum();
```

The guarantee "this leg delivers `min_amount_out`" is true for every leg. Composing those truths by a
token-name filter produces a false global claim, because a leg's output can be *spent* by a later leg.
There is no `A*`, no ±1, no rounding direction. The trigger is a predicate over the **shape** of the
caller's data:

```
∃ a, b :  out(a) = T  ∧  T is consumed by b (or by anything after b)  ∧  min_out(a) is summed
```

And the "safety check" that was supposed to bound it (`min_amount_out >= oracle·(1−slip)`) is one-sided,
so it *rewards* inflation. Two lessons for this document: (i) some corners are structural, so the
search space is a grammar, not an integer range; (ii) a validation that recomputes a number from the
caller's own input has validated nothing — that is the same failure as §2's rounding comment and §4's
flag, expressed one level of abstraction higher: **the code compared the input to itself.**

---

## 6. The search problem

Everything above is one problem in three costumes. Formally, the attacker needs

```
find (S, A) such that  Profit(S, A) > 0
where S = post-state of a sequence of permissionless calls, A = a chosen amount
```

| regime | who | what `A*` looks like | how to find it |
|---|---|---|---|
| **numeric, smooth** | Balancer 2023/2025, Rhea-style fee bugs | an interval; any `A` in it works | solve `∂Profit/∂A = 0`; pick the boundary |
| **numeric, pinned** | KyberSwap 2023 | a set whose width is `(rounding error − distance to boundary)`; often a handful of wei | compute the error and the distance analytically; then bisect on `A` |
| **structural** | Rhea, Indexed's flag | no `A` at all; a predicate on the call graph / state flags | grammar fuzz, differential tests, "who can flip this flag" review |

Practical notes that survive contact with an actual chain:

* **`A*` is a function of `S`, so compute the state first.** In KyberSwap the attacker's real cost was
  step 2 of §2.4 (parking the price within `error` of the boundary). Every wei of that parking job is
  paid for; that is the "use real money to push the state to the number you want" part of the folklore,
  and it is a payable operation, not a free one.
* **Bisect, don't fuzz.** A one-dimensional search for a threshold is `O(log range)` `eth_call`s
  against an archive node, or a `console.log` loop in a Foundry test. A blind fuzzer over 256-bit
  amounts will never sample the right wei; a solver with the formula in hand needs one binary search.
* **Make the search property, not the amount, the object.** Instead of "does a big swap make money",
  assert `nextSqrtP <= targetSqrtP` (KyberSwap), `_downscaleDown(out) != 0 || out == 0` (Balancer),
  `!ready ⇒ value(pool) >= sum(value(real tokens))` (Indexed), `Σ counted minima ≤ Σ terminal minima`
  (Rhea). A property with a symbolic input (`halmos`, `hevm`, `crytic-compile` + `echidna` with
  `--test-mode assertion`) finds the corner; a fixed corpus of amounts does not.
* **Prefer differential oracles.** Two implementations of the same quantity — `calcReachAmount` inside
  the loop vs `TickMath.getTickAtSqrtRatio` outside it, the pool's `record.balance` vs
  `token.balanceOf`, a leg's declared minimum vs the settled transfer — disagreeing by one unit *is* the
  bug. Any pair of code paths that should agree is a free oracle: assert equality with a tolerance of
  **exactly zero** and let the tool find the input.
* **Enumerate regimes, not just values.** For every boolean/sentinel, ask: which formula does it select,
  what is the value of that formula at the flip point, and who writes it. Indexed's `ready` is the model:
  the flip point (`balance == minimumBalance`) is simultaneously the *worst* value the formula can return.

---

## 7. What to do while auditing — twelve checks

1. **List every comparison and mark the equality column.** For each `>`, `>=`, `<`, `<=`, `!=`: what
   happens *at* equality, and is the direction of the tie aligned with the protocol's interest? Write the
   answer down; the ones you cannot answer are the findings.
2. **Every `!=` between two computed quantities is a hidden `>` and `<`.** `if (a != b) { assumed_branch }`
   is only sound if `a > b` is impossible. Find the assert that proves it, or the branch is a bug
   (KyberSwap's `sqrtP != nextSqrtP`).
3. **Every `mulDiv*` call: whose favour?** Then check the comment above it says the same thing. Two of
   the four cases here are a mismatch between the comment and the rounding mode.
4. **Every division: what does it collapse to?** `x / k == 0` for `x < k` is a regime, not a rounding.
   Then: can the *result* of that division enter a state variable (balancer rate, `deltaL`, weight)?
5. **Every `if (x == 0)` fallback** (`supply == 0`, `liquidity == 0`, `balance == 0`) is a second set of
   formulas that nobody tests. Ask who can reach `x == 0` and what the fallback prices.
6. **When you find a bug in one function, audit its sibling.** Exact-in vs exact-out, up vs down,
   deposit vs withdraw, `LinearPool` vs `ComposableStablePool`. Balancer lost $2.12M in 2023 and ~$120M
   in 2025 on the same idea in different functions.
7. **Batch/repetition:** can a dust-level error be applied N times inside one transaction, or with
   settlement deferred? If yes, the dust is the exploit's unit, not its noise.
8. **Declared vs measured:** does any check use a number supplied by the caller (min out, slippage,
   expected amount) as if it were an observation? If yes, the check is a tautology (Rhea).
9. **Books vs balances:** for every accounting variable, name its writer. Anything that reads a real
   `balanceOf` and a stored `balance` in different places is a divergence waiting for a donation
   (Indexed's `gulp`).
10. **Postconditions, not just preconditions.** Write the invariant that must hold *after* the update
    (`nextSqrtP <= sqrtP(tick)`, `D_after >= D_before`, `Σ paid ≤ Σ received`). The exploits here are
    all "the postcondition was never written".
11. **The ±1 table.** For each bound `A*` you derive, test `A*−2, A*−1, A*, A*+1`. If your harness cannot
    construct `A*`, you have not understood the code yet — that is the same failure as the attacker's
    first day.
12. **Price the state, not just the amount.** For every exploit you sketch, write down the cost of
    reaching the required state (fees, slippage, capital locked, flash-loan fee). Many "bugs" die here;
    the ones that survive are the ones that get used.

---

## 8. Fix patterns

| pattern | shape | used by |
|---|---|---|
| **Canonical direction** | every rounding in a quantity that the protocol will receive rounds against the caller; the comment says which | Balancer (`_downscaleUp` for inputs), KyberSwap's intended `mulDivCeiling` |
| **Strict inequality at the boundary** | if "reached" and "almost reached" must be distinguishable, use `>` with an explicit proof that the `==` case is handled | KyberSwap May 2023 (`>=` → `>`) |
| **Postcondition assert** | `assert(nextSqrtP <= targetSqrtP)` in the "not reached" branch; `assert(D_after + tolerance >= D_before)` | absent in all three numeric cases here |
| **Eliminate the second mode** | do not price from a placeholder balance; revert while the token is not ready (Indexed) | — |
| **Make the flag unforgeable** | a flag that selects a formula must be writable only through the code path that maintains the corresponding numbers | Indexed |
| **One-sided → banded** | a validation on a self-declared number needs both bounds, and the bounds must be *observations* | Rhea (our `fix.md`) |
| **Re-derive at settle** | the settlement compares the delivered amount to the approved minimum, and re-runs the health check | Rhea |

The common denominator: **never let two code paths that should agree be allowed to disagree silently.**
One assert per pair is cheaper than one incident per pair.

---

## 9. The operator

Worth knowing because it changes what you defend against. Andean Medjedovic — Waterloo pure-math
undergrad at 14, master's finished in a year, Putnam score 39, two Code4rena wins in the summer of 2021
— took **one month** to write the Indexed exploit script, ran it on 2021-10-14 with `$157M` of flash
loans, and answered the 10%-bounty offer with *"You were out-traded. There is nothing you can do about
that."* Two years later, in November 2023, the same person is the prime suspect in the KyberSwap
`$48.4M` exploit; the FBI unsealed an indictment (wire fraud, attempted extortion, money laundering) in
February 2025; he is a fugitive after a period of detention in Europe that ended without extradition.

Two implications for the audit, not for the morality:

* **The threat model is a solver, not a script kiddie.** Both exploits are *derivations*: read the
  math, invert it, compute the exact input, pay the fees to construct the state. The defence that works
  against "try random amounts" (obscurity, weird parameters) is worth nothing here.
* **"Code is Law" has been tested and lost.** A New York jury convicted Avraham Eisenberg in April 2024
  for the Mango Markets exploit — his defence was that he had merely used the protocol as written. The
  technical lesson is the mirror image: *the code being unambiguous does not make the economics
  legitimate*, and from a defender's point of view both are irrelevant — the money leaves either way.

---

## 10. Reproduction

The two arithmetic claims in §2.3 are one-screen scripts. Sensitivity of the final price to one unit of
`deltaL` (price-increasing exact-input branch, integer-exact):

```python
Q96, FEE_UNITS, FEE = 1 << 96, 100_000, 400
L   = 74_692_747_583_654_757_908                    # baseL from the published SWAP event
cur = 20_693_058_119_558_072_255_665_971_001_964    # sqrtP at the moment of the poisoned swap
tgt = 20_693_058_119_558_072_255_662_180_724_088    # sqrtP of tick 111,310

def delta_l(a, bump=0):
    return (Q96 * (a * FEE)) // (2 * FEE_UNITS * cur) + bump

def next_sqrt_p(a, bump=0):
    tmp = (a * Q96) // cur
    return ((L + tmp) * cur) // (L + delta_l(a, bump))

a = 244_080_034_447_360_000_000
print(cur - tgt)                        # 3,790,277,876      distance to the tick
print(abs(next_sqrt_p(a) - next_sqrt_p(a, 1)))
# 280,494,573,887  -> one unit of deltaL is 74x the remaining distance
```

The ±1 harness, generic enough to paste into a Foundry test:

```solidity
function test_boundary_table() public {
    uint256 aStar = pool.reachAmountForTick(tick);       // your own derivation
    for (uint256 d = 0; d < 3; ++d) {
        uint256 a = aStar - d;
        (uint160 next, , , ) = math.computeSwapStep(liquidity, sqrtP, target, int256(a), true, false);
        assertLe(next, target, "price overshot the tick on the 'not reached' branch");
    }
}
```

If `aStar − 1` triggers the assertion and `aStar` does not, you have reproduced §2 with two lines of
defence and no attacker.

---

## 11. Provenance

| claim | status |
|---|---|
| `computeSwapStep` `>=` → `>` and the `startSqrtP` guard | **source-quoted** — diff of `ks-elastic-sc-legacy` vs `ks-elastic-sc`, commit `53bdaeb` (2023-05-09) |
| `estimateIncrementalLiquidity` floors `deltaL` under a comment that says round up | **source-quoted** — `SwapMath.sol` L186-L194 of the July-2023 tree |
| `Pool.sol` `if (swapData.sqrtP != swapData.nextSqrtP) { … break; }` | **source-quoted** — L412-L419 of that tree (pre-fix: L404-L408 of the legacy tree) |
| reach-vs-input values `…999`/`…000`, `3 wei` sub-swap, 500 ETHx flash loan, 6.364 WETH profit | **reported** — BlockSec, CertiK, 100proof, Elysia analyses |
| the 74× sensitivity ratio and the `deltaL` derivative | **derived by us** — the script in §10, run locally |
| `_onSwapGeneral`, `_upscale`, `_downscaleDown` | **source-quoted** — `balancer-v2-monorepo` @ `2a698757fbb6991c80f6bcce366ddc0d54d0afa9` |
| Aug-2023 loss $2.12M / $242M at risk; rate `1,012,181,365,780,643,700` → `40,240,000,000,000,000,000`; "output < scalingFactor ⇒ 0" | **reported** — BlockSec, Immunefi, Balancer |
| Nov-2025 Balancer `_swapGivenOut` upscale explanation, ~$120M | **reported** — not re-derived here; no code quoted |
| `_getInputToken`, `gulp`, `joinPool` | **source-quoted** — `indexed-finance/indexed-core` @ `master` |
| `ready`-flip at exact equality ⇒ `MIN_WEIGHT` | **derived by us** from those three functions; we do **not** claim the attacker used that exact case |
| $157M flash loan, 860× UNI, 380× valuation collapse, $2.4M Sushi donation, ~$16.5M, ~3 ETH fees | **reported** — Bloomberg Businessweek, The Globe and Mail, Indexed's own account |
| Medjedovic's timeline, indictment, fugitive status; Eisenberg's conviction | **reported** — DOJ/FBI releases, court filings as summarised in the press |
| Rhea numbers and the structural predicate | see `audit-findings/rhea-burrowland-route-double-count/poc.md` §8 |
