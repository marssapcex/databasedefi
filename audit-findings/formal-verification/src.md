Formal verification — the code the rules were pointed at, verbatim

Provenance, per section. Nothing in this file is paraphrased; where a source prints an excerpt with an
omission, the omission is kept as the source printed it (`...`) and the file/commit is named.

  §1  makerdao/dss  src/vat.sol                    — `init`, `fold`                      (FEoD case)
  §2  Compound V3 Comet `Comet.sol`                — `isInAsset` before and after        (mask case)
  §3  aave/aave-v3-core @ a87d546 `BorrowLogic.sol`, `ValidationLogic.sol` — `executeRepay`, `validateRepay`
  §4  sushiswap/trident `contracts/pool/constant-product/ConstantProductPool.sol` — `burnSingle`,
      `_getAmountOut` (post-fix), plus the pre-fix line as the Certora blog prints it
  §5  the specifications themselves: Trident, Comet, Notional, MakerDAO, Uniswap v4
  §6  the compiler cases: Solidity's example, LLVM's fold, Vyper/Venom's decompiled block

================================================================================
§1  MakerDAO Vat — a zero rate that does not mean zero debt
================================================================================

`require(ilks[ilk].rate == 0)` is the only precondition `init` has. Nothing checks `Art`.

    function init(bytes32 ilk) external auth {
        require(ilks[ilk].rate == 0, "Vat/ilk-already-init");
        ilks[ilk].rate = 10 ** 27;
    }

`fold` applies a **signed** rate delta and books `Art · Δrate` into `debt` — which balances at that
instant, and can still leave `rate == 0` with `Art > 0`:

    function fold(bytes32 i, address u, int rate) external auth {
        require(live == 1, "Vat/not-live");
        Ilk storage ilk = ilks[i];
        ilk.rate = _add(ilk.rate, rate);
        int rad  = _mul(ilk.Art, rate);
        dai[u]   = _add(dai[u], rad);
        debt     = _add(debt,   rad);
    }

The state after `fold(ilk, u, -rate)` on an ilk whose rate was non-zero, followed by `init(ilk)`:
`rate = 1e27`, `Art` unchanged, `debt` unchanged. FEoD false. This is Kurt Barry's construction; the filed
test case is `makerdao/xdomain-dss` issue #2, and the spec is `kmbarry1/fund-eq-of-dai-certora/Vat.spec`.

================================================================================
§2  Compound V3 (Comet) — `uint8(1) << 8 == 0`
================================================================================

The structure that makes the mask matter (`Comet.sol`, unchanged):

    struct UserBasic {
        int104  principal;
        uint64  baseTrackingIndex;
        uint64  baseTrackingAccrued;
        uint16  assetsIn;      // two bits per asset, up to 15 assets
        uint8   _reserved;
    }

Before the fix — verbatim from the Certora write-up, "the following function is incorrect", later fixed in
commit `4cbb7e6a`:

    function isInAsset(uint16 assetsIn, uint8 assetOffset) virtual internal view returns (bool) {
        return (assetsIn & (uint8(1) << assetOffset) != 0);
    }

"This function returns false for any assetOffset greater than or equal to 8." The report's own worked
example: *"for an asset with offset = 10, `uint8(1) << 10` = 0"*.

After the fix, the width matches the vector:

    function isInAsset(uint16 assetsIn, uint8 assetOffset) internal pure returns (bool) {
        return (assetsIn & (uint16(1) << assetOffset) != 0);
    }

Every consumer of that boolean is a money path; the loop in `isLiquidatable` is representative:

    for (uint8 i = 0; i < numAssets; ) {
        if (isInAsset(assetsIn, i)) {
            ...
            liquidity += signed256(mulFactor(newAmount, asset.liquidateCollateralFactor));
        }
        unchecked { i++; }
    }
    return liquidity < 0;

================================================================================
§3  Aave V3 — where the health-factor check is not
================================================================================

