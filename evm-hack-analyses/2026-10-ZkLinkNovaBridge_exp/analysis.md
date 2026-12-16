# 2026-10 — ZkLinkNovaBridge: zkLink Nova — Transient finalizeMessageHash Reused to Forge a Batch Root

**Incident summary:** zkLink Nova finalizes L2-to-L1 withdrawals by Merkle-proving them against l2LogsRootHashes for a batch. Only a gateway-authenticated message may call syncBatchRoot. The gateway accepts sendMessage from the Arbitrator. The Arbitrator accepts claimMessage from a whitelisted relayer. The relayer’s claim function is public. claimMessage sets transient claiming = 1, calls whatever address the relayer was given as the source message service, then tloads finalizeMessageHash and requires it to equal keccak256(gateway, value, calldata). A legitimate claim reaches receiveMessage, which tstores that hash. Neither claiming nor finalizeMessageHash is cleared, and the check does not require that receiveMessage ran in this invocation. The attacker calls the relayer once with a real Linea message-service claim. That populates the transient hash and forwards a genuine syncL2TxHash. The attacker calls the relayer again in the same transaction, passing EthereumGateway as the source service and sendMessage(syncBatchRoot) as the claim calldata. The leftover hash still matches the relayer’s expected tuple

**Loss: Reported about $783K across two exploit transactions. This PoC is the first transaction only. It delivers 22.431294525563808989 ETH plus eleven ERC-20 balances to 0xaCA0655a…5718 (output.txt:357–output.txt:379)..** Bug class: **vuln/bridge/replay · vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / attack block 26,294,188, fork 26,294,187 / 28 Oct 2026, 22:21:35 UTC |
| Chain / block | Ethereum (chainId 1) / attack block 26,294,188, fork 26,294,187 / 28 Oct 2026, 22:21:35 UTC |
| Vulnerable contract | Arbitrator proxy 0x1Ee09A2cAa0813A5183f90F5a6d0E4871f4C6002, implementation 0x7a0bb4805ecb7fd3c8dabbe4afa0e91cb1761e34 |
| Victim / pool | Amount |
| Attacker | 0xaCA0655a11200A80d33D0E48786317304cDE5718 (the recipient encoded in the withdrawal messages). Entry contract on the historical tx: 0xD5f162B68a0281686E8Dc76dB8d67d2f3E6Aff07. A second attacker address is named by SlowMist: 0xDAB137F390dF77caA97fd492540E973fd5e2F8c8. |
| Attack tx | 0x4f3c23e75b9134e8cae5a462550daad42fbbc19242567fcc34c0a035e297462c |
| Loss | Reported about $783K across two exploit transactions. This PoC is the first transaction only. It delivers 22.431294525563808989 ETH plus eleven ERC-20 balances to 0xaCA0655a…5718 (output.txt:357–output.txt:379). |
| Bug class | vuln/bridge/replay · vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-ZkLinkNovaBridge_exp/ZkLinkNovaBridge_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-ZkLinkNovaBridge_exp" (rewrite)

zkLink Nova finalizes L2-to-L1 withdrawals by Merkle-proving them against l2LogsRootHashes for a batch. Only a gateway-authenticated message may call syncBatchRoot. The gateway accepts sendMessage from the Arbitrator. The Arbitrator accepts claimMessage from a whitelisted relayer. The relayer’s claim function is public. claimMessage sets transient claiming = 1, calls whatever address the relayer was given as the source message service, then tloads finalizeMessageHash and requires it to equal keccak256(gateway, value, calldata). A legitimate claim reaches receiveMessage, which tstores that hash. Neither claiming nor finalizeMessageHash is cleared, and the check does not require that receiveMessage ran in this invocation. The attacker calls the relayer once with a real Linea message-service claim. That populates the transient hash and forwards a genuine syncL2TxHash. The attacker calls the relayer again in the same transaction, passing EthereumGateway as the source service and sendMessage(syncBatchRoot) as the claim calldata. The leftover hash still matches the relayer’s expected tuple

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-ZkLinkNovaBridge_exp`: loss Reported about $783K across two exploit transactions. This PoC is the first transaction only. It delivers 22.431294525563808989 ETH plus eleven ERC-20 balances to 0xaCA0655a…5718 (output.txt:357–output.txt:379).; date Ethereum (chainId 1) / attack block 26,294,188, fork 26,294,187 / 28 Oct 2026, 22:21:35 UTC.
- Registry classes: `vuln/bridge/replay · vuln/bridge/missing-validation · vuln/logic/incorrect-state-transition`.
