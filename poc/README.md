# Panoptic historical replay and accumulator-underflow investigation

This local Foundry harness investigates transaction
`0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d` on
Ethereum mainnet, block `26660515`. It includes an exact-prestate helper replay
and a source-shaped arithmetic unit test. It is **not yet a confirmed exploit
PoC**: the local Cast trace's T0 `PremiumSettled` event matches the receipt,
but no archive-RPC fork replay has confirmed the internal accumulator reads or
RiskEngine argument, and the `-7` arithmetic has not been reconstructed through
Panoptic's available-premium aggregation into that argument.

## Safety and current test status

- Tests use Foundry local-fork cheatcodes only. There is no broadcast, private
  key, embedded RPC endpoint, live transaction submission, or deployed code.
- The exact-state test forks by target transaction hash and invokes the already
  deployed helper `0x5714e9f17EA7660450F03F241574ef6D05940163` with the original
  sender and `tx.origin`. This replays the helper call, not the signed envelope.
- The helper has no runtime code at block `26660514`; the test asserts that
  fact and checks the requested fork anchor.
- Foundry 1.7.1 compiled the current suite with Solidity 0.8.24 via a local
  `solcjs` wrapper. Without `ETH_RPC_URL`, the arithmetic test passes and the
  three fork tests are skipped. The exact-prestate replay and its T0 event
  assertion have **not** been run against an archive RPC.
- Keep any archive RPC URL in the environment or a local secret manager; never
  commit it.

```sh
cd poc
export ETH_RPC_URL='https://<your-mainnet-archive-rpc>'
forge test -vvv
```

## Receipt versus local Cast trace: event matches; internal inputs remain open

The target receipt contains a `PremiumSettled` event at log index `0x181`:

- Emitter: Panoptic pool `0x00000000000011a63e9aDe4C4983F3Da97D2ca9D`
- Topic 0: `0x4358c577d4c62044fa8caea3ad9778fe842e777c7903f2452d20661f6ff250b7`
- Indexed owner: helper `0x5714e9f17EA7660450F03F241574ef6D05940163`
- Indexed token ID: T0, `5085947447530803346358688334557`
- Data: leg index 0; packed right/token0 amount `2,777`; packed left/token1 amount
  `1,852,633,519,162`

The `cast run -vvvv` trace at `log2.txt:2780-2783` prints the same event
signature, owner, T0 indexed token ID, and data. Its topic 2,
`0x000000000000000000000000000000000000004031952004000a0888e6a0c2dd`,
decodes to T0, not T2. The receipt and replay
therefore agree on this event. However, the verbose trace is a local replay, not
an RPC `debug_traceTransaction` / `callTracer` result; this event match does not
by itself validate the later accumulator reads or the RiskEngine argument. The
exact-prestate Foundry replay has not been run against an archive RPC.
`test_ReplayHelperFromExactPrestate` asserts the receipt's T0 event and packed
data so a future fork run can check this event-level match.

## Candidate accumulator-underflow path in the replay

`test_ReplayAccumulatorMismatchWrapsToNegativePremium` is a small pure arithmetic
test. It does not touch mainnet state, execute Panoptic code, or prove that the
numbers below were used in the target transaction.

The local Cast replay shows:

1. During its same-size dispatch for T0, `getAccountPremium` at current tick
   `203093` returns token1 gross accumulator `3,325,100,513,941,325`
   (`log2.txt:2764`). The local `PremiumSettled` event for T0 matches the
   receipt's event at log `0x181`, including indexed token ID and amounts
   `2,777` / `1,852,633,519,162`.
2. Later, after the T2 mint collects 16 raw WETH from the shared Uniswap
   position, a stored-only `getAccountPremium(...,
   atTick=type(int24).max)` read returns `3,325,100,513,930,556`
   (`log2.txt:2953-2974`), which is 10,769 below the earlier live value. The
   later current-tick read is also at the lower value.
3. The Sourcify-`Match` PanopticPool source computes a per-leg accumulator
   difference in an `unchecked` block, multiplies by position liquidity,
   divides by `2^64`, then casts to signed `int128`. Using the replay's T0
   liquidity `10,277,901,749,842,989` yields candidate arithmetic of `-7` raw
   WETH units. The pure test checks only this per-leg arithmetic and its
   signed-to-unsigned slot reinterpretation.
