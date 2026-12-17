Formal verification — the counterexamples, and the attack each one would have been

This file is the "if it had shipped" companion to audit.md: for every finding where a live deployment
would have been exploitable, the concrete call sequence an attacker would have used, in the numbers the
Prover itself printed where the Prover printed numbers. The specifications are quoted verbatim underneath
each path, because in this folder the spec *is* the bug report — a failing rule names the operation, the
state and the exact values.

Provenance. The CVL below is quoted from the public specifications: Certora/Examples
`DEFI/ConstantProductPool/certora/spec/ConstantProductPool.spec` (Trident), the Compound V3 report and
`Certora/comet` `certora/specs/comet.spec`, `hackmd.io/@certora/BkQ0t785K` (Aave V3, property names),
`hackmd.io/@SaferMaker/DAICertoraSurprise` (MakerDAO), the Notional post-mortem, and Certora's Uniswap v4
audit write-up. Where a number is the Prover's own counterexample assignment it is marked as such; the
rest is the standard exploit shape, not a published transaction (none of these were ever exploited).

================================================================================
1. SushiSwap Trident — drain both reserves with a donation and two calls
================================================================================

Setup. A ConstantProductPool for token0/token1 with reserves (r0, r1) and LP supply T. The pool reads its
balances from BentoBox: balance0/balance1 include tokens sent to the pool *outside* `_update`, so
balance ≥ reserve holds and is not an equality.

The Prover's own concrete assignment for the violating state: balance0 = 10,000, liquidity = 100,
totalSupply = 1,000, reserve0 = 1,000.

Step 1 — flash-borrow token0. The whole attack is self-funding; the loan only has to cover the donation.

