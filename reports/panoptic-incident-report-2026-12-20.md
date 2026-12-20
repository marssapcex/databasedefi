# Panoptic transaction trace analysis and local-fork PoC

| Item | Value |
|---|---|
| Prepared | 20 December 2026 (UTC) |
| Network | Ethereum mainnet |
| Target transaction | `0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d` |
| Target block / index | `26660515` / `0x26` (38) |
| Target timestamp | `2026-12-18 23:26:35 UTC` (`0x6b25c12b`) |
| Sender / final USDC recipient | `0xaDAA9dE625C73eC8565290497A532ce9af2Fa798` |
| Helper | `0x5714e9f17EA7660450F03F241574ef6D05940163` |
| Evidence reviewed | `/tmp/arena-coding-uploads/log2.txt` (target transaction/receipt plus a local `cast run -vvvv` replay; the `PremiumSettled` event at issue matches the receipt); `/tmp/arena-coding-uploads/log3.txt` (earlier Foundry exact-prestate replay); Panoptic source history and tests in `/tmp/panoptic-v2-core` |
| Finding status | The local Cast replay contains candidate unchecked accumulator arithmetic and separately shows a large `shortPremium` argument to RiskEngine. The receipt and replay agree on the indexed T0 `PremiumSettled` event, but the arithmetic has not been fully derived through `_calculateAccumulatedPremia` / `_getAvailablePremium` into that RiskEngine argument, nor independently confirmed by a current archive-RPC fork. S-1215's fix is present in the Sourcify-matched CollateralTracker. Net profit is not established. |

## 1. Executive assessment

The local Cast replay presents two relevant but distinct observations. First, a live WETH gross-premium accumulator of `3,325,100,513,941,325` is followed later by a stored/current value of `3,325,100,513,930,556` (10,769 lower); applying the source-shaped unchecked Q64 arithmetic to those values and the replayed T0 liquidity gives `-7` raw WETH. Separately, a later RiskEngine call in the replay receives `shortPremium = 625013463478018632630326842955801021994237419105703591547422900224`, whose token1/WETH left slot is `1,836,749,488,765,707,537,954,809,279` wei. Sourcify-`Exact Match` RiskEngine source adds `shortPremium.leftSlot()` to the account's token1 balance. The current analysis has **not** derived that aggregate RiskEngine argument from the `-7` candidate through `_calculateAccumulatedPremia` and `_getAvailablePremium`.

The receipt's `PremiumSettled` log `0x181` and the local Cast event at `log2.txt:2780-2783` agree: both index the helper and T0 (`tokenId=5085947447530803346358688334557`) and carry data for `2,777` raw USDC / `1,852,633,519,162` raw WETH. The Cast topic 2 `0x4031952004000a0888e6a0c2dd` decodes to T0, not T2. This event-level match is useful corroboration, but `log2.txt` is still a local Cast replay rather than an RPC `debug_traceTransaction`; the receipt does not include the later accumulator reads or RiskEngine arguments. Target causation therefore remains **unresolved** pending an exact-prestate archive-RPC replay or independent call trace, plus a complete derivation of the RiskEngine input.

S-1215 is a separate tracker-wide withdrawal-reserve defect in pre-fix `CollateralTracker` code. The target trace resolves the CollateralTracker beacon to `0x0000000000001d9c38CA405A2e04420865A08A33`; Sourcify reports a bytecode `Match` for this implementation, deployed before the target block, and its source contains the credited-share reserve. The fixed-formula caps computed from the replay's near-withdrawal values are one raw unit above the requested amounts: one micro-USDC and one wei. This weighs against S-1215 as the trigger, but the arithmetic still depends on replayed state reads. The reserve (`s_creditedShares`) is distinct from the Panoptic account-level premium used by `RiskEngine`.

The trace also shows two width-0 short positions, one denominated in USDC and one in WETH. In the Sourcify-attested RiskEngine implementation, width-0 shorts are loans and width-positive shorts can have unfunded loan-like notional. The five listed positions contain no width-0 long-credit position, and all ten `settleMint` calls have `longAmount = 0`; the trace therefore does not evidence the separate same-token width-0 loan-plus-credit re-margin branch.

The receipt records a `+209,250.294964 USDC` change for the sender/beneficiary and offsetting token movements at Panoptic and Uniswap. These are receipt-level token transfers, not an accounting of all position liabilities, not by themselves proof of protocol loss, and not net-profit evidence.

## 2. Evidence standard and source provenance

### 2.1 What the trace is

