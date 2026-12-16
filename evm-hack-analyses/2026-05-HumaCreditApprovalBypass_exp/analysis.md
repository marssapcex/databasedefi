# 2026-05 — HumaCreditApprovalBypass: Huma Finance Exploit — Evaluation-Agent Approval Bypass via refreshAccount()

**Incident summary:** 1. Huma Finance runs on-chain credit pools where large credit lines are supposed to be gated behind a privileged off-chain underwriter, the Evaluation Agent (EA). Only the EA may call approveCredit(), which is the function that moves a line into the Approved state (contracts_BaseCreditPool.sol#L129-L150). 2. But two adjacent entry points are permissionless: requestCredit() (#L285-L299) lets anyone open a line in the Requested state with any creditLimit up to the pool's maxCreditLine, and refreshAccount() (#L267-L277) lets anyone "bring an account current" for an arbitrary borrower. 3. The fatal line lives inside _updateDueInfo(): when a billing period has elapsed and no payment was missed, it unconditionally executes cr.state = BS.CreditState.GoodStanding (#L855-L857) — it never checks that the line was ever EA-approved. 4. For a freshly-Requested line, dueDate == 0, so the fee manager's getDueInfo() returns periodsPassed = 1 on the very first call (contracts_BaseFeeManager.sol#L223-L233). That is enough to trip the GoodStanding promotion. A single refreshAccount() call thus turns a

**Loss: ~$101,390 — 82,315.571243 USDC + 19,074.730601 USDC.e drained from three Huma credit pools on Polygon.** Bug class: **vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / fork block 86,725,403 / May 2026 |
| Chain / block | Polygon (chainId 137) / fork block 86,725,403 / May 2026 |
| Vulnerable contract | Huma BaseCreditPool implementation 0x57107d02c2b70e09ad77240dbde7ad77fe91ea1c (a second, code-identical impl 0x2cffaaf7885530e1c5a9684ebbe397d6f1de48d8 backs one of the pools) |
| Victim / pool | Native-USDC pool (proxy 0x3EBc1f0644A69c565957EF7cEb5AEafE94Eb6FcE); USDC.e pool A 0x95533e56f397152B0013A39586bC97309e9A00a7; USDC.e pool B 0xe8926aDbFADb5DA91CD56A7d5aCC31AA3FDF47E5 |
| Attacker | 0x13B44e416e0f66359502E843AF2e1191f1260DaF |
| Attacker contract | 0x44d4a434ae1529106e4b801315e22721978022a3 |
| Attack tx | 0x7b8d641d76affcc029fd0e0f06ab81ad675b1da21ef79b82e1343016040ba359 |
| Loss | ~$101,390 — 82,315.571243 USDC + 19,074.730601 USDC.e drained from three Huma credit pools on Polygon |
| Bug class | vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-HumaCreditApprovalBypass_exp/HumaCreditApprovalBypass_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-HumaCreditApprovalBypass_exp" (rewrite)

1. Huma Finance runs on-chain credit pools where large credit lines are supposed to be gated behind a privileged off-chain underwriter, the Evaluation Agent (EA). Only the EA may call approveCredit(), which is the function that moves a line into the Approved state (contracts_BaseCreditPool.sol#L129-L150). 2. But two adjacent entry points are permissionless: requestCredit() (#L285-L299) lets anyone open a line in the Requested state with any creditLimit up to the pool's maxCreditLine, and refreshAccount() (#L267-L277) lets anyone "bring an account current" for an arbitrary borrower. 3. The fatal line lives inside _updateDueInfo(): when a billing period has elapsed and no payment was missed, it unconditionally executes cr.state = BS.CreditState.GoodStanding (#L855-L857) — it never checks that the line was ever EA-approved. 4. For a freshly-Requested line, dueDate == 0, so the fee manager's getDueInfo() returns periodsPassed = 1 on the very first call (contracts_BaseFeeManager.sol#L223-L233). That is enough to trip the GoodStanding promotion. A single refreshAccount() call thus turns a

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-HumaCreditApprovalBypass_exp`: loss ~$101,390 — 82,315.571243 USDC + 19,074.730601 USDC.e drained from three Huma credit pools on Polygon; date Polygon (chainId 137) / fork block 86,725,403 / May 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