Step 2 — donate token0 to the pool. A plain transfer to the pool (or a BentoBox deposit credited to the
pool's share balance) raises balance0 without touching reserve0. Choose the donation so that the buggy
computation

    amount0 = (liquidity * balance0) / totalSupply

equals reserve0 exactly. With the Prover's numbers: balance0 = 10,000, liquidity = 100, totalSupply =
1,000 gives amount0 = 1,000 = reserve0, for a donation of 9,000 above the 1,000 reserve.

Step 3 — `burnSingle` with tokenOut = token1. The burn itself is honest: it computes amount0 and amount1
from the (inflated) balances and subtracts them from the reserves. The swap half then prices token0 →
token1 with the input reserve set to `_reserve0 - amount0`, which is now **zero**:

    amount1 += _getAmountOut(amount0, 0, _reserve1 - amount1);   // 0 input reserve

`_getAmountOut` does not divide by the input reserve alone — it divides by
`reserveAmountIn * MAX_FEE + amountInWithFee` — but with reserveAmountIn = 0 the output collapses to the
entire output reserve: the attacker receives `_reserve1 - amount1`, i.e. essentially all of token1.
Post-state: reserve1 = 0, totalSupply > 0. The invariant "LP supply exists ⇒ both reserves are non-zero"
is broken.

Step 4 — swap one wei of token1 for the whole of token0. `swap()` refuses only when `_reserve0 == 0`.
Here reserve0 is intact and reserve1 is zero, so `_getAmountOut(amountIn, reserve1, reserve0)` with
reserve1 = 0 prices a 1-wei input at the entire reserve0 (the same collapse as above).

Step 5 — repay the flash loan. The pool is empty; the LP tokens the attacker still holds are claims on
nothing. Note that both halves are *individually* correct code: `swap` maintains the constant-product
invariant, `burn` pays pro-rata, and the invariant that fails belongs to the composition of the two.

The rule that produced it, verbatim from the published spec:

    invariant integrityOfTotalSupply()
        (totalSupply() == 0 <=> currentContract.reserve0 == 0) &&
        (totalSupply() == 0 <=> currentContract.reserve1 == 0)
        {
            preserved with (env e){
                requireInvariant balanceGreaterThanReserve();
                setup(e);
            }
        }

and the author's own comment above it: "This invariant catches the original bug in Trident where the
amount to receive is computed as a function of the balances and not the reserves."

================================================================================
2. Aave V3 — repaying somebody else's debt with your own collateral, for free
================================================================================

This is Aave issue #265, the scenario as filed. Two accounts, both controlled by the attacker.

    pool.connect(Bob).supply(asset = DAI);        // Bob: DAI collateral
    pool.connect(Bob).borrow(asset = USDC);       // Bob: USDC debt, USDC in hand
    pool.connect(Alice).supply(asset = ETH);      // Alice: ETH collateral
    pool.connect(Alice).borrow(asset = DAI);      // Alice: DAI debt, DAI in hand
    pool.connect(Bob).repayWithATokens(onBehalfOf = Alice, asset = DAI);
    // Bob:   no collateral, USDC debt
    // Alice: ETH collateral, no debt, DAI in hand
    pool.connect(Alice).withdraw(asset = ETH);
    // Bob:   USDC debt, USDC in hand
    // Alice: DAI + ETH in hand

Step 1 — Bob supplies DAI and borrows the maximum against it. Step 2 — Alice supplies ETH, borrows DAI.
Step 3 — Bob calls `repayWithATokens` naming **Alice** as `onBehalfOf`. Bob's aDAI is burned; Alice's DAI
debt is cleared. No health-factor check runs on Bob, because a repay is normally a good thing:

    function validateRepay(...) internal view {
        require(amountSent > 0, Errors.INVALID_AMOUNT);
        require(amountSent != type(uint256).max || msg.sender == onBehalfOf,
                Errors.NO_EXPLICIT_AMOUNT_TO_REPAY_ON_BEHALF);
        (bool isActive, , , , bool isPaused) = reserveCache.reserveConfiguration.getFlags();
        require(isActive, Errors.RESERVE_INACTIVE);
        require(!isPaused, Errors.RESERVE_PAUSED);
        ... // debt-index freshness only; nothing about msg.sender's health
    }

and the burn itself is unconditional:

    if (params.useATokens) {
        IAToken(reserveCache.aTokenAddress).burn(
            msg.sender, reserveCache.aTokenAddress, paybackAmount, reserveCache.nextLiquidityIndex);
    }

Step 4 — Alice withdraws her ETH. Bob is left with zero collateral and an outstanding USDC debt he has no
intention of repaying — the protocol's depositors eat it. The profit is the ETH Bob freed, minus the DAI
he supplied (which was, by construction, worth less than the freed collateral once the position is
underwater). Repeat with as many accounts as the borrow caps allow.

The property, from the Aave V3 report: **"Any operation should preserve the user's HF > 1."** Parametric
over all methods, which is why a repay path — not a borrow path — was the one flagged.

================================================================================
3. Aave V3 — escaping isolation mode's debt ceiling
================================================================================

Isolation mode says: collateral of an isolated asset may back only stablecoin borrows, and only up to
`debtCeiling`. The risk parameters assume the user's collateral set is {isolated asset} ∪ {stablecoins}.

The bug: three code paths let an account end up holding **both** an isolated and a non-isolated asset as
collateral — `AToken.transfer()` (collateral moves between accounts without re-evaluating the receiving
account's flags), the liquidation path (seized aTokens land in a new account), and `mintUnbacked()` (the
bridge/portal path that mints debt without an underlying inflow). Once the account holds both, the
isolation branch that is supposed to cap the position is evaluated on a collateral set it was not written
for, and the debt ceiling stops binding:

1. Enter isolation mode with the isolated asset; borrow the stablecoin up to the ceiling.
2. Acquire a non-isolated asset as collateral — receive it into the account via `AToken.transfer`, or as
   liquidation proceeds.
3. The account now has "normal" collateral too; borrow the rest of the market against it while the
   isolated leg's ceiling accounting is computed over a set that no longer means what it meant.

Nothing here is a missing `require` in an obvious place: the fix adds an isolation check to each of the
three entry points separately. The rule that found it is a one-liner of state:

    // "A user can't hold both an isolated and a non-isolated asset as collateral"
    //  !isUsingAsCollateralOne() => !isIsolated()   (report property 5, verified)

The report's Recommendation is the same mechanism turned into griefing: because `supply()` and
`AToken.transfer()` can move a user into isolation mode, an attacker can force a victim there and
temporarily stop them borrowing anything else.

================================================================================
4. Compound V3 (Comet) — liquidate a perfectly healthy account
================================================================================

Root cause one line long: `isInAsset` masks with `uint8(1) << assetOffset`, and `uint8(1) << 8 == 0`, so
every collateral asset at offset 8…14 is invisible to the protocol's own accounting.

Attacker playbook against a victim whose only (or main) collateral sits at an offset ≥ 8:

Step 1 — watch for any borrower with debt in the base asset and collateral supplied in a high-offset
market (any market with 9+ listed collaterals has assets at offsets 8+).

Step 2 — call `isLiquidatable(victim)`. It loops `i = 0 … numAssets`, skips every asset where
`isInAsset` is false, and sums only the visible collateral:

    for (uint8 i = 0; i < numAssets; ) {
        if (isInAsset(assetsIn, i)) { ... liquidity += signed256(mulFactor(newAmount, asset.liquidateCollateralFactor)); }
        unchecked { i++; }
    }
    return liquidity < 0;

The invisible collateral contributes zero, so a fully collateralised position reads as insolvent.

Step 3 — call `absorb(victim)`. Permissionless. It requires only `isLiquidatable(victim)`.
`absorbInternal` seizes **all** collateral — including the high-offset assets it cannot see — moves them to
protocol reserves, sets the victim's debt to zero or to the absorbed remainder, and (`assetsIn = 0`) wipes
the flags while, per the report, some paths zero the balances without clearing the corresponding flags.

Step 4 — call `buyCollateral(asset, ...)` and buy the seized collateral back out of reserves at the
storefront discount (`storeFrontPriceFactor`), i.e. below oracle. Profit = the discount on collateral the
victim never should have lost.

Second, quieter variant: the same mask makes a correctly-collateralised user *fail* `isBorrowCollateralized`
when their visible collateral is insufficient — a denial of service that needs no attacker at all, only a
market with more than eight collaterals.

How the Prover reached it — the modular structure is the story, so it is worth quoting:

    rule check_update_UserCollateral(address account, address asset,
                                     uint128 initialUserBalance, uint128 finalUserBalance) {
        updateAssetsIn(account, asset, initialUserBalance, finalUserBalance);
        bool flagUserAsset = isInAsset(getAssetinOfUser(account), getAssetOffsetByAsset(asset));
        assert (initialUserBalance == 0 && finalUserBalance > 0) => flagUserAsset,
               "Balance changed from 0 to non zero, yet the getter retrieved false";
        assert (initialUserBalance > 0 && finalUserBalance == 0) => !flagUserAsset,
               "Balance changed from non zero to 0, yet the getter retrieved true";
    }

Counterexample: balance 0 → 1, flag false, `assetOffset = 8`. The system-level invariant this rule exists
to justify is:

    invariant integrityOfAssetsInFlags(address user, uint8 asset)
        userCollateral[user][asset].balance > 0 <=> isInAssetsIn(userBasic[user].assetsIn, getAssetOffset(asset))

================================================================================
5. Notional V2 — borrow against collateral that is counted twice
================================================================================

The whitehat's five steps (from Notional's own payout report and Immunefi's review):

Step 1 — `enableBitmapCurrency(ETH)`. The account now has ETH as its bitmap currency.
Step 2 — `depositUnderlyingToken(DAI, x)`. DAI becomes an *active* currency; `setActiveCurrency` enables it
with `ACTIVE_IN_BALANCES` **only if it is not already the bitmap currency** — it is not, the bitmap is ETH.
Step 3 — `enableBitmapCurrency(DAI)` **again**, switching the bitmap to the deposited currency. Because the
function only calls `setActiveCurrency` while no bitmap currency is set, the DAI entry in
`activeCurrencies` is never cleared. DAI is now both.
Step 4 — free-collateral computation walks `activeCurrencies` *and* the bitmap, so the DAI balance is
counted twice; the account's collateral is believed to be ~2× what it holds.
Step 5 — borrow against the inflated collateral and withdraw / swap the borrowed funds. The PoC drained
all 26.2M DAI from the DAI market on a local fork.

Fix, from Notional's own note: "remove the functionality of changing a bitmap currency on an account once
it is set … there is no valid use case."

The invariant that should have caught it — wrong version first, because the mistake is the lesson:

    // WRONG: vacuous. The premise already implies the conclusion, for every state and every method.
    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(address account, uint144 i)
        0 <= i && i < 9 && getBitmapCurrency(account) != 0 &&
            (
                (hasCurrencyMask(account, i) && getActiveUnmasked(account, i) == 0) ||
                    getActiveMasked(account, i) == 0
            ) => getActiveUnmasked(account, i) != getBitmapCurrency(account)

    // RIGHT: the sentence the developers meant. Violated by enableBitmapForAccount.
    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(address account, uint144 i)
        0 <= i && i < 9
             && getActiveUnmasked(account, i) != 0
             && hasCurrencyMask(account, i)
                  => getActiveUnmasked(account, i) != getBitmapCurrency(account)

Counterexample on `enableBitmapForAccount`, as printed in the post-mortem: pre-state bitmap currency 0,
slot 8 of `activeCurrencies` holding `0x3ffe` with the active flag set; post-state bitmap currency
`0x3ffe`, the active entry unchanged. One state, both roles, no ambiguity.

================================================================================
6. MakerDAO — the attack path that does not exist, and the accounting path that does
================================================================================

There is no way for an attacker to trigger this and no way to steal with it; be exact about that, because
it is the most over-dramatised bug in the folder.

Reachable state, exactly as the report describes it:

Step 1 — an ilk has `Art > 0` while `rate == 0`. The report's construction: `fold(ilk, u, -rate)` can drive
`rate` to zero (with `Art` untouched, the debt it removes is `Art · Δrate`, so the books still balance at
that instant).
Step 2 — governance (or a spell, or a mis-ordered executive) calls `Vat.init(ilk)` for that ilk. The only
guard is `require(ilks[ilk].rate == 0)`; it passes.
Step 3 — `init` sets `rate = 10**27`. The right-hand side of the FEoD becomes `Σ Art·rate > 0`; the left
hand side, `Vat.debt`, does not move. The books no longer balance.

What that breaks, per Kurt Barry: `Vat.debt` and the sum over ilks can diverge, so the global debt ceiling
(`Vat.Line`) and the `End` shutdown's accounting operate on a number that understates real debt. A vault
holder in that ilk holds debt that exists but is not counted. Nothing is mintable, nothing is withdrawable
"for free"; the risk is that a governance-level risk control is reading a wrong total at the moment it
matters.

The specification that found it (condensed from `Vat.spec` in `kmbarry1/fund-eq-of-dai-certora`):

    invariant fundamental_equation_of_dai()
        debt() == vice() + sumOfVaultDebtGhost()
        filtered { f -> !f.isFallback }

`sumOfVaultDebtGhost()` is a ghost maintained by hooks on `Art` and `rate` writes. Expanding "assume
invariant in pre-state" shows `debt = vice = ghost = 0`; the post-state of `init` shows the ghost non-zero.
The authors also prove completeness of the diagnosis: `init` requires `rate == 0`, debt can only be created
while `rate ≠ 0`, and the only function that lowers a `rate` is `fold` — so `fold` then `init` is the only
path.

================================================================================
7. Uniswap v4 — a swap that crosses a tick and leaves the price behind
================================================================================

Step 1 — swap into a pool with enough size to deplete the liquidity of the current tick and cross into the
next initialised ticks.
Step 2 — in that crossing, `pool.tick` is advanced to the new tick while `pool.sqrtPrice` is not brought to
the boundary value that tick implies (the update of the two state variables is not atomic for this case).
Step 3 — the pool now reports a `tick` and a `sqrtPrice` that disagree — the invariant

    tickAtSqrtRatio(pool.sqrtPrice) == pool.tick

is false in a reachable state.

Consequences, exactly as the audit write-up rates them — this is a **Medium**, not a drain: positions and
donations can be attributed to the wrong tick (funds misallocated by one tick's worth), and any external
integrator reading `slot0` gets a price and a tick that contradict each other, which is how a "small"
accounting bug becomes a large oracle-shaped one downstream. The Uniswap team acknowledged the invariant as
correct and the violation as a real oversight.

The rule is the invariant, verbatim. Its value is that it costs one line to state and catches a class
("two representations of the price must agree") that unit tests of `swap()` do not.

================================================================================
8. Aave V3 on zkSync Era — the drain that a compiler, not a contract, would have enabled
================================================================================

Never exploited, never live: caught 2024-08-21 in the activation rehearsal, pool paused, compilers fixed
in zksolc 1.5.3 / zkvyper 1.5.4. The shape it would have had:

Step 1 — the attacker repays the **full** debt of one reserve (here wstETH). The intended state transition
clears exactly the borrow flag for that reserve: `…101111`.
Step 2 — the miscompiled clear (LLVM's `rotl` with a zero-extended 64-bit `~1`) also clears **every lower
bit**: `…100000`. The account now appears to have no borrows and only wstETH collateral.
Step 3 — with the protocol believing there is no debt, the attacker withdraws collateral that is still owed
or borrows against headroom that does not exist. Repeat, or do it at size, and the pool's solvency is gone.

Why this belongs in a formal-verification folder: nothing in the Solidity is wrong. The same source
compiled on any other chain is correct. The only defence is verifying the artifact that will run — the
bytecode — or, failing that, replaying the exact transaction during activation, which is how it was caught.
Certora's contribution was isolating the fault: disassemble, find a `rol` with a 64-bit constant in code
that has no rotation, then re-implement the same logic in a convoluted-but-equivalent form (`bit - 1`
masking) and observe the `rol` disappear and the behaviour become correct.

================================================================================
9. What has no attacker path at all
================================================================================

Stated for completeness, because a folder about "bugs found" should also say which ones were never
exploitable:

- Trident's Mediums (BentoBox share/amount confusion; reserves non-zero at zero supply → mint bricked,
  `_update` division by zero) are denial-of-service and accounting-correctness issues on a protocol that
  had not launched.
- Aave V3's two Mediums (wrong EMode liquidation bonus, wrong interest-rate update when repaying with
  aTokens) are value leaks of the "someone gets slightly more than they should" kind, not drains.
- MakerDAO: governance-gated, no theft (§6).
- Uniswap v4: Medium, misallocation and misreporting (§7).
- The compiler items: Solidity 0.8.13-0.8.14's dropped `mstore` needs a specific two-block assembly shape
  and legacy codegen; the Vyper/Venom bug was already fixed and was not in the deployed build.
