# Panoptic incident — handoff for independent analysis

**Purpose:** hand over the raw source snapshot, uploaded evidence, and local-only Foundry harness to an independent reviewer. Treat the bundle as evidence, not as a prior root-cause conclusion. No exploit is broadcast or submitted on-chain.

From the repository root, run `sha256sum -c handoff/MANIFEST.sha256` to verify the uploaded handoff, PoC, and report files. The ZIP also carries its own package-relative manifest.

## Transaction identifiers

- Network: Ethereum mainnet
- Transaction: `0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d`
- Block / transaction index: `26660515` / `38` (`0x26`)
- Sender: `0xaDAA9dE625C73eC8565290497A532ce9af2Fa798`
- Helper: `0x5714e9f17EA7660450F03F241574ef6D05940163`
- Panoptic pool: `0x00000000000011a63e9aDe4C4983F3Da97D2ca9D`
- Source snapshot: `panoptic-labs/panoptic-v2-core`, commit `b57275db136bb041f22ef70b761f1ae5a188a304`

## Bundle contents

- `source/panoptic-v2-core/`: complete tracked source-repository snapshot at the commit above, including contracts, tests, and repository configuration. `.git` history and local secrets are not included.
- `evidence/log.txt`, `evidence/log2.txt`, `evidence/log3.txt`: uploaded trace logs. The public copy redacts the Alchemy API credential embedded in `log.txt`; all other logged content is preserved. Analyze each file's provenance and contents independently.
- Screenshots are not included in this public package. They were outside the requested source/log/PoC set and show local environment/account-path details; the uploaded `.txt` traces remain included.
- `poc/PanopticHistoricalReplay.t.sol` and `poc/foundry.toml`: current local-only replay harness and Foundry config. No RPC URL or key is embedded.
- `MANIFEST.sha256`: SHA-256 checksums for the packaged files (excluding the manifest itself).

The existing harness is a starting point, not an exploit confirmation. It includes a pure per-leg arithmetic test and an exact-prestate helper-replay test. It asserts receipt-level balance deltas, direct SFPM mint counts, and the T0 `PremiumSettled` event. It does **not** currently assert the later RiskEngine `shortPremium` argument or reconstruct the full available-premium calculation.

## Why the current work did not establish a root cause

These are concrete evidence gaps, not a conclusion that the transaction was or was not exploitative:

1. No `ETH_RPC_URL` archive endpoint was configured in the analysis environment. In the latest local Foundry run, the arithmetic test passed and all three fork tests were skipped. The current exact-prestate test has therefore not been executed against an archive RPC.
2. The pure test establishes only one source-shaped per-leg arithmetic result: using the replay's accumulator values and T0 liquidity, unchecked Q64 arithmetic followed by an `int128` cast yields `-7` raw WETH. It does not execute Panoptic or prove this value was used by the target transaction.
3. The local Cast trace separately shows a later `shortPremium` argument to `RiskEngine.isAccountSolvent`. The analysis has not derived that aggregate argument from the per-leg `-7` through `_calculateAccumulatedPremia` and `_getAvailablePremium`. Inputs such as the relevant per-chunk `settledTokens`, `grossPremiumLast`, liquidity, accumulator values, and per-position aggregation must be reconstructed and checked.
4. No controlled no-poke/counterfactual replay has established whether the direct SFPM mints or small swaps are necessary.
5. No net-profit or complete liability valuation has been established.

### Receipt / trace correction to verify first

Receipt log `0x181` and the local Cast event at `log2.txt:2780-2783` match on event signature, indexed helper, indexed token ID T0, and data. The full indexed token-ID word is `0x000000000000000000000000000000000000004031952004000a0888e6a0c2dd`, which decodes to T0 (`5085947447530803346358688334557`). It is **not** T2. A prior note describing this event as indexed to T2 was a decoding error; do not propagate that claim. The match corroborates this event only; it does not validate every internal call or later RiskEngine argument.

The receipt's event data encodes leg 0 and packed amounts `2,777` raw USDC / `1,852,633,519,162` raw WETH. Independently decode the raw receipt and trace before relying on these statements.

## Suggested local-only PoC / investigation plan

1. Fork immediately before the target transaction by transaction hash using an archive RPC; assert `chainid == 1`, block `26660515`, timestamp, relevant code, and helper availability. Do not broadcast.
2. Run the helper from the recorded sender/`tx.origin` and gas price. Reconcile the receipt-level token ledger and assert the exact T0 event topic, indexed fields, and data.
3. Capture the actual call data to the RiskEngine proxy (or obtain an independent RPC call trace). Assert the exact `shortPremium` passed to `isAccountSolvent`; do not infer it from the pure `-7` test.
4. Reconstruct the full source path for every relevant position: stored `s_options` snapshot; SFPM accumulator returns; liquidity; `s_settledTokens`; `s_grossPremiumLast`; the `_getAvailablePremium` numerator/denominator/cap; per-position packed values; final aggregate `shortPremium`. Show each intermediate value and compare it to the captured RiskEngine call.
5. Add controlled counterfactuals from the same prestate: first remove the 30 direct SFPM mints as a group, then test the associated small swaps separately or in justified subsets. Keep all other transaction inputs fixed and report whether the event, accumulator state, solvency result, or transaction outcome changes. Do not claim an action was necessary without these comparisons.
6. Evaluate the S-1215 credited-share withdrawal reserve separately from the premium/RiskEngine path. Recompute its cap from exact-prestate tracker reads rather than treating replay-only cap inputs as receipt facts.
7. Report the evidence supporting and falsifying each candidate. Do not state net profit without valuing positions, liabilities, and close/exercise costs.

## Prompt for the next reviewer

> Independently analyze the source snapshot and raw evidence in this package. Do not assume any prior root-cause claim. First decode the receipt and compare it byte-for-byte with the Cast event. Then determine whether the candidate per-leg accumulator arithmetic is connected to the exact RiskEngine `shortPremium` through the deployed-source logic and exact prestate. Provide source paths/line numbers, raw inputs, intermediate calculations, and falsifying checks. If evidence is insufficient, state exactly which storage values, RPC trace, or counterfactual are missing. Propose and, if an archive RPC is supplied privately, implement only local fork tests; do not broadcast transactions. Keep S-1215, premium accounting, and profit/liability accounting separate.

## Source provenance noted for review

Sourcify records previously checked list PanopticPoolV2, SemiFungiblePositionManagerV3, and CollateralTrackerV2 as `Match`, and RiskEngineV2 as `Exact Match`; each deployment predates the target block. These records support source provenance, not transaction-level call-trace attribution. Recheck the records and source files independently if they affect the result.