4. Separately, the local replay later passes `shortPremium =
   625013463478018632630326842955801021994237419105703591547422900224` to
   `RiskEngine.isAccountSolvent` (`log2.txt:3067-3090`). Its WETH left slot is
   `1,836,749,488,765,707,537,954,809,279` wei (about 1.8367 billion WETH). The
   Sourcify-`Exact Match` RiskEngine source adds `shortPremia.leftSlot()` to the
   account's token1 balance. The local replay's solvency calls return true.

These are separate replay observations, not a demonstrated arithmetic chain.
Withdrawal validation uses `_calculateAccumulatedPremia` with
`ONLY_AVAILABLE_PREMIUM`; for short legs it can pass per-position amounts
through `_getAvailablePremium` before aggregating `shortPremium`. The current
analysis has not reconstructed those inputs and intermediate values, so it has
not shown that the candidate `-7` produced the large RiskEngine slot. The T0
event match corroborates one receipt/replay point, but an archive-RPC exact-
prestate replay (or independent RPC trace) is still needed to confirm the
accumulator reads and RiskEngine argument. No no-poke counterfactual replay has
tested whether each direct SFPM mint or dust swap is necessary.

## Sourcify source provenance

The implementation addresses observed in the Cast replay are listed by
Sourcify as deployed before the target block:

| Component | Implementation | Sourcify status | Deployment block |
|---|---|---|---:|
| PanopticPoolV2 | [`0x000000000000fb2D57fc55f94a69cFfD01d13268`](https://repo.sourcify.dev/1/0x000000000000fb2D57fc55f94a69cFfD01d13268) | Match | `26,596,732` |
| SemiFungiblePositionManagerV3 | [`0x000000000000f893CEE070d72ec7418e6dE2c602`](https://repo.sourcify.dev/1/0x000000000000f893CEE070d72ec7418e6dE2c602) | Match | `26,596,732` |
| CollateralTrackerV2 | [`0x0000000000001d9c38CA405A2e04420865A08A33`](https://repo.sourcify.dev/1/0x0000000000001d9c38CA405A2e04420865A08A33) | Match | `25,276,296` |
| RiskEngineV2 | [`0x000000000000f69c150aFEa8Cc4f8fC4462AdBB4`](https://repo.sourcify.dev/1/0x000000000000f69c150aFEa8Cc4f8fC4462AdBB4) | Exact Match | `26,392,417` |

Sourcify describes `Match` as source compiling to matching bytecode; only the
RiskEngine is labeled `Exact Match`. The records support source provenance but
do not resolve whether the local Cast replay faithfully reproduces the target's
internal execution.

## S-1215 is separate

The Sourcify-`Match` CollateralTracker source contains the credited-share reserve
in its position-aware withdrawal cap:

```solidity
uint256 creditedAssets = convertToAssets(s_creditedShares);
available = available > creditedAssets ? available - creditedAssets : 0;
```

Using the near-withdrawal values from the Cast replay, the fixed-formula caps
are one raw unit above the requested withdrawals: one micro-USDC for CT0 and
one wei for CT1. This weighs against S-1215 as the trigger, but the cap inputs
remain replay-derived until the exact fork test is run. The tracker-wide reserve
is separate from the account-level premium passed to RiskEngine.

## Other trace observations and accounting limits

- The trace shows 30 direct helper-to-SFPM ERC-1155 mints of ID
  `5085947457160003752835074278109`, each size `850000`, totaling `25,500,000`
  units. D is not in PanopticPool's tracked withdrawal list, but shares the
  Uniswap V3 position owner (`address(SFPM)`) and tick interval `[203070,203110]`
  with T0. This is consistent with shared fee-growth accounting, not proof that
  every mint was necessary to create the accumulator gap.
- The five tracked positions include two width-0 shorts (`T3` in USDC and `T4`
  in WETH), but no width-0 long-credit position. The same-token loan-plus-credit
  re-margin branch is not evidenced by the trace.
- The receipt-level transfers show the beneficiary's `+209,250.294964 USDC`
  and offsetting Panoptic/Uniswap token changes. They do not value option
  liabilities, future close/exercise costs, or net profit. No net-profit amount
  is claimed.

See [`reports/panoptic-incident-report-2026-12-20.md`](../reports/panoptic-incident-report-2026-12-20.md)
for the full trace and accounting analysis.
