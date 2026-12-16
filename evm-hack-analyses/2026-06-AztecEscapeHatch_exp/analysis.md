# 2026-06 — AztecEscapeHatch: Aztec V1 Escape-Hatch Exploit — Unbacked Withdrawals via Verifier-Trusted Rollup Proofs

**Incident summary:** 1. The Aztec V1 rollup exposes escapeHatch(bytes proofData, bytes signatures, bytes viewingKeys) (contracts_RollupProcessor.sol:347-356) — a permissionless exit path. Unlike processRollup(...), which requires a registered rollupProviders[provider] and a provider signature, escapeHatch requires only that the escape-hatch block window is open and forwards straight to processRollupProof. 2. processRollupProof does exactly two things (:390-397): it calls verifyProofAndUpdateState(proofData) (which hands the proof to the TurboVerifier and, on success, overwrites the on-chain dataRoot/nullRoot/rootRoot), then calls processDepositsAndWithdrawals(proofData, numTxs, signatures), which walks the proof's inner transactions and pays out every publicOutput field as a withdrawal. 3. The withdraw(...) helper (:647-662) sends withdrawValue to the proof-encoded outputOwner — ETH via a raw call, ERC20 via transfer — and then merely increments totalWithdrawn[assetId]. There is no on-chain check that the withdrawal is matched by a real deposit or by a note that genuinely existed in the previous data tre

**Loss: ~$2.2M — 1,158 ETH + 150,000 DAI + 0.46963295 renBTC drained from the Aztec V1 rollup's pooled balances. renBTC tx 0x9e1d6ab7…, ETH tx 0xab306cd2…, DAI tx 0x5c196c37….** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/bridge/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / blocks 25,339,093 (ETH), 25,339,168 (DAI), 25,339,171 (renBTC) / Jun 2026 |
| Chain / block | Ethereum mainnet / blocks 25,339,093 (ETH), 25,339,168 (DAI), 25,339,171 (renBTC) / Jun 2026 |
| Vulnerable contract | RollupProcessor — 0x737901bea3eeb88459df9ef1BE8fF3Ae1B42A2ba |
| Victim / pool | The rollup contract's own pooled deposits (ETH held directly; DAI 0x6B17…1d0F; renBTC 0xEB4C…b27D) |
| Attacker | 0x6952d9246e9aFE8B887B2877225163436F78E97F |
| Attacker contract | none — the attacker EOA calls escapeHatch(...) directly |
| Attack tx | renBTC 0x9e1d6ab7c20ae235409d7dd3a9cd47c04f07293585b3498b8beed82d6f6b03ca (+ ETH / DAI txs above) |
| Loss | ~$2.2M — 1,158 ETH + 150,000 DAI + 0.46963295 renBTC drained from the Aztec V1 rollup's pooled balances. renBTC tx 0x9e1d6ab7…, ETH tx 0xab306cd2…, DAI tx 0x5c196c37… |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/bridge/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-AztecEscapeHatch_exp/AztecEscapeHatch_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-AztecEscapeHatch_exp" (rewrite)

1. The Aztec V1 rollup exposes escapeHatch(bytes proofData, bytes signatures, bytes viewingKeys) (contracts_RollupProcessor.sol:347-356) — a permissionless exit path. Unlike processRollup(...), which requires a registered rollupProviders[provider] and a provider signature, escapeHatch requires only that the escape-hatch block window is open and forwards straight to processRollupProof. 2. processRollupProof does exactly two things (:390-397): it calls verifyProofAndUpdateState(proofData) (which hands the proof to the TurboVerifier and, on success, overwrites the on-chain dataRoot/nullRoot/rootRoot), then calls processDepositsAndWithdrawals(proofData, numTxs, signatures), which walks the proof's inner transactions and pays out every publicOutput field as a withdrawal. 3. The withdraw(...) helper (:647-662) sends withdrawValue to the proof-encoded outputOwner — ETH via a raw call, ERC20 via transfer — and then merely increments totalWithdrawn[assetId]. There is no on-chain check that the withdrawal is matched by a real deposit or by a note that genuinely existed in the previous data tre

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-AztecEscapeHatch_exp`: loss ~$2.2M — 1,158 ETH + 150,000 DAI + 0.46963295 renBTC drained from the Aztec V1 rollup's pooled balances. renBTC tx 0x9e1d6ab7…, ETH tx 0xab306cd2…, DAI tx 0x5c196c37…; date Ethereum mainnet / blocks 25,339,093 (ETH), 25,339,168 (DAI), 25,339,171 (renBTC) / Jun 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/bridge/missing-validation`.