`BorrowLogic.executeRepay`, commit `a87d546` (the commit the Certora report pins), excerpt with the
report's own omissions:

    function executeRepay(
        mapping(address => DataTypes.ReserveData) storage reserves,
        mapping(uint256 => address) storage reservesList,
        DataTypes.ReserveData storage reserve,
        DataTypes.UserConfigurationMap storage userConfig,
        DataTypes.ExecuteRepayParams memory params
    ) external returns (uint256) {
        DataTypes.ReserveCache memory reserveCache = reserve.cache();
        reserve.updateState(reserveCache);

        (uint256 stableDebt, uint256 variableDebt) = Helpers.getUserCurrentDebt(
            params.onBehalfOf, reserve);

        ValidationLogic.validateRepay(
            reserveCache, params.amount, params.interestRateMode, params.onBehalfOf,
            stableDebt, variableDebt);
        ...
        // Allows a user to repay with aTokens without leaving dust from interest.
        if (params.useATokens && params.amount == type(uint256).max) {
            params.amount = IAToken(reserveCache.aTokenAddress).balanceOf(msg.sender);
        }
        ...
        IsolationModeLogic.updateIsolatedDebtIfIsolated(...);
        ...
        if (params.useATokens) {
            IAToken(reserveCache.aTokenAddress).burn(
                msg.sender,
                reserveCache.aTokenAddress,
                paybackAmount,
                reserveCache.nextLiquidityIndex
            );
        } else {
            IERC20(params.asset).safeTransferFrom(msg.sender, reserveCache.aTokenAddress, paybackAmount);
            IAToken(reserveCache.aTokenAddress).handleRepayment(msg.sender, paybackAmount);
        }
        emit Repay(params.asset, params.onBehalfOf, msg.sender, paybackAmount, params.useATokens);
        return paybackAmount;
    }

`ValidationLogic.validateRepay`, same commit, complete body up to the debt-freshness tail — this is the
whole of the validation the critical path got:

    function validateRepay(
        DataTypes.ReserveCache memory reserveCache,
        uint256 amountSent,
        DataTypes.InterestRateMode interestRateMode,
        address onBehalfOf,
        uint256 stableDebt,
        uint256 variableDebt
    ) internal view {
        require(amountSent > 0, Errors.INVALID_AMOUNT);
        require(
            amountSent != type(uint256).max || msg.sender == onBehalfOf,
            Errors.NO_EXPLICIT_AMOUNT_TO_REPAY_ON_BEHALF
        );
        (bool isActive, , , , bool isPaused) = reserveCache.reserveConfiguration.getFlags();
        require(isActive, Errors.RESERVE_INACTIVE);
        require(!isPaused, Errors.RESERVE_PAUSED);
        ...
    }

Read what is absent: no health-factor read for `msg.sender`, no check that burning `msg.sender`'s aTokens
leaves them solvent. The `onBehalfOf` restriction exists only inside the `type(uint256).max` branch, so an
explicit amount skips it — which is precisely the hole closed by issue #265
(`fix/256-repayWithATokens-lack-validation`).

================================================================================
§4  SushiSwap Trident — burned from balances, settled against reserves
================================================================================

Post-fix `burnSingle`, `sushiswap/trident`, `contracts/pool/constant-product/ConstantProductPool.sol`,
verbatim:

    function burnSingle(bytes calldata data) public override nonReentrant returns (uint256 amountOut) {
        (address tokenOut, address recipient, bool unwrapBento) = abi.decode(data, (address, address, bool));
        (uint112 _reserve0, uint112 _reserve1, uint32 _blockTimestampLast) = _getReserves();
        uint256 liquidity = balanceOf[address(this)];

        (uint256 _totalSupply, ) = _mintFee(_reserve0, _reserve1);

        uint256 amount0 = (liquidity * _reserve0) / _totalSupply;
        uint256 amount1 = (liquidity * _reserve1) / _totalSupply;

        kLast = TridentMath.sqrt((_reserve0 - amount0) * (_reserve1 - amount1));

        _burn(address(this), liquidity);

        // Swap one token for another
        unchecked {
            if (tokenOut == token1) {
                amount1 += _getAmountOut(amount0, _reserve0 - amount0, _reserve1 - amount1);
                _transfer(token1, amount1, recipient, unwrapBento);
                amountOut = amount1;
                amount0 = 0;
            } else {
                if (tokenOut != token0) revert InvalidOutputToken();
                amount0 += _getAmountOut(amount1, _reserve1 - amount1, _reserve0 - amount0);
                _transfer(token0, amount0, recipient, unwrapBento);
                amountOut = amount0;
                amount1 = 0;
            }
        }

        (uint256 balance0, uint256 balance1) = _balance();
        _update(balance0, balance1, _reserve0, _reserve1, _blockTimestampLast);

        emit Burn(msg.sender, amount0, amount1, recipient);
    }

