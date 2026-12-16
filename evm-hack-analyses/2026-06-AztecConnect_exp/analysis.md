# 2026-06 — AztecConnect: Aztec Connect (V3) Exploit — numRealTxs proof-vs-settlement coverage mismatch

**Incident summary:** 1. RollupProcessorV3.decodeProof() (Decoder.sol:281) computes the publicInputsHash by SHA256-hashing the transaction data in full inner-rollup chunks. The number of non-empty chunks is ceil(numRealTxs / numTxsPerInnerRollup) (Decoder.sol:461-463). 2. In every attack rollup the header carries rollupSize = 1024, numRollupTxs = 32 (so numTxsPerInnerRollup = 1024/32 = 32) and numRealTxs = 1 (output.txt:1671; calldata fields verified below). With those values ceil(1/32) = 1 → the single non-empty inner rollup (32 slots) is hashed and proven, and all 32 slots' notes are minted into L2 state. 3. But processDepositsAndWithdrawals() settles exactly numRealTxs txs: end = proofDataPtr + numRealTxs * 256 (RollupProcessorV3.sol:1186). With numRealTxs = 1 the loop visits only slot 0. 4. The attacker places a real DEPOSIT of 908.99 ETH in slot 1. It is *proven* (its note is minted on L2) but its L1 validation —decreasePendingDepositBalance + the shield signature check at RollupProcessorV3.sol:1238-1245— is skipped because the settlement loop never reaches slot 1. Result: an unbacked L2 balance, cre

**Loss: ~$2.19M total drained from the dormant Aztec Connect privacy bridge. This PoC reproduces the 908.987304627963496632 ETH leg (output.txt:1670); ~908.99 ETH was withdrawn to the attacker EOA (output.txt:3330). The full inc.** Bug class: **vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork pinned at 25,300,000 (output.txt:1690) / Jun 14, 2026 |
| Chain / block | Ethereum mainnet / fork pinned at 25,300,000 (output.txt:1690) / Jun 14, 2026 |
| Vulnerable contract | Aztec Connect RollupProcessorV3 (deprecated impl 0x7d657dDcf7E2a5fD118dc8a6ddc3DC308adC2728) behind TransparentUpgradeableProxy 0xFF1F2B4ADb9dF6FC8eAFecDcbF96A2B351680455. Bug lives in core/Decoder.sol + core/processors/RollupProcessorV3.sol. |
| Victim / pool | The RollupProcessorV3 proxy itself (0xFF1F2B…) — it custodies all bridged L1 funds. ETH balance before attack: 908.987304627963496632 (output.txt:1670); after: 0 (output.txt:1686). |
| Attacker | 0x0F18D8b44a740272f0be4d08338d2b165b7EdD17 (funded via Tornado Cash) |
| Attack tx | 0x074ec9317d8336db37e8c348fbdd7515573ff4088239c77ab429f522509aeeb1 (block 25,315,715) |
| Loss | ~$2.19M total drained from the dormant Aztec Connect privacy bridge. This PoC reproduces the 908.987304627963496632 ETH leg (output.txt:1670); ~908.99 ETH was withdrawn to the attacker EOA (output.txt:3330). The full incident also drained 270.5K DAI, 167.9 wstETH, plus yvDAI / yvWETH / LUSD / yvLUSD. |
| Bug class | vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-AztecConnect_exp/AztecConnect_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-AztecConnect_exp" (rewrite)

1. RollupProcessorV3.decodeProof() (Decoder.sol:281) computes the publicInputsHash by SHA256-hashing the transaction data in full inner-rollup chunks. The number of non-empty chunks is ceil(numRealTxs / numTxsPerInnerRollup) (Decoder.sol:461-463). 2. In every attack rollup the header carries rollupSize = 1024, numRollupTxs = 32 (so numTxsPerInnerRollup = 1024/32 = 32) and numRealTxs = 1 (output.txt:1671; calldata fields verified below). With those values ceil(1/32) = 1 → the single non-empty inner rollup (32 slots) is hashed and proven, and all 32 slots' notes are minted into L2 state. 3. But processDepositsAndWithdrawals() settles exactly numRealTxs txs: end = proofDataPtr + numRealTxs * 256 (RollupProcessorV3.sol:1186). With numRealTxs = 1 the loop visits only slot 0. 4. The attacker places a real DEPOSIT of 908.99 ETH in slot 1. It is *proven* (its note is minted on L2) but its L1 validation —decreasePendingDepositBalance + the shield signature check at RollupProcessorV3.sol:1238-1245— is skipped because the settlement loop never reaches slot 1. Result: an unbacked L2 balance, cre

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-AztecConnect_exp`: loss ~$2.19M total drained from the dormant Aztec Connect privacy bridge. This PoC reproduces the 908.987304627963496632 ETH leg (output.txt:1670); ~908.99 ETH was withdrawn to the attacker EOA (output.txt:3330). The full incident also drained 270.5K DAI, 167.9 wstETH, plus yvDAI / yvWETH / LUSD / yvLUSD.; date Ethereum mainnet / fork pinned at 25,300,000 (output.txt:1690) / Jun 14, 2026.
- Registry classes: `vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth`.