`log2.txt` contains the target transaction/receipt and a local Cast replay with verbose call frames. The on-chain receipt reports status `1`, gas used `7,260,385`, and 345 logs. The receipt's T0 `PremiumSettled` event agrees with the corresponding local Cast event (Section 4.5). The trace is not an RPC `debug_traceTransaction` or `callTracer` JSON result; matching one event does not independently validate all of its internal reads and call arguments. The replay includes the earlier transactions in the target block before transaction index 38.

This report distinguishes:

- **Receipt facts:** target transaction status, receipt logs, and token transfers.
- **Replay facts:** call frames and return values printed by the local Cast replay in `log2.txt`; these are not automatically equivalent to a canonical RPC call trace.
- **Source-derived interpretation:** what the Sourcify-matched implementations would do for the observed arguments.
- **Replay attribution:** whether the local Cast replay faithfully reproduces the target's internal execution. The matching T0 event is event-level corroboration; the later accumulator reads and RiskEngine argument remain replay-derived.
- **Assessment:** causal attribution is withheld until the accumulator-to-`shortPremium` calculation and its exact-prestate inputs are independently reproduced.

### 2.2 Source revisions and deployment caveat

The canonical source reviewed is [`panoptic-labs/panoptic-v2-core`](https://github.com/panoptic-labs/panoptic-v2-core), checked out at [`b57275db136bb041f22ef70b761f1ae5a188a304`](https://github.com/panoptic-labs/panoptic-v2-core/commit/b57275db136bb041f22ef70b761f1ae5a188a304), dated 10 December 2026.

For S-1215, the pre-fix function is in [`5bff34b98471fed7258b14db8459a917284479d2`](https://github.com/panoptic-labs/panoptic-v2-core/blob/5bff34b98471fed7258b14db8459a917284479d2/contracts/CollateralTracker.sol#L676-L688); the representative fix is [`b3b005ef0fdc4bfd0113e95079565cafdeb6748f`](https://github.com/panoptic-labs/panoptic-v2-core/commit/b3b005ef0fdc4bfd0113e95079565cafdeb6748f), with a regression test in [`CollateralTracker.t.sol`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b3b005ef0fdc4bfd0113e95079565cafdeb6748f/test/foundry/core/CollateralTracker.t.sol#L5662-L5748). The current checked-out source has the cap guard in [`CollateralTracker.sol`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/CollateralTracker.sol#L673-L690).

The RiskEngine v2.1 change [`7db40a3ce3a4f7b2099ed5c9474c3eec3c8388bd`](https://github.com/panoptic-labs/panoptic-v2-core/commit/7db40a3ce3a4f7b2099ed5c9474c3eec3c8388bd), dated 18 November 2026, is an ancestor of the 10 December checkout. It contains the loan/credit margin rules discussed in Section 5.2.

The target trace resolves the proxy/beacon calls to these implementation addresses; the Sourcify records report bytecode matches deployed before target block `26,660,515`:

| Component | Target implementation | Sourcify status | Deployment block |
|---|---|---|---:|
| PanopticPoolV2 | [`0x000000000000fb2D57fc55f94a69cFfD01d13268`](https://repo.sourcify.dev/1/0x000000000000fb2D57fc55f94a69cFfD01d13268) | Match | `26,596,732` |
| SemiFungiblePositionManagerV3 | [`0x000000000000f893CEE070d72ec7418e6dE2c602`](https://repo.sourcify.dev/1/0x000000000000f893CEE070d72ec7418e6dE2c602) | Match | `26,596,732` |
| CollateralTrackerV2 | [`0x0000000000001d9c38CA405A2e04420865A08A33`](https://repo.sourcify.dev/1/0x0000000000001d9c38CA405A2e04420865A08A33) | Match | `25,276,296` |
| RiskEngineV2 | [`0x000000000000f69c150aFEa8Cc4f8fC4462AdBB4`](https://repo.sourcify.dev/1/0x000000000000f69c150aFEa8Cc4f8fC4462AdBB4) | Exact Match | `26,392,417` |

Sourcify lists the Pool, SFPM, and CollateralTracker implementations as `Match` (the source compiles to matching bytecode, but is not labeled `Exact Match`); the RiskEngine is an `Exact Match`. The implementation addresses observed in the target trace are the same addresses recorded by Sourcify, and each was deployed before the target block. This supports the source provenance for the withdrawal-cap and premium-accounting paths. It does not independently validate the local Cast replay's later accumulator reads or RiskEngine arguments; see the attribution limits in Section 4.5.

## 3. S-1215: mechanism, fix, and target-trace comparison

### 3.1 The defect in plain terms

A Panoptic CollateralTracker has ordinary LP shares as well as `s_creditedShares`. The credited shares are included in total share supply and correspond to long-position credits/claims; the tracker must keep enough underlying available to honor them. The vulnerable position-aware cap considered the pool's deposited assets and the withdrawing owner's own shares, but left the credited-share reserve out of its pool-level asset limit.

In simplified form, the pre-fix cap was:

```solidity
uint256 available = depositedAssets > 0 ? depositedAssets - 1 : 0;
uint256 ownerAssets = convertToAssets(balanceOf[owner]);
return Math.min(available, ownerAssets);
```

The fix reserves the converted value of the outstanding credited shares:

```solidity
uint256 available = depositedAssets > 0 ? depositedAssets - 1 : 0;
uint256 creditedAssets = convertToAssets(s_creditedShares);
available = available > creditedAssets ? available - creditedAssets : 0;
uint256 ownerAssets = convertToAssets(balanceOf[owner]);
return Math.min(available, ownerAssets);
```

Equivalently, with `A = depositedAssets`, `C = convertToAssets(s_creditedShares)`, and `O = convertToAssets(balanceOf[owner])`:

- **Pre-fix:** `min(max(A - 1, 0), O)`
- **Fixed:** `min(max(A - 1 - C, 0), O)`

Without the deduction, an LP who owns enough shares can withdraw assets that the tracker is accounting for as backing long claims. That can leave too little immediately available to settle/close those claims and temporarily lock liquidity for long holders. This is a withdrawal-reserve defect; it is not, by itself, proof of insolvency, a particular exploit, or a profit amount.

### 3.2 The cap and account-solvency validation are different checks

The position-aware `CollateralTracker.withdraw` first enforces the withdrawal cap, burns shares/reduces tracked assets, and then calls `PanopticPool.validateCollateralWithdrawable(...)` before transferring the underlying. The relevant source path is [`CollateralTracker.withdraw`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/CollateralTracker.sol#L762-L807) and [`PanopticPool.validateCollateralWithdrawable`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/PanopticPool.sol#L489-L502).

The cap is a tracker-wide reserve/owner-balance limit. `validateCollateralWithdrawable` separately validates the submitted position list and checks account margin at the selected solvency ticks. A successful `isAccountSolvent` return does not tell us which withdrawal-cap source code ran; conversely, a cap comparison does not establish that the risk calculation was wrong.

### 3.3 Arithmetic at the target withdrawals

The Cast replay reads `getPoolData()` and calls `convertToAssets(creditedShares)` immediately before the withdrawals. `getPoolData()` returns deposited assets, assets in the AMM, credited shares, and utilization in the Sourcify-matched target implementation ([`CollateralTracker.getPoolData`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/CollateralTracker.sol#L312-L331)). Relevant replay locations are `log2.txt:3413-3427` for USDC and `log2.txt:3548-3562` for WETH; the position-aware withdrawal calls are at lines 3427 and 3562. The cap inputs are replay-derived and should be reconfirmed with the exact-state replay.

| Tracker | `depositedAssets` (`A`) | `s_creditedShares` | `convertToAssets(s_creditedShares)` (`C`) | Fixed-formula cap `A - 1 - C` | Requested withdrawal | Distance below cap | Owner assets at trace read |
|---|---:|---:|---:|---:|---:|---:|---:|
| USDC | `371,891,329,215` | `21,250,223,684,810,542` | `21,252,295,411` | `350,639,033,803` | `350,639,033,802` | `1` raw USDC unit (1 micro-USDC) | `371,797,993,010` |
| WETH | `142,017,498,303,980,130,092` | `14,749,993,280,652,299,865,731,736` | `14,751,264,196,073,558,376` | `127,266,234,107,906,571,715` | `127,266,234,107,906,571,714` | `1` wei | `141,483,660,852,819,136,575` |

USDC has 6 decimals; WETH has 18. In both cases the owner's asset-value term is above the fixed-formula cap, so the available-assets term is limiting. The target requests exactly one raw unit less than that fixed cap in each tracker.

**Interpretation:** the Cast trace resolves the CollateralTracker beacon to an implementation whose Sourcify `Match` source subtracts `convertToAssets(s_creditedShares)` in the position-aware cap. Applying that formula to the replayed values puts each requested withdrawal one raw unit below the cap. This is consistent with the fixed reserve and weighs against S-1215 as the trigger; the replayed state reads still need exact-prestate confirmation. S-1215 is a separate vulnerability class from the candidate Panoptic premium-accounting underflow.

## 4. Reconstructing the call and settlement flow

### 4.1 Transaction-level sequence

The successful replay shows the following broad order:

1. The EOA calls helper `0x5714…0163::run(pool)`; the target calldata uses selector `0x522bb704` (`run(address)`) and passes Panoptic pool `0x00000000000011a63e9aDe4C4983F3Da97D2ca9D`.
2. The helper borrows `207,500 USDC` and `101.5 WETH` from Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8`; the callback reports zero fee.
3. The helper deposits `190,000 USDC` and `95 WETH` into the two CollateralTrackers.
4. The trace records Panoptic position dispatches, Uniswap/SFPM operations, and 30 direct helper-to-SFPM mints. The Uniswap V3 pool is `0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640` (USDC/WETH, 0.05%).
5. The helper performs the two position-aware withdrawals, for USDC and WETH, using the same five Panoptic-tracked IDs and `usePremiaAsCollateral=true`. Each path reaches `validateCollateralWithdrawable` and completes.
6. The helper repays the Balancer principal inside the flash-loan callback. The callback returns before the final router swap.
7. After that callback, the helper swaps `32.190442507300897848 WETH` for `48,675.848983 USDC` through Uniswap Router `0xE592427A0AEce92De3Edee1F18E0157C05861564`, then transfers `209,250.294964 USDC` to the transaction sender/beneficiary.

The final router swap is after flash-loan repayment; it is not the repayment itself. The replay also includes earlier AMM operations, which should not be confused with this final swap.

### 4.2 Panoptic dispatch IDs and direct SFPM ID

The six `PanopticPool.dispatch` calls appear at `log2.txt:147`, `354`, `2744`, `2880`, `3117`, and `3263`. Their ID/size arguments are:

| Dispatch | Position being processed | Final tracked ID list after call | Size argument | Trace interpretation |
|---:|---|---|---:|---|
| 1 | `T0` | `[T0]` | `400,000,000` | Creates `T0` |
| 2 | `T1` | `[T0,T1]` | `240,000,000` | Creates `T1` |
| 3 | `T0` | `[T0,T1]` | `400,000,000` | Same stored size; source dispatch logic settles the existing position rather than creating another position |
| 4 | `T2` | `[T0,T1,T2]` | `259,259` | Creates `T2` |
| 5 | `T3` | `[T0,T1,T2,T3]` | `180,640,871,493` | Creates width-0 short/loan position |
| 6 | `T4` | `[T0,T1,T2,T3,T4]` | `47,267,142,480,527,964,365` | Creates width-0 short/loan position |

All six calls show tick/spread limits `[-800000, 800000, 0]`, `usePremiaAsCollateral=true`, and `builderCode=0`. The ID values below are the exact values appearing in the dispatches, withdrawal lists, and solvency calls:

- `T0 = 5085947447530803346358688334557`
- `T1 = 5085947447641483810800945644253`
- `T2 = 5085947447789057763390622057181`
- `T3 = 15345046580992252224456409821`
- `T4 = 15345056044171962037456388829`
- `D = 5085947457160003752835074278109` (direct SFPM ID; not in Panoptic's tracked list)

Decoding these IDs against the Sourcify-matched `TokenId` code gives `T0`–`T2` as width-4 short token0 positions with ratios 2, 5, and 9, strike tick `203090`, and interval `[203070,203110]`. `T3` is a width-0 short token0 position; `T4` is a width-0 short token1 position. `D` is a width-4 short token1 position with ratio 7 and the same strike/range.

The trace shows 30 helper-to-SFPM calls to `mintTokenizedPosition` for ID `D`, each size `850,000`, totaling `25,500,000` size units. `D` is not included in either of the five-ID withdrawal lists. The direct SFPM path mints the SFPM token to its caller; it does not add `D` to PanopticPool's `dispatch`-tracked positions hash. However, each chunk is minted to the same Uniswap V3 position owner (`address(SFPM)`) and tick bounds `[203070,203110]` used by T0; Uniswap's position key is not separated by Panoptic owner or token type. Direct SFPM activity can therefore update the shared Uniswap fee-growth checkpoint without adding `D` to the Panoptic position list. The earlier harness's six-ID withdrawal list was still invalid; that explains its `InputListFail()` but not the successful target transaction.

The 30 direct mints have aggregate receipt transfers of `73.345590 USDC` and `0.069361124842710687 WETH` to the Uniswap V3 pool. The trace records 33 swap frames in total: two earlier swaps (`0.65 WETH` for `983.757769 USDC`, then `975 USDC` for `0.643569524239436821 WETH`), 30 swaps with `amountSpecified=80,000` raw WETH each (`0.00000000000008 WETH`), and the final router swap after flash-loan repayment. Their ordering is consistent with the replay-derived accumulator hypothesis in Section 4.5, but does not establish causation. The trace does not prove that every one of the 30 pokes or swaps is individually necessary; no counterfactual replay was run.

### 4.3 `settleMint` inputs: mapping to positions and token flows

The ten `settleMint` calls are not ten independent positions: they are the two collateral-token settlements for each of the five position mints. `0xc8aA…4E05` is CT0/USDC and `0x2970…5B2d` is CT1/WETH in the trace. The calls are at `log2.txt:232,245,456,469,2977,2990,3148,3161,3294,3306`.

In the Sourcify-matched target `CollateralTracker` implementation, for a mint:

```text
netBorrows = shortAmount - longAmount
pre-fee tokenToPay = ammDeltaAmount - netBorrows
```

The tracker adds `netBorrows` to the owner's interest state and adjusts tracked assets for the AMM delta. A negative `tokenToPay` leads to shares being minted to the owner; a positive value leads to shares being burned. `settleMint` then applies the mint commission. The table below gives the trace arguments and source-derived values; the relevant target CollateralTracker implementation is Sourcify-matched as noted in Section 2.2.

| Position | Tracker / token | `longAmount` | `shortAmount` | `ammDeltaAmount` | Pre-fee `tokenToPay` from target-matched source | Trace commission fee |
|---|---|---:|---:|---:|---:|---:|
| `T0` | CT0 / USDC | `0` | `800,000,000` | `328,789,921` | `-471,210,079` | `240,000` raw USDC |
| `T0` | CT1 / WETH | `0` | `0` | `310,815,779,208,820,426` | `+310,815,779,208,820,426` | `0` |
| `T1` | CT0 / USDC | `0` | `1,200,000,000` | `493,079,477` | `-706,920,523` | `360,000` raw USDC |
| `T1` | CT1 / WETH | `0` | `0` | `466,293,276,253,504,585` | `+466,293,276,253,504,585` | `0` |
| `T2` | CT0 / USDC | `0` | `2,333,331` | `958,765` | `-1,374,566` | `700` raw USDC |
| `T2` | CT1 / WETH | `0` | `0` | `906,680,463,811,590` | `+906,680,463,811,590` | `0` |
| `T3` | CT0 / USDC | `0` | `180,640,871,493` | `0` | `-180,640,871,493` | `54,192,262` raw USDC |
| `T3` | CT1 / WETH | `0` | `0` | `0` | `0` | `0` |
| `T4` | CT0 / USDC | `0` | `0` | `0` | `0` | `0` |
| `T4` | CT1 / WETH | `0` | `47,267,142,480,527,964,355` | `0` | `-47,267,142,480,527,964,355` | `14,180,142,744,158,390` raw WETH |

USDC values use 6 decimals and WETH values use 18. The signs are consistent with the ERC-4626 share `Transfer` events in the trace: for example, CT0 mints shares on the negative USDC `tokenToPay` cases, while CT1 burns shares for the positive WETH AMM deltas. The final `settleMint` return values include commission; for example, the T3 CT0 return is `-180,586,679,231` raw USDC after its `54,192,262` commission.

The third dispatch input is T0 at its stored size; the Sourcify-matched source routes a same-size position through `_settleOptions`. The Cast trace then shows `settleBurn` calls on CT0 and CT1 at lines 2784 and 2797 with zero long/short/AMM deltas and premium amounts of `2,777` raw USDC and `1,852,633,519,162` raw WETH. The receipt's `PremiumSettled` log `0x181` agrees with the local event on owner, T0 indexed token ID, and packed premium data. This is an event-level cross-check; internal accumulator reads and the later RiskEngine argument remain replay-derived. The replay also shows share mint/burn and commission events in those calls.

### 4.4 What the width-0 loan calls do—and do not—show

For `T3` and `T4`, the trace shows a positive short notional, zero long notional, and zero AMM delta in the corresponding tracker. Under the Sourcify-matched target `settleMint` accounting, this means the tracker records positive net borrowing while issuing shares for the negative `tokenToPay` amount, with commission shares burned. The trace therefore indicates a width-0 USDC loan and a width-0 WETH loan; it does not show incoming AMM cash for those two `settleMint` calls.

These loan-minted user shares are **not** `s_creditedShares`. In the target-matched CollateralTracker source, `s_creditedShares` is updated from `creditDelta` when `longAmount > 0`; every one of the ten traced `settleMint` calls has `longAmount=0`, as do the two T0 `settleBurn` calls. The position settlements therefore do not add to the protocol-wide credited-share reserve read before withdrawals. That reserve is existing tracker state and is a different accounting quantity from the helper's loan-minted shares. The call-frame values remain subject to the replay-integrity caveat in Section 4.5.

### 4.5 Candidate premium-accumulator delta and attribution limits

The local Cast replay contains a technically plausible underflow path, and its T0 `PremiumSettled` event matches the receipt. The receipt does not attest the replay's subsequent accumulator reads or RiskEngine call arguments, so the causal attribution remains open.

In the replay's same-size dispatch for T0 (`log2.txt:2744`), `getAccountPremium` is called for owner `address(PanopticPool)`, token type 0, and ticks `[203070,203110]` at current tick `203093`. It returns token1 gross accumulator `3,325,100,513,941,325` (`log2.txt:2764`). The replay then emits a `PremiumSettled` event whose data encodes leg index 0 and packed amounts `2,777` raw USDC / `1,852,633,519,162` raw WETH (`log2.txt:2780-2784`).

The target receipt's log `0x181` and the Cast trace at `log2.txt:2780-2783` agree on the event topic, helper owner, T0 indexed token ID, and packed data. In the replay, topic 2 is `0x000000000000000000000000000000000000004031952004000a0888e6a0c2dd`, which decodes to T0 (`5085947447530803346358688334557`), not T2 (`5085947447789057763390622057181`). The matching event is positive event-level corroboration. It does not turn the local Cast call frames into an RPC `debug_traceTransaction` result or make the later accumulator and RiskEngine values receipt facts.

Later in the Cast replay, the T2 mint collects `16` raw WETH from the shared Uniswap position. A stored-only premium read (`atTick=type(int24).max`) then returns `3,325,100,513,930,556` for the same SFPM owner/token type/tick range (`log2.txt:2953-2974`), 10,769 below the earlier live value. The later current-tick read also returns `3,325,100,513,930,556` (`log2.txt:3007-3030`). These are replay observations; the receipt alone does not attest them.

The Sourcify-`Match` PanopticPool source computes each leg's accumulator delta as `(currentAccumulator - s_optionsSnapshot)` in an `unchecked` block, multiplies by position liquidity, divides by `2^64`, and casts to signed `int128`. Given the replay values and T0 liquidity `10,277,901,749,842,989` (`log2.txt:185`), this source-shaped arithmetic yields `-7` raw WETH units for the candidate leg. The pure Foundry test `test_ReplayAccumulatorMismatchWrapsToNegativePremium` verifies only the arithmetic and signed/unsigned slot reinterpretation; it does not execute `_calculateAccumulatedPremia`, `_getAvailablePremium`, or the target state.

Separately, the local replay later passes `shortPremium = 625013463478018632630326842955801021994237419105703591547422900224` to `RiskEngine.isAccountSolvent` (`log2.txt:3067-3090`). Its token1/WETH left slot is `1,836,749,488,765,707,537,954,809,279` wei. In the Sourcify-`Exact Match` RiskEngine source, `_getMargin` adds `shortPremia.leftSlot()` to the account's token1 balance. The call returns true in the replay; the receipt does not include this internal argument.

These are distinct observations, not yet a demonstrated arithmetic chain: the `-7` result is from the candidate T0 accumulator delta, while the RiskEngine receives an aggregate `shortPremium` after Panoptic's per-position accumulation and available-premium calculation. Withdrawal validation calls `_calculateAccumulatedPremia` with `ONLY_AVAILABLE_PREMIUM`; for short legs, this path applies `_getAvailablePremium` before aggregation. The current analysis has not reconstructed the relevant inputs and intermediate values, so it does not establish that the `-7` candidate produced the large RiskEngine slot. An archive-RPC exact-prestate replay (or independent RPC call trace) should verify the accumulator reads and the `shortPremium` argument; the matching T0 event is already corroborated by the receipt. A no-poke counterfactual is also needed to establish whether the direct SFPM mints/dust swaps are necessary. Target root cause remains unresolved.

## 5. Withdrawal validation and account margin

### 5.1 Withdrawal validation and the replayed premium input

The Cast replay's two withdrawals use the five IDs `[T0,T1,T2,T3,T4]` and `usePremiaAsCollateral=true` (`log2.txt:3427` and `3562`). It proceeds through Panoptic's `validateCollateralWithdrawable`, position-list validation, solvency-tick selection, and `RiskEngine.isAccountSolvent`. The local calls return true; a representative frame passes all five IDs and checks at tick `203086` (`log2.txt:3510-3511`). The transaction receipt is successful, but does not expose these internal call arguments.

The Sourcify `Exact Match` RiskEngine source confirms that `_getMargin` adds `shortPremia.rightSlot()` and `shortPremia.leftSlot()` to the account's respective token balances (`RiskEngine.sol` lines 1478–1483). Therefore the replayed WETH short-premium slot in Section 4.5 would be counted as token1 balance if that replayed argument is confirmed for the target execution. The matching T0 event corroborates one receipt/replay point, but does not confirm this later argument; the arithmetic path from the candidate `-7` delta through Panoptic's available-premium aggregation is also not yet reconstructed. The trace does not expose a standalone breakdown of all collateral requirements.

### 5.2 Separate loan/credit margin rule

The RiskEngine v2.1 source in commit `7db40a3…`, which is the source revision associated with the verified implementation, distinguishes account-level **credits** from tracker-level `s_creditedShares`:

- A width-0 long leg is a RiskEngine credit; a width-0 short leg is a loan.
- The source also classifies the portion of a width-positive short's notional not held by its Uniswap liquidity chunk at the mint tick as unfunded/loan-like notional.
- `_getTotalRequiredCollateral` aggregates credits and loans per token. If the account has a loan/unfunded amount in a token, it adds that token's full credit back to required collateral instead of allowing the credit to net against the requirement.

Relevant source is [`RiskEngine.sol`, per-position credit/loan handling](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/RiskEngine.sol#L1649-L1718), [`_getTotalRequiredCollateral`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/RiskEngine.sol#L1726-L1814), and [`_getRequiredCollateralAtTickSinglePosition`](https://github.com/panoptic-labs/panoptic-v2-core/blob/b57275db136bb041f22ef70b761f1ae5a188a304/contracts/RiskEngine.sol#L1818-L1889).

The replay supplies two width-0 shorts (`T3`, `T4`) to the five-position solvency list. It does **not** supply a width-0 long-credit ID in that list, and all traced `settleMint` calls have `longAmount=0`. Thus the replay establishes loan inputs, not that the separate “same-token loan plus credit, re-margin the credit” branch fired. The source's unfunded-short calculation could also matter for `T0`–`T2`; the exact per-position values have not been independently recomputed.

This account-margin path is separate from S-1215's tracker-wide withdrawal reserve. It is not the current candidate root cause; the replayed premium path in Section 4.5 is distinct and remains unverified against the target execution.

### 5.3 Historical source and execution attribution

Sourcify reports the target-trace CollateralTracker implementation `0x0000000000001d9c38CA405A2e04420865A08A33` as `Match` and the RiskEngine implementation `0x000000000000f69c150aFEa8Cc4f8fC4462AdBB4` as `Exact Match`; both deployments predate the target block (Section 2.2). PanopticPool and SFPM implementations are also listed as `Match` and resolve to the addresses observed in the Cast replay. Source provenance is therefore substantially stronger than in the earlier review.

What remains open is internal-execution validation. The Cast replay's T0 `PremiumSettled` event matches receipt log `0x181`, but the receipt does not expose the later accumulator values or RiskEngine `shortPremium`. An archive-RPC exact-prestate replay should capture those reads and arguments; alternatively, an independent RPC transaction trace can establish them. The `-7` arithmetic and the aggregate `shortPremium` must also be linked through the relevant per-position and `_getAvailablePremium` calculations before making a causal claim.

## 6. Receipt-level flows and accounting limits

The target receipt's USDC/WETH `Transfer` events reconcile the main cash-flow addresses as follows. USDC uses 6 decimals; WETH uses 18.

| Address/account | USDC delta | WETH delta |
|---|---:|---:|
| Sender / beneficiary EOA `0xaDAA…a798` | `+209,250.294964` | `0` |
| Helper `0x5714…0163` | `0` | `0` |
| Balancer Vault | `0` | `0` |
| Panoptic pool | `-161,461.859187` | `-33.044247991199189143` |
| Uniswap V3 pool | `-47,788.435777` | `+33.044247991199189143` |

The Panoptic and Uniswap pool USDC deltas sum to `-209,250.294964 USDC`, offsetting the EOA's receipt; their WETH deltas sum to zero. The helper and Balancer Vault finish with zero net USDC/WETH changes. The sender paid `0.001302813380304755 ETH` in transaction gas (`7,260,385 × 179,441,363 wei`).

This is a receipt-level token ledger. It does not value Panoptic positions, future close/exercise obligations, other tokens, or any external costs and income. The gross difference between the `190,000 USDC / 95 WETH` deposits and the withdrawals is not profit; it omits the intervening liquidity, premium, swap, and liability accounting. No net-profit figure is claimed.

## 7. Local fork PoC status

The self-contained Foundry harness is in [`poc/`](../poc/README.md), with [`PanopticHistoricalReplay.t.sol`](../poc/test/PanopticHistoricalReplay.t.sol). It is local-only: no broadcast, private key, live transaction submission, embedded RPC endpoint, or deployed attacker code.

The requested prior-block state is mainnet block `26660514`. The helper has no runtime code at that block, so the target helper cannot be run from that block without artificially injecting code. The test suite therefore:

1. verifies a fork anchor at block `26660514`;
2. verifies the helper is absent there; and
3. separately forks by target transaction hash, which gives the pre-transaction state after the 38 preceding transactions in block `26660515`, then locally invokes the already-deployed helper with the original sender/`tx.origin` and recorded gas price.

That final replay invokes the helper from the target transaction's prestate, not the original signed transaction envelope. The current test asserts receipt-level token-balance deltas, the 30 direct SFPM mints, and a `PremiumSettled` event for T0. It has not been run against an archive RPC. The existing `log2.txt` Cast replay prints the same event owner, T0 indexed token ID, and data as the receipt's log `0x181`; this event-level match does not independently verify the later accumulator reads or RiskEngine argument.

The earlier `log3.txt` run records one passing exact-prestate helper replay and two failures caused by the old tests incorrectly requiring helper code at block `26660514`. The test source was corrected to assert the helper's absence at that block. In this turn, Foundry `1.7.1` successfully compiled the current suite with Solidity `0.8.24` via the locally installed `solcjs` wrapper: the pure arithmetic test passed, while the two block-anchor tests and exact-state replay were skipped because `ETH_RPC_URL` is unset. `forge fmt --check` and a trailing-whitespace scan of the new files also pass. This is a compile/unit-test/format result, not a fork-replay result.

Run with an archive-capable Ethereum mainnet RPC set privately in the environment:

```sh
cd poc
export ETH_RPC_URL='https://<your-mainnet-archive-rpc>'
forge test -vvv
```

## 8. Conclusion and remaining evidence

The receipt supports the target transaction's high-level funding/transfer ledger and a T0 `PremiumSettled` event. The local Cast replay's corresponding event matches the receipt on owner, indexed token ID, and data. The replay also contains candidate accumulator reads, solvency calls, withdrawals, repayment, direct SFPM mints, and final swap, but its internal arguments have not been independently validated by an archive-RPC fork or canonical call trace.

The Sourcify-matched CollateralTracker source includes the S-1215 credited-share reserve, and the replay-derived cap arithmetic is one raw unit above each requested withdrawal. This weighs against S-1215 as the trigger, subject to exact-state confirmation. Sourcify establishes source provenance for the Pool, SFPM, CollateralTracker, and RiskEngine implementations observed in the replay. The candidate accumulator arithmetic is consistent with those sources, and the separate `shortPremium` argument would be added to RiskEngine's token1 balance if confirmed. The current analysis has not derived that aggregate argument from the `-7` candidate through `_getAvailablePremium`, so root cause remains unresolved.

Next evidence needed: (1) an archive-RPC exact-prestate replay or independent RPC transaction trace to confirm the accumulator reads and the `shortPremium` passed to `isAccountSolvent`; (2) a source-shaped reconstruction of `_calculateAccumulatedPremia` / `_getAvailablePremium` connecting or distinguishing those values; and (3) a no-poke/counterfactual replay to test whether the direct SFPM mints and dust swaps cause the accumulator gap. The current harness compiles and its arithmetic unit test passes, but all three fork tests remain skipped without `ETH_RPC_URL`. No net-profit figure is claimed.

## Appendix A. Earlier harness mismatch and superseded diagnostics

The earlier harness passed six IDs, `[T0,T1,T2,D,E,F]`, to `validateCollateralWithdrawable`. In the successful trace, the withdrawal list is exactly `[T0,T1,T2,T3,T4]`; direct SFPM ID `D` is not tracked by PanopticPool. This explains the old `InputListFail()` as a harness position-list mismatch, not a failure in the successful target trace.

The old withdrawal-ceiling probe caught every revert as if it meant “over the cap.” Its lower attempted amount passed the cap but failed later with the invalid position list, so its bracket is not a valid solvency or cap result. The trace-based one-raw-unit cap comparison in Section 3.3 supersedes that probe. Also, `_swapWethIn(80_000)` is 80,000 wei (`0.00000000000008 WETH`), not `0.00008 WETH`; the target trace confirms that raw amount for each of the 30 tiny swap frames.