The pre-fix shape, as the Certora write-up prints it (their line numbers, their ellipsis). The amounts came
from the balances while the swap subtracted them from the reserves:

    amount0 = (liquidity * balance0) / _totalSupply;          // balance, not reserve
    ...
    _getAmountOut(amount0, 0, _reserve1 - amount1);           // reserve after subtraction

(the second argument is the input reserve; the fixed code passes `_reserve0 - amount0`. With a donation of
9,000 on a 1,000 reserve and `liquidity * balance0 / totalSupply == reserve0`, both arguments collapse and
the call returns the whole output reserve).

    function _getAmountOut(
        uint256 amountIn,
        uint256 reserveAmountIn,
        uint256 reserveAmountOut
    ) internal view returns (uint256 amountOut) {
        uint256 amountInWithFee = amountIn * MAX_FEE_MINUS_SWAP_FEE;
        amountOut = (amountInWithFee * reserveAmountOut) / (reserveAmountIn * MAX_FEE + amountInWithFee);
    }

================================================================================
§5  The specifications — the artefacts that found the bugs
================================================================================

5.1 Trident — `Certora/Examples/DEFI/ConstantProductPool/certora/spec/ConstantProductPool.spec`,
verbatim including the author's comment:

    /*
    Property: Integrity of totalSupply with respect to the amount of reserves.

    This is a high level property of the system - the ability to pay back liquidity providers.
    If there are any LP tokens (the totalSupply is greater than 0), then neither reserves0 nor reserves1
    should ever be zero (otherwise the pool could not produce the underlying tokens).

    This invariant catches the original bug in Trident where the amount to receive is computed as a
    function of the balances and not the reserves.

    Formula:
        (totalSupply() == 0 <=> getReserve0() == 0) &&
        (totalSupply() == 0 <=> getReserve1() == 0)
    */

    invariant integrityOfTotalSupply()

        (totalSupply() == 0 <=> currentContract.reserve0 == 0) &&
        (totalSupply() == 0 <=> currentContract.reserve1 == 0)
        {
            preserved with (env e){
                requireInvariant balanceGreaterThanReserve();
                setup(e);
            }
        }

and the balance/reserve order that the same file proves next to it:

    invariant balanceGreaterThanReserve()
        (currentContract.reserve0 <= _token0.balanceOf(currentContract))&&
        (currentContract.reserve1 <= _token1.balanceOf(currentContract))

5.2 Compound V3 — the modular pair (rule, then invariant), from the report and
`Certora/comet/certora/specs/comet.spec`. The **rule checks the helper**, which is where the counterexample
appeared (`assetOffset = 8`, balance 0 → balance 1, flag false):

    rule check_update_UserCollateral(address account, address asset,
                                     uint128 initialUserBalance, uint128 finalUserBalance){
        updateAssetsIn(account, asset, initialUserBalance, finalUserBalance);
        bool flagUserAsset = isInAsset(getAssetinOfUser(account), getAssetOffsetByAsset(asset));
        assert (initialUserBalance == 0 && finalUserBalance > 0) => flagUserAsset,
               "Balance changed from 0 to non zero, yet the getter retrieved false";
        assert (initialUserBalance > 0 && finalUserBalance == 0) => !flagUserAsset,
               "Balance changed from non zero to 0, yet the getter retrieved true";
    }

    invariant integrityOfAssetsInFlags(address user, uint8 asset)
        userCollateral[user][asset].balance > 0 <=> isInAssetsIn(userBasic[user].assetsIn,
                                                                 getAssetOffset(asset))

