# Panoptic V2 Premium-Accumulator Exploit — Negative Delta Wrapped Into Collateral

> **Vulnerability classes:** fee-checkpoint/collection mismatch · rounding · unchecked arithmetic · signed/unsigned reinterpretation · premium-accounting error · solvency-check bypass
>
> **One-line summary:** the pending premium view calculates a theoretical fee-base delta of 16 wei, but the subsequent Uniswap collection receives only 1 wei from the shared position; a same-size `dispatch` saves the theoretical pending-inclusive accumulator, the later actual-collection update produces a lower accumulator, and `PanopticPool._getPremia` subtracts the two as unchecked `uint256`. The wrapped result is reinterpreted through `int128`/`LeftRight` and ultimately credited as an enormous unsigned `shortPremium`, allowing collateral withdrawals that the RiskEngine should have rejected.
>
> **Transaction:** [`0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d`](https://etherscan.io/tx/0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d), Ethereum mainnet block `26660515`, transaction index `38`, timestamp `1797636395` (`2026-12-18 23:26:35 UTC`).
>
> **Reproduction scope:** local Foundry tests only; no transaction is broadcast. The exact-prestate tests require an Ethereum archive RPC. See [Evidence status](#evidence-status) before treating any result as independently reproduced.

---

## Key info

| Item | Value |
|---|---|
| Observed Panoptic-pool net balance decrease | **161461859187 USDC raw units** = **161,461.859187 USDC**, and **33044247991199189143 WETH wei** = **33.044247991199189143 WETH** |
| Observed beneficiary proceeds | **209250294964 USDC raw units** = **209,250.294964 USDC**; beneficiary WETH delta `0` |
| Important limitation | The figures above are complete observed token-ledger deltas, **not** a validated total protocol loss in USD or the attacker's net profit. Open positions, liabilities, valuation, and gas prevent that stronger conclusion from this evidence alone. |
| Vulnerable Panoptic pool proxy | `0x00000000000011a63e9aDe4C4983F3Da97D2ca9D` |
| Pool implementation shown in the supplied trace | `0x000000000000fb2D57fc55f94a69cFfD01d13268` |
| Collateral trackers | USDC/token0: `0xc8aA087fD264E23c007a121d0d56ecBd1D284E05`; WETH/token1: `0x2970437595F3DC16983c2c5818aF6A9B59565B2d` |
| SFPM proxy | `0x0000000000000190c42e22C0f3b72bb8f988b0e6` |
| RiskEngine proxy | `0x000000000000ffE5eFdB5AE76b9200263C58b4c0` |
| Attacker EOA / beneficiary | `0xaDAA9dE625C73eC8565290497A532ce9af2Fa798` |
| Attacker helper | `0x5714e9f17EA7660450F03F241574ef6D05940163` |
| Manipulated/used Uniswap V3 pool | USDC/WETH, fee `500`: `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` |
| Flash-loan source | Balancer vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` |
| Panoptic source snapshot | `panoptic-v2-core`; six contracts/libraries matched to commit `b57275db136bb041f22ef70b761f1ae5a188a304`, not the entire 41-file tree or deployed implementations independently bytecode-verified |
| Helper source status | Candidate reconstruction from supplied fragments and trace calldata; **not verified original source and not claimed to be bytecode-equivalent** |
| Supplied log | `output.txt`, 840320 bytes, 3819 lines, SHA-256 `97835356032e930dbdd1e3aa518dccb3e64c5b9979becd506187ab916f3a02e6` |
| Assistant-run offline result | **7 passed, 0 failed, 4 skipped** out of 11 tests; the four RPC-dependent tests skipped |
| Supplied-log result | **5 passed, 0 failed, 0 skipped** for `test/PanopticExploit_exp.sol`; this is a user-supplied result, not an assistant-run archive replay |

### Token units

All integer ledger figures below are exact raw token units. USDC uses 6 decimals; WETH uses 18 decimals, so one WETH raw unit is one wei. USDC and WETH amounts are never added together as though they had the same unit or value.

---

## TL;DR

The exploit is not a Uniswap spot-price oracle attack and does not mint free ERC-20 tokens directly. It corrupts Panoptic's **premium accounting**, then consumes that corrupted accounting as collateral.

1. The helper opens short positions T0 and T1 in the same liquidity chunk. T0's initial premium snapshot is zero. After T1, the pool-key WETH accumulator is `A1 = 3325100513929839`.
2. Thirty direct-SFPM mints use the same Uniswap position owner and tick range but a different SFPM account key. Each tiny fee accrual rounds down to zero in Uniswap's `tokensOwed`, while the shared `feeGrowthInside` checkpoint advances. The trace shows `tokensOwed1` remaining at 1 throughout these mints.
3. A same-size `dispatch` on T0 takes the settle-premium path. The pending `getAccountPremium` view calculates a fee-base delta of **16 wei**, not an actual collection, and returns `Alive = A1 + 11486 = 3325100513941325`. `_settleOptions` saves that theoretical pending-inclusive value in `s_options[owner][T0][leg]`; the view call itself does not update SFPM storage.
4. At the T2 mint, SFPM requests `collect(..., 0, 16)`, but the shared Uniswap position has only **1 wei** of WETH owed and transfers only 1 wei. The state-changing `_updateStoredPremia` therefore adds only `floor(1 * 2^64 / L) = 717`, producing `Acur = A1 + 717 = 3325100513930556`. Thus `Alive - Acur = 10769` even though the traced tick is 203093 in both pending reads.
5. `_getPremia` computes `(current - last) * liquidity / 2**64` inside `unchecked` using `uint256`. For T0's WETH slot, `current < last`; the result wraps to `2^192 - 7`. Casting to `int128` keeps the low 128 bits and produces `-7`.
6. The short-leg path reinterprets the packed signed value as `LeftRightUnsigned`. The WETH slot becomes `2^128 - 7`, not a negative debt.
7. `_getAvailablePremium` turns that value into an available WETH credit of `1836749488765707537954809279` raw units. The packed `shortPremium` passed to the RiskEngine is exactly:

   ```text
   625013463478018632630326842955801021994237419105703591547422900224
   0x0000000005ef52d54d33c1950662a5bf00000000000000000000000000000000
   ```

8. `RiskEngine._getMargin` adds `shortPremia.leftSlot()` to the helper's WETH balance. The supplied trace shows the solvency calls returning `true`, after which the helper withdraws USDC first and WETH second, unwinds the flash loan, swaps remaining WETH to USDC, and transfers the USDC residue to the beneficiary.

The separate withdrawal-reserve issue referred to as **S-1215** is not used here as the root-cause explanation. The demonstrated root cause is the theoretical-fee versus actual-collection mismatch, followed by the unchecked negative-delta/signedness failure that defeats the solvency guard.

---

## Evidence status

This bundle deliberately distinguishes four kinds of evidence.

### 1. Source evidence

`src/panoptic-v2-core/contracts/` preserves 41 Panoptic V2 Solidity files copied from the supplied independent-review source. Six contracts/libraries were matched to the commit identified above; the report does not claim that every file, proxy implementation, or deployed bytecode was independently verified at that commit. The important functions are:

- `SemiFungiblePositionManagerV3.sol`: `getAccountPremium`, `_getFeesBase`, `_collectAndWritePositionData`, `_updateStoredPremia`, `_getPremiaDeltas`;
- `PanopticPool.sol`: `dispatch`, `_settleOptions`, `_updateSettlementPostMint`, `_updateSettlementPostBurn`, `_getPremia`, `_getAvailablePremium`, `_calculateAccumulatedPremia`;
- `libraries/FeesCalc.sol` and `libraries/Math.sol`: pending fee-growth calculation and floor/ceiling division;
- `RiskEngine.sol`: `isAccountSolvent`, `_getMargin`, `_isSolventAcrossTokens`;
- `CollateralTracker.sol`: `_maxWithdrawWithPositions`, both `withdraw` paths, `settleBurn`;
- `types/LeftRight.sol`: packed signed/unsigned slot conversions.

This is the source used for the reconstruction. Matching selectors, calldata, and arithmetic is strong evidence for the explained path, but this bundle does not claim a new canonical provenance audit for every deployed proxy and implementation.

### 2. Candidate attacker source

`src/attacker/PanopticHelper.sol` is a reconstruction. It is checked against traced token IDs, selectors, ABI tuples, amounts, and withdrawal order. Fixed `tickSpacing = 10` and pool fee `500`, callback tick `203093`, and RiskEngine tick `203086` are reconstruction inputs supported by the supplied trace; they are not a claim that recovered original source contained those exact literals.

The original helper bytecode is used by the historical-replay PoC. The candidate Solidity helper is used only by the separate reconstruction PoC. The two must not be conflated.

### 3. User-supplied log

`output.txt` is a byte-for-byte copy of the supplied `log3.txt`. Its command is:

```text
forge test --match-path "test/PanopticExploit_exp.sol" --fork-url "$ETH_RPC_URL" -vvvv
```

It reports five passing tests, including `test_ReplayHelperFromExactPrestate`, and ends with `ReplayObserved`. The assistant did **not** run that archive RPC replay and did not synthesize or edit the log.

The filename now matches the replay PoC in this bundle, but the log remains evidence of the supplied earlier run, not proof that this exact four-part bundle was executed end-to-end. The final offline PoC adds explicit fee-base/16-versus-1 collection assertions to the existing pure wrap test after that supplied run; the log is preserved verbatim and is not represented as output from the final edited test binary. This bundle also contains a second test file, and compiler settings can produce different gas measurements.

### 4. Assistant-executed checks

From this bundle directory, the offline check is:

```bash
env -u ETH_RPC_URL \
  FOUNDRY_CACHE_PATH=/tmp/panoptic-exploit-cache-final \
  FOUNDRY_OUT=/tmp/panoptic-exploit-out-final \
  /tmp/forge-install/node_modules/@foundry-rs/forge-linux-amd64/bin/forge \
  test --root . --contracts src/attacker \
  --use /tmp/forge-install/solc-0.8.24 --offline -vvv
```

`--contracts src/attacker` intentionally compiles the helper and the two PoCs without trying to build the preserved Panoptic source tree, whose external imports are not vendored in this four-part bundle. The absolute Solc/Forge paths above are the tools installed for this offline workspace check, not extra runtime dependencies vendored into the bundle; an equivalent local Foundry installation can be substituted. The v2 tree is source evidence; the PoCs are self-contained and do not import it.

Actual result in this workspace with Solc `0.8.24`:

```text
Ran 2 test suites: 7 tests passed, 0 failed, 4 skipped (11 total tests)
```

The passing pure wrap test now asserts the traced fee bases, theoretical collection `16`, actual collection `1`, accumulator increments `11486`/`717`, regression `10769`, and final `-7` signed slot. The other passing pure test asserts the complete available-premium chain and public RiskEngine calldata. These are arithmetic/encoding tests, not deployed-storage execution.

Skipped tests are the two fork-anchor checks, the deployed-helper exact-prestate replay, and the candidate-helper exact-prestate replay. They all require `ETH_RPC_URL`. No archive RPC was available to the assistant.

As a separate log-integrity check, the assistant parsed every three-topic `Transfer` tuple in the supplied log's `getRecordedLogs()` result. It found **140 Transfer events**: 42 USDC, 72 WETH, 13 USDC collateral-share events, and 13 WETH collateral-share events. Their `(emitter, from, to, amount)` multiset exactly matches the 140 Transfer events in the supplied target receipt evidence. This is log parsing and arithmetic verification, **not** an independent RPC replay.

---

## Relevant addresses

| Role | Address |
|---|---|
| USDC / token0 | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| WETH / token1 | `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Panoptic pool | `0x00000000000011a63e9aDe4C4983F3Da97D2ca9D` |
| USDC CollateralTracker | `0xc8aA087fD264E23c007a121d0d56ecBd1D284E05` |
| WETH CollateralTracker | `0x2970437595F3DC16983c2c5818aF6A9B59565B2d` |
| SFPM | `0x0000000000000190c42e22C0f3b72bb8f988b0e6` |
| RiskEngine | `0x000000000000ffE5eFdB5AE76b9200263C58b4c0` |
| Uniswap V3 USDC/WETH/500 pool | `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` |
| Uniswap SwapRouter | `0xE592427A0AEce92De3Edee1F18E0157C05861564` |
| Balancer vault | `0xBA12222222228d8Ba445958a75a0704d566BF2C8` |
| Helper | `0x5714e9f17EA7660450F03F241574ef6D05940163` |
| Owner / beneficiary | `0xaDAA9dE625C73eC8565290497A532ce9af2Fa798` |

`LeftRightUnsigned`/`LeftRightSigned` use the **right 128 bits for token0 (USDC)** and the **left 128 bits for token1 (WETH)** in the calls analyzed here.

---

## The vulnerable code

### 1. The pending view calculates 16 wei, but the actual collection receives 1 wei

`SFPM.getAccountPremium` computes a pending fee delta when `atTick < type(int24).max` and `netLiquidity != 0`, adds it to the stored accumulators with `addCapped`, and returns that result. Otherwise it returns the stored accumulator directly (`src/panoptic-v2-core/contracts/SemiFungiblePositionManagerV3.sol`, `getAccountPremium`):

```solidity
if (atTick < type(int24).max && netLiquidity != 0) {
    // calculate feesBase and amountToCollect ...
    (LeftRightUnsigned premiumOwed, LeftRightUnsigned premiumGross) =
        _getPremiaDeltas(accountLiquidities, amountToCollect, vegoid);

    (premiumOwed, premiumGross) = LeftRightLibrary.addCapped(
        s_accountPremiumOwed[positionKey],
        premiumOwed,
        s_accountPremiumGross[positionKey],
        premiumGross
    );
    acctPremia = isLong == 1 ? premiumOwed : premiumGross;
} else {
    acctPremia = isLong == 1
        ? s_accountPremiumOwed[positionKey]
        : s_accountPremiumGross[positionKey];
}
return (acctPremia.rightSlot(), acctPremia.leftSlot());
```

This function is `view`: its pending-inclusive return does **not** write the SFPM accumulators or fee base. The pool can nevertheless save that return in its own `s_options` snapshot. The state-changing collection path is different: `_collectAndWritePositionData` calls Uniswap `collect`, uses the **received** amounts to form `collectedChunk`, and only then calls `_updateStoredPremia`. A theoretical fee-base delta and an actually collectible balance are therefore not equivalent inputs.

#### Exact fee-base calculation at the T0 settlement

Let `L = L0 + L1 = 25694754374607473`, the pool key's net liquidity before T2; its removed liquidity is zero. The shared Uniswap position checkpoint and the pool's rounded stored fee base give:

| Quantity | Exact token1/WETH value |
|---|---:|
| Shared `feeGrowthInside1LastX128` after T1, `F1` | 3503402252645142463492611213333514502818 |
| Shared checkpoint at T0 settlement, `Fa` | 3503402252645142687234531629108555702040 |
| Stored fee base after T1, `ceil(F1 * L / 2^128)` | 264542242290440415 |
| Pending current fee base, `floor(Fa * L / 2^128)` | 264542242290440431 |
| Theoretical `amountToCollect1` | **16 wei** |

The token0 calculation rounds in the opposite direction: stored rounded-up base `406350902`, current rounded-down base `406350901`; `subRect` rectifies that negative difference to zero. Thus the pending input is `(0,16)`, not a token0 amount.

These values are not inferred from the final premium alone. The supplied trace contains the T1 collect request `(2778,1852633519171)` at `output.txt:468`, the shared position's post-collection `tokensOwed1 = 1` at lines 483-484, the later checkpoint at lines 2777-2780, and the T2 collect request `(0,16)` at line 2994. The T2 WETH transfer is only `1` at line 2996; the post-collection position has `tokensOwed1 = 0` at lines 3004-3005.

#### Why the 30 direct mints matter to the checkpoint

The direct ID `D` has `tokenType = 1`, while T0-T2 use `tokenType = 0`, so their SFPM `positionKey`s differ. They nevertheless call Uniswap `mint` with the same SFPM owner and ticks `[203070,203110]`; Uniswap's position key does not include Panoptic's `tokenType` or account key. Each direct mint adds `76441894264457` liquidity to that shared Uniswap position.

The trace shows the shared `feeGrowthInside1LastX128` advancing on every direct mint while `tokensOwed1` stays at 1. Applying Uniswap's mint accounting to consecutive traced checkpoints,

```text
accruedOwed = floor((newFeeGrowthInside - oldCheckpoint) * oldPositionLiquidity / 2^128)
```

gives zero for **all 30** direct-mint transitions. For example, the first transition has fee-growth delta `7464106523454601514960` and old position liquidity `25694754374607473`; the last has delta `7452027800117226697047` and old liquidity `27911569308276726`. In every transition the numerator is positive but strictly less than `2^128`, so the integer result is exactly zero. The checkpoint advances even though no whole wei is added to `tokensOwed` on each individual mint. This explains how the theoretical aggregate fee-base movement can reach 16 wei while the shared position still has only its earlier 1-wei residue available to collect. This establishes the observed mechanism; it does not prove that all 30 mints are individually necessary in a counterfactual.

#### The two accumulator updates diverge exactly

For this chunk, `removedLiquidity = 0`, so `netLiquidity = totalLiquidity = L` and the gross-premium delta reduces to `floor(collected1 * 2^64 / L)` (with the source's full-precision `mulDiv` and cap). The traced values satisfy all three equations exactly:

```text
A1    = 3325100513929839
Alive = A1 + floor(16 * 2^64 / L)
      = A1 + 11486
      = 3325100513941325

Acur  = A1 + floor(1 * 2^64 / L)
      = A1 + 717
      = 3325100513930556

Alive - Acur = 11486 - 717 = 10769
```

`Alive` is returned by the pending view during T0 settlement (`output.txt:2815-2816`, hexadecimal suffix `bd0294af9d74d`). `Acur` is returned after T2's actual collection (`output.txt:3016-3017`, suffix `bd0294af9ad3c`) and in subsequent pending reads at the same tick `203093`. The token0 accumulator remains `4985945` in all three states. The vulnerability is therefore not merely a difference between two tick arguments: it is the use of a theoretical pending collection as a durable snapshot when the later state-changing collection realizes a smaller amount.

### 2. Same-size dispatch settles and stores the theoretical pending snapshot

In `PanopticPool.dispatch`, an already-open position whose input size equals its stored size takes `_settleOptions`, rather than `_mintOptions` or `_burnOptions`:

```solidity
if (positionSize == positionSizes[i]) {
    finalTick = getCurrentTick();
    _settleOptions(msg.sender, tokenId, positionSize, riskParameters, finalTick);
}
```

`_settleOptions` calls `_updateSettlementPostBurn` with a packed flag containing `currentTick`. For an owner-initiated settle, `_updateSettlementPostBurn` computes available premium, updates `s_settledTokens` and `s_grossPremiumLast`, and advances `s_options[owner][tokenId][leg]` to `premiumAccumulatorsByLeg[leg]` when realized premium is nonzero:

```solidity
s_options[owner][tokenId][leg] = LeftRightUnsigned
    .wrap(0)
    .addToRightSlot(uint128(premiumAccumulatorsByLeg[leg][0]))
    .addToLeftSlot(uint128(premiumAccumulatorsByLeg[leg][1]));
```

Because this path uses the current tick, the saved value can include the theoretical pending premium calculated above. It is the `Alive` snapshot later subtracted from the lower post-collection `Acur` read. Saving a view result in pool storage does not make the corresponding Uniswap tokens collectible or update the SFPM checkpoint.

### 3. `_getPremia` performs unchecked unsigned subtraction and a narrowing cast

The critical arithmetic is in `PanopticPool._getPremia` (`src/panoptic-v2-core/contracts/PanopticPool.sol`):

```solidity
unchecked {
    LeftRightUnsigned premiumAccumulatorLast = s_options[owner][tokenId][leg];
    premiaByLeg[leg] = LeftRightSigned
        .wrap(0)
        .addToRightSlot(
            int128(
                int256(
                    ((premiumAccumulatorsByLeg[leg][0] -
                        premiumAccumulatorLast.rightSlot()) *
                        (liquidityChunk.liquidity())) / 2 ** 64
                )
            )
        )
        .addToLeftSlot(
            int128(
                int256(
                    ((premiumAccumulatorsByLeg[leg][1] -
                        premiumAccumulatorLast.leftSlot()) *
                        (liquidityChunk.liquidity())) / 2 ** 64
                )
            )
        );
}
```

There are three separate hazards:

1. `current - last` is unsigned and unchecked;
2. the multiplication is also unchecked and can wrap modulo `2^256` before division;
3. `int128(int256(x))` truncates to the low 128 bits without checking that the original value fits.

For a short leg, the code does not apply the long-leg negation. Later, `_calculateAccumulatedPremia` and `_updateSettlementPostBurn` use `uint256(LeftRightSigned.unwrap(premiaByLeg[leg]))` when constructing the unsigned premium input. A negative packed slot is consequently read as a large unsigned slot.

### 4. `_getAvailablePremium` propagates the corrupted unsigned value

For each token slot, `_getAvailablePremium` computes:

```solidity
accumulated = ((premiumAccumulator - grossPremiumLast) * totalLiquidity) / 2**64;
available = min(
    (premiumOwed * settledTokens) / (accumulated == 0 ? type(uint256).max : accumulated),
    premiumOwed
);
return uint128(available);
```

The formula caps the result at `premiumOwed`; it does not detect that `premiumOwed` itself came from a negative signed delta. In this incident the final available value fits in `uint128`, so the last cast is not the cause of the exploit. The earlier wrap/reinterpretation is the cause.

### 5. The RiskEngine treats the resulting short premium as available collateral

`RiskEngine._getMargin` obtains collateral-tracker balances and then executes (`src/panoptic-v2-core/contracts/RiskEngine.sol`):

```solidity
balance0 += shortPremia.rightSlot();
balance1 += shortPremia.leftSlot();
balance0 += creditAmounts.rightSlot();
balance1 += creditAmounts.leftSlot();
```

`_isSolventAcrossTokens` uses those inflated balances for the same-token and cross-token checks. The RiskEngine is consuming the pool's premium input as designed; the fatal value is produced upstream.

### 6. Withdrawal relies on the corrupted solvency result

The open-position withdrawal path in `CollateralTracker` checks `_maxWithdrawWithPositions`, burns shares, reduces `s_depositedAssets`, and then calls:

```solidity
panopticPool().validateCollateralWithdrawable(owner, positionIdList, usePremiaAsCollateral);
```

Only after that check does it transfer the underlying assets. Therefore the premium corruption is security-critical: it changes the answer of the guard that is supposed to make the withdrawal safe.

`_maxWithdrawWithPositions` itself only applies the deposited/credited/owner-balance cap. S-1215 and the ordering/reserve properties of this withdrawal path deserve separate analysis; this report does not use them to replace or obscure the demonstrated premium bug.

---

## Exact premium reconstruction

The fee-base/collection derivation in Section 1 is asserted by `test_ReplayAccumulatorMismatchWrapsToNegativePremium`. The following calculation is implemented in `test/PanopticExploit_exp.sol`, function `test_SourceShapedPremiumReconstructionMatchesPublicRiskEngineCalldata`. Both are source-shaped calculations over traced/public-calldata inputs, not deployed-storage dumps or counterfactual proofs.

Let:

```text
Q = 2^64 = 18446744073709551616
M = 2^256
accumulated(current, last, L) = (((current - last) mod M) * L mod M) / Q
```

The division is integer floor division after the unsigned wrap, matching the Solidity expression.

### Inputs

| Symbol | Meaning | token0 / USDC-side value | token1 / WETH-side value |
|---|---|---:|---:|
| `A1` | accumulator at T1 mint | 4985945 | 3325100513929839 |
| `Alive` | pending-inclusive accumulator stored by T0 same-size settlement | 4985945 | 3325100513941325 |
| `Acur` | later stored/current accumulator | 4985945 | 3325100513930556 |

| Liquidity symbol | Exact value |
|---|---:|
| `L0`, T0 position liquidity | 10277901749842989 |
| `L1`, T1 position liquidity | 15416852624764484 |
| `L2`, T2 position liquidity | 29977183459828 |
| `Tot1 = L0 + L1` | 25694754374607473 |
| `Tot2 = Tot1 + L2` | 25724731558067301 |

T0's initial post-mint accumulator is zero in the supplied trace. T0 and T1 use the chunk with ticks `203070` and `203110`; the callback tick is `203093`, and the public RiskEngine calldata uses `203086`. Both round to strike `203090` at spacing `10`.

### Step 1 — post-T1-mint `grossPremiumLast`

Because the preceding T0 snapshot is zero:

```text
B1_0 = floor(A1_0 * L1 / Tot1) = 2991567
B1_1 = floor(A1_1 * L1 / Tot1) = 1995060308357903
```

### Step 2 — T0 same-size settlement

T0's gross per-leg premium from its zero snapshot is:

```text
P_0 = accumulated(Alive_0, 0, L0) = 2777
P_1 = accumulated(Alive_1, 0, L0) = 1852633519177
```

The chunk denominator using post-T1 `grossPremiumLast` and `Tot1` is:

```text
D_0 = accumulated(Alive_0, B1_0, Tot1) = 2777
D_1 = accumulated(Alive_1, B1_1, Tot1) = 1852633519186
```

The collected/settled tokens available before this settlement are:

```text
C = (2778, 1852633519171)
```

These are also visible as actual Uniswap-to-Panoptic transfers in the receipt. Applying the per-slot available-premium formula gives:

```text
V_0 = min(floor(P_0 * C_0 / D_0), P_0) = 2777
V_1 = min(floor(P_1 * C_1 / D_1), P_1) = 1852633519162
```

The residual settled tokens are therefore:

```text
S = C - V = (1, 9)
```

The `PremiumSettled` assertion in the PoC checks the realized/capped pair `(2777, 1852633519162)`, which must not be confused with the gross collected pair `(2778, 1852633519171)`.

The source's gross-last adjustment uses the original leg premium `P`, not the capped available premium `V`. All `Math.max` numerators are positive here, so:

```text
B0_i = floor((B1_i * Tot1 - Alive_i * L0 + P_i * Q) / Tot1)

B0 = (2990849, 1995060308357616)
```

At the end of this settle, T0's `s_options` snapshot is `Alive`.

### Step 3 — T2 mint

T2 uses `Acur` and adds `L2`:

```text
B2_i = floor((Acur_i * L2 + B0_i * Tot1) / Tot2)

B2 = (2993173, 1996610212159776)
```

T2 adds one raw WETH unit to settled tokens and no USDC:

```text
S2 = (1, 10)
```

T2's own position snapshot equals `Acur`, so its subsequent premium delta is zero.

### Step 4 — the negative T0 WETH delta wraps

For T0's WETH slot:

```text
Acur_1 - Alive_1 = 3325100513930556 - 3325100513941325 = -10769
```

The Solidity unsigned expression does not produce `-10769 * L0 / Q`. It wraps modulo `M` before multiplication and division. The exact result is:

```text
w = accumulated(Acur_1, Alive_1, L0)
  = 6277101735386680763835789423207666416102355444464034512889
  = 2^192 - 7
```

The low 128 bits are:

```text
w mod 2^128 = 340282366920938463463374607431768211449 = 2^128 - 7
```

Interpreting those bits as signed `int128` gives:

```text
int128(int256(w)) = -7
```

The short-leg unsigned reinterpretation then produces the WETH `premiumOwed` slot:

```text
O_1 = 2^128 - 7 = 340282366920938463463374607431768211449
```

The other contributions are zero:

- T0 token0: `Acur_0 == Alive_0`;
- T1 token0: `Acur_0 == A1_0`;
- T1 token1: `floor((Acur_1 - A1_1) * L1 / Q) = 0`;
- T2 token0/token1: current equals its own snapshot `Acur`.

### Step 5 — final available premium and packed RiskEngine word

The final chunk denominators are:

```text
D2_0 = accumulated(Acur_0, B2_0, Tot2) = 2779
D2_1 = accumulated(Acur_1, B2_1, Tot2) = 1852633519172
```

Available premium is:

```text
available_0 = 0
available_1 = min(floor(O_1 * 10 / D2_1), O_1)
            = 1836749488765707537954809279
```

That is `1836749488.765707537954809279 WETH` as an **accounting credit**, not an ERC-20 transfer of that amount.

Packing token0 into the right slot and token1 into the left slot gives:

```text
shortPremium = available_0 + (available_1 << 128)
```

Exact decimal:

```text
625013463478018632630326842955801021994237419105703591547422900224
```

Exact 32-byte hexadecimal word:

```text
0x0000000005ef52d54d33c1950662a5bf00000000000000000000000000000000
```

The PoC compares this word with public Parity action `1172`: selector `0x4dec783b`, total calldata length `548` bytes, `atTick = 203086`, user = helper, `longPremia = 0`, buffer = `10750000`, and position list `[T0, T1, T2]`. The same premium word appears in subsequent supplied-log solvency calls, including withdrawal validation.

---

## Position IDs and attack sequence

### Position IDs

| Label | Token ID | Reconstruction size / role |
|---|---:|---|
| T0 | 5085947447530803346358688334557 | `400000000`; initial short, later same-size settle |
| T1 | 5085947447641483810800945644253 | `240000000`; second short in same chunk |
| T2 | 5085947447789057763390622057181 | `259259`; mint after T0 settle |
| Direct SFPM mint ID | 5085947457160003752835074278109 | `850000` repeated 30 times directly through SFPM |
| T3 | 15345046580992252224456409821 | width-0 USDC-side dispatch from computed surplus |
| T4 | 15345056044171962037456388829 | width-0 WETH-side dispatch from computed surplus |

### Sequence represented by the helper reconstruction

1. **Flash loan.** Borrow `207500000000` USDC raw units (`207,500 USDC`) and `101500000000000000000` WETH wei (`101.5 WETH`) from Balancer.
2. **Deposits.** Deposit `190000000000` USDC raw units (`190,000 USDC`) into token0 collateral and `95000000000000000000` WETH wei (`95 WETH`) into token1 collateral. The WETH deposit is `95 ether`, not `5.9375 ether`.
3. **T0 and initial swaps.** Mint T0 with size `400000000`; swap `0.65 ether` WETH with `zeroForOne = false`, then `975000000` USDC raw units with `zeroForOne = true`.
4. **T1.** Mint T1 with size `240000000`.
5. **Thirty direct-SFPM iterations.** Each iteration performs an `80000`-wei WETH swap and directly mints size `850000` of the direct-SFPM ID. Total direct minted size is `30 * 850000 = 25500000`. The supplied replay observes 30 matching mint events and a direct SFPM position delta from `0` to `25500000`.
6. **T0 same-size settle.** Dispatch T0 with the same `400000000` size, causing the settle-premium path and storing `Alive`.
7. **T2.** Mint T2 with size `259259`; its post-mint state produces the final packed premium shown above.
8. **Width-0 T3/T4.** Compute surplus from pre-dispatch collateral snapshots and mint the two width-0 positions.
9. **Withdraw USDC first, then WETH.** Both withdrawals pass the open-position list `[T0, T1, T2, T3, T4]` and `usePremiaAsCollateral = true`.
10. **Unwind.** Repay the flash-loan principal with zero fee, swap remaining WETH through the Uniswap router, and transfer all remaining USDC to the owner.

This is the observed/reconstructed sequence, not a proof that every individual swap or direct mint is independently necessary. No minimality or counterfactual claim is made.

### Width-0 surplus calculations

Both collateral snapshots and conversions are taken before either width-0 dispatch:

```text
T3 size = 371891329215 - 21250457722 - 170000000000
        = 180640871493

T4 size = 142017498303980130092 - 14750355823452165727 - 80000000000000000000
        = 47267142480527964365
```

### Exact withdrawal amounts

For collateral with deposited assets `A`, credited assets `C`, and owner assets `O`, the reconstructed helper uses:

```text
amount = min(O, A - 2 - C)
```

The tracker’s own cap is based on `A - 1 - C`; the helper leaves one additional raw unit below that cap.

USDC/token0, withdrawn first:

```text
min(371797993010, 371891329215 - 2 - 21252295411)
= min(371797993010, 350639033802)
= 350639033802
```

WETH/token1, withdrawn second:

```text
min(141483660852819136575,
    142017498303980130092 - 2 - 14751264196073558376)
= min(141483660852819136575, 127266234107906571714)
= 127266234107906571714
```

The actual underlying transfers match those amounts exactly. `assetsOf` alone is not the requested withdrawal amount.

### Final unwind

The supplied trace shows:

- flash repayment: `207500000000` USDC and `101500000000000000000` WETH wei, with zero fee;
- router input: `32190442507300897848` WETH wei;
- router output: `48675848983` USDC raw units;
- helper USDC balance before beneficiary transfer: `209250294964`;
- final helper transfer to `0xaDAA9dE625C73eC8565290497A532ce9af2Fa798`: `209250294964` USDC raw units;
- final helper USDC/WETH balances: `0`/`0`.

---

## Complete token-ledger analysis and damages

### Method

The analysis below uses all standard ERC-20 `Transfer` events, not just the final beneficiary transfer. CollateralTracker share-token `Transfer` events are counted separately and are not treated as underlying USDC/WETH movements.

For each address:

```text
net delta = sum(incoming underlying transfers) - sum(outgoing underlying transfers)
```

The nonzero net deltas close to zero for each token across the observed ledger.

### Gross and net flows by address

| Token | Address | Gross outgoing | Gross incoming | Net delta |
|---|---|---:|---:|---:|
| USDC | Panoptic pool | 351461861965 | 190000002778 | **-161461859187** |
| USDC | Uniswap pool | 49659609530 | 1871173753 | **-47788435777** |
| USDC | Helper | 607798640554 | 607798640554 | **0** |
| USDC | Balancer vault | 207500000000 | 207500000000 | **0** |
| USDC | Beneficiary | 0 | 209250294964 | **+209250294964** |
| WETH | Panoptic pool | 128044249843832708315 | 95000001852633519172 | **-33044247991199189143** |
| WETH | Uniswap pool | 643571376872955993 | 33687819368072145136 | **+33044247991199189143** |
| WETH | Helper | 229409803632146008535 | 229409803632146008535 | **0** |
| WETH | Balancer vault | 101500000000000000000 | 101500000000000000000 | **0** |
| WETH | Beneficiary | 0 | 0 | **0** |

Closure checks:

```text
USDC: 209250294964 - 161461859187 - 47788435777 = 0
WETH: -33044247991199189143 + 33044247991199189143 = 0
```

The helper's zero net delta does not mean zero activity: its gross outgoing and incoming turnover is exactly `607798640554` USDC raw units and `229409803632146008535` WETH wei in each direction.

### Every underlying transfer to or from the Panoptic pool

| Token | From | To | Exact amount |
|---|---|---|---:|
| USDC | Helper | Panoptic | 190000000000 |
| WETH | Helper | Panoptic | 95000000000000000000 |
| USDC | Panoptic | Uniswap | 328789921 |
| WETH | Panoptic | Uniswap | 310815779208820426 |
| USDC | Panoptic | Uniswap | 493079477 |
| WETH | Panoptic | Uniswap | 466293276253504585 |
| USDC | Uniswap | Panoptic | 2778 |
| WETH | Uniswap | Panoptic | 1852633519171 |
| USDC | Panoptic | Uniswap | 958765 |
| WETH | Panoptic | Uniswap | 906680463811590 |
| WETH | Uniswap | Panoptic | 1 |
| USDC | Panoptic | Helper | 350639033802 |
| WETH | Panoptic | Helper | 127266234107906571714 |

The Panoptic net decreases follow directly from this complete set:

```text
USDC outgoing = 328789921 + 493079477 + 958765 + 350639033802
              = 351461861965
USDC incoming = 190000000000 + 2778
              = 190000002778
USDC net      = 190000002778 - 351461861965
              = -161461859187

WETH outgoing = 310815779208820426 + 466293276253504585
              + 906680463811590 + 127266234107906571714
              = 128044249843832708315
WETH incoming = 95000000000000000000 + 1852633519171 + 1
              = 95000001852633519172
WETH net      = 95000001852633519172 - 128044249843832708315
              = -33044247991199189143
```

### Helper counterparty netting

| Token | Counterparty | Helper net incoming /(outgoing) |
|---|---|---:|
| USDC | Panoptic | +160639033802 |
| USDC | Uniswap | +48611261162 |
| USDC | Beneficiary | -209250294964 |
| USDC | Balancer vault | 0 |
| WETH | Panoptic | +32266234107906571714 |
| WETH | Uniswap | -32266234107906571714 |
| WETH | Balancer vault | 0 |

For USDC, `160639033802 + 48611261162 = 209250294964`. For WETH, the helper's net Panoptic inflow is passed to Uniswap. Some Panoptic/Uniswap transfers bypass the helper, which is why counterparty net amounts differ from the pools' total net deltas.

### Balance snapshots in the supplied replay

| Account / position | Token | Before | After | Delta |
|---|---|---:|---:|---:|
| Beneficiary | USDC | 0 | 209250294964 | +209250294964 |
| Beneficiary | WETH | 0 | 0 | 0 |
| Helper | USDC | 0 | 0 | 0 |
| Helper | WETH | 0 | 0 | 0 |
| Balancer vault | USDC | 244360098374 | 244360098374 | 0 |
| Balancer vault | WETH | 1240925611022156500037 | 1240925611022156500037 | 0 |
| Panoptic pool | USDC | 182715593672 | 21253734485 | -161461859187 |
| Panoptic pool | WETH | 47796539538953960174 | 14752291547754771031 | -33044247991199189143 |
| Uniswap pool | USDC | 8896405659737 | 8848617223960 | -47788435777 |
| Uniswap pool | WETH | 31593185818912591104887 | 31626230066903790294030 | +33044247991199189143 |
| Helper direct SFPM position | position size | 0 | 25500000 | +25500000 |

### What can and cannot be called “damage”

**Supported exact statements:**

- The Panoptic pool's observed net USDC balance decrease is **161461859187 raw units = 161,461.859187 USDC**.
- Its observed net WETH balance decrease is **33044247991199189143 wei = 33.044247991199189143 WETH**.
- The Uniswap pool's observed net changes are **-47788435777 USDC raw units** and **+33044247991199189143 WETH wei**; these are two sides of trading activity and must not be added to Panoptic's decreases as independent victim losses.
- The beneficiary's observed final proceeds are **209250294964 USDC raw units = 209,250.294964 USDC**, with zero WETH delta.
- Gross collateral withdrawals from Panoptic to the helper are **350639033802 USDC raw units** and **127266234107906571714 WETH wei**. These gross withdrawals are not net damage or net profit because other deposits, premium collections, trading flows, and flash repayments occur in the same transaction.

**Not established by this evidence:**

- a single total protocol damage figure in USD;
- the economic loss after valuing all remaining option/SFPM positions and liabilities;
- the attacker's net profit;
- a claim that the beneficiary's USDC delta is net profit.

The direct SFPM position remains at size `25500000`, and the Panoptic open-position list still contains T0 through T4 at withdrawal. Their mark-to-market value and liabilities are not quantified by the token transfers. In addition, the target receipt records:

```text
gasUsed          = 7260385
effectiveGasPrice = 179441363 wei
gas cost         = 7260385 * 179441363
                 = 1302813380304755 wei ETH
                 = 0.001302813380304755 ETH
```

Gas is denominated in ETH, not USDC, and still needs valuation alongside the open positions before any net-profit statement could be made. These gas values come from the separately supplied target-transaction receipt; `output.txt` is the detailed Foundry trace and does not independently contain that receipt header.

---

## Why the exploit works economically

The attacker does not need the fake premium to be paid out directly as ERC-20 tokens. It is enough for the fake premium to make the account appear solvent:

1. Real flash-loaned assets fund deposits and option positions.
2. Direct SFPM activity advances the shared Uniswap fee checkpoint while individual fee accruals round down in `tokensOwed`.
3. Premium settlement stores a snapshot based on the theoretical 16-wei pending collection; the later actual collection realizes only 1 wei and produces a lower accumulator.
4. The unchecked negative delta wraps into an unsigned credit.
5. The RiskEngine counts that credit as WETH collateral and can also use it in cross-token solvency conversion.
6. The collateral withdrawal guard accepts the account, releasing real pool assets.
7. Trading and flash-loan repayment convert the resulting token mixture into a single USDC residue for the beneficiary.

The actual extractable amount is bounded by real pool balances, collateral caps, trading execution, and remaining positions. The enormous accounting credit is therefore not itself the measured loss.

---

## Remediation

1. **Use one collectible-premium semantics.** Do not persist a theoretical fee-base delta as though it were an actually collected amount. Pending views, settlement snapshots, and state-changing accumulator updates must use the same Uniswap position checkpoint, liquidity scope, rounding rule, and collectible `tokensOwed` balance.
2. **Enforce monotonicity explicitly.** Before calculating short premium, require the current accumulator to be greater than or equal to the saved accumulator for the same token/leg and checkpoint generation. Revert or enter a documented clawback path on a negative delta; never wrap it into unsigned collateral. A same-tick comparison alone is not sufficient, as this trace demonstrates.
3. **Use checked signed arithmetic.** Compute the delta in a sufficiently wide signed type, apply a checked full-width multiply/divide, and bounds-check before narrowing to `int128`/`uint128`. Check both multiplication and conversion, not only the initial subtraction.
4. **Make signedness explicit at the API boundary.** Do not reinterpret a packed `LeftRightSigned` short-leg result as `LeftRightUnsigned` without proving every slot nonnegative. Negative premium must remain a debt/clawback or be rejected according to a documented accounting rule.
5. **Add independent solvency invariants.** Available premium and aggregate short-premium credits should be bounded by the chunk's real settled assets and liabilities. A negative accumulator delta should trigger a circuit breaker even if a particular formula happens not to overflow.
6. **Regression-test the state machine.** Cover same-size settle, theoretical fee-base deltas versus actual `collect` receipts, sub-wei rounding across repeated direct SFPM mints, shared Uniswap position checkpoints, T0/T1/T2 chunk transitions, negative deltas in each packed slot, cross-token solvency, and withdrawal with open positions.
7. **Review S-1215 separately.** Audit withdrawal reserve/accounting and check ordering independently; do not treat a withdrawal patch as a fix for the premium wrap demonstrated here.

No patched Panoptic source is substituted in this bundle: the included source is intentionally the vulnerable/reference version needed to understand the incident.

---

## PoC file guide

| File | Purpose | Offline status |
|---|---|---|
| `test/PanopticExploit_exp.sol` | Deployed-helper exact-prestate replay, balance/TransferEvent ledger assertions, direct-mint count, T0 `PremiumSettled`, and exact source-shaped premium/calldata reconstruction | 2 passed, 3 skipped in the assistant-run offline suite |
| `test/PanopticHelperReconstruction.t.sol` | Candidate-helper compilation, token IDs, ABI encoding, selectors, ticks, surplus and withdrawal arithmetic; optional candidate-helper fork replay | 5 passed, 1 skipped in the assistant-run offline suite |
| `src/attacker/PanopticHelper.sol` | Candidate attacker/helper source reconstructed from supplied material and trace | Compiles with Solc `0.8.24`; not original-source certification |
| `src/panoptic-v2-core/contracts/` | Preserved Panoptic V2 source evidence | Reference source; external dependencies intentionally not vendored |
| `output.txt` | Verbatim user-supplied detailed five-test log | Not represented as an assistant-run result |

All execution is local. No script in this bundle broadcasts a transaction.