5.3 Notional V2 — both versions, from the post-mortem. The wrong one first, because a vacuous premise is
indistinguishable from a safe system in the tool's output:

    // WRONG INVARIANT
    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(
        address account,
        uint144 i
    )
        0 <= i && i < 9 && getBitmapCurrency(account) != 0 &&
            (
                // When a bitmap is enabled it can only have currency masks
                // in the active currencies bytes
                (hasCurrencyMask(account, i) && getActiveUnmasked(account, i) == 0) ||
                    getActiveMasked(account, i) == 0
            ) => getActiveUnmasked(account, i) != getBitmapCurrency(account)

    invariant bitmapCurrencyIsNotDuplicatedInActiveCurrencies(
        address account,
        uint144 i
    )
      0 <= i && i < 9
             && getActiveUnmasked(account, i) != 0
             && hasCurrencyMask(account, i)
                  => getActiveUnmasked(account, i) != getBitmapCurrency(account)

The state the second one reaches on `enableBitmapForAccount`, as the post-mortem prints it: pre-state
`bitmapCurrency = 0`, slot 8 of `activeCurrencies` holding `0x3ffe`, "since the last 2 bytes in
activeCurrencies are 0xfffe, the 'active' flag is set"; post-state `0x3ffe` is the bitmap currency and the
active entry is untouched.

5.4 MakerDAO — `Vat.spec`, condensed, from `hackmd.io/@SaferMaker/DAICertoraSurprise`:

    invariant fundamental_equation_of_dai()
        debt() == vice() + sumOfVaultDebtGhost()
        filtered { f -> !f.isFallback }

with `sumOfVaultDebtGhost()` maintained in hooks on `Art` and `rate`. The authors' completeness argument,
verbatim in structure: "(1) `init` requires `rate` to be zero, (2) debt can only be generated if `rate` is
non-zero, and (3) the only Vat function that can decrease a `rate` is `fold`."

5.5 Uniswap v4 — the invariant, one line, from Certora's report write-up:

    tickAtSqrtRatio(pool.sqrtPrice) == pool.tick

The solvency invariant it is entangled with (Certora's v4 solvency piece) is the inductive triple:
`enough_funds` of the PoolManager, `pool.liquidity == Σ liquidity of active positions`, and
`ticks[tick].netLiquidity == Σ starting at tick − Σ ending at tick`.

================================================================================
§6  The compiler cases
================================================================================

6.1 Solidity, `InlineAssemblyMemorySideEffects` (0.8.13-0.8.14, fixed 0.8.15). The example from
`docs.soliditylang.org` and Certora's disclosure — the `mstore` is deleted, the `log0` remains:

    contract Test {
        function test() external {
            assembly {
                mstore(0, 0x123456789abcdef)
            }
            assembly {
                log0(0, 64)
            }
        }
    }

Compiled `solc8.13 --asm --optimize`: "the mstore command is missing but the log command remains (and would
thus log the incorrect value)". Found by the Prover running on compiler output and not finding the `mstore`
it expected.

6.2 LLVM on zkSync Era, from the zkSync developer post — the fold and the extension bug in two sentences:

    All LLVM versions since 2015 fold `(xor (shl 1, x), -1)` to `(rotl ~1, x)` if run with optimizations
    enabled. Here, `~1` is generated as an unsigned 64 bits number (`2^64-1`). This number is zero-extended
    to 256 bits on EraVM target while it should have been sign-extended. Thus instead of producing
    `roti 2^256 - 1, x` the compiler produces `rotl 2^64 - 1, x`.

and the resulting clear-the-borrow-flag semantics in Aave's `UserConfigurationMap`: intended `…101111`,
observed `…100000` — "clearing the borrowing status for one reserve clears all status flags for reserves
with smaller indices".

6.3 Vyper Venom, from Certora's Concord write-up — the unoptimized body, then the optimized one where the
two locals became one register:

    R942 = tacM[0x1a0]                  // y_prev (memory)
    R943 = tacM[0x120]                  // y      (memory)
    B944 = R943 > R942
    if B944 goto ... else goto ...

    B879 = R874 > R874                  // after Venom: y and y_prev share a stack slot
    if B879 goto ... else goto ...
    ...
    R893 = R874 - R874                  // diff = y - y_prev, always 0

Because `diff` is 0 the convergence loop's break condition is always true and it returns after one
iteration. Fixed in Vyper 0.4.2 before the analysis; the deployed contract that triggered it did not use
the optimization setting.
