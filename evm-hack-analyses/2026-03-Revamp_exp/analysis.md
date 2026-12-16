# 2026-03 — Revamp: Revamp referral-reward drain — a self-referral that pays contributors out of existing pool BNB

**Incident summary:** Revamp is a "revamp" / contribution protocol on BSC. Anyone can pay a listing fee to register an ERC-20, after which users call revamp(token, tokenAmount, referral) to send native BNB in exchange for the listed token (which is burned/transferred to the contract). Each native contribution is split into fees (native, shareholding, referral) and a netValue that is added to a global dividend pool. The pool accrues "reward" to every contributor pro-rata to their totalContributed, capped at 2 × totalContributed per user. Users withdraw their principal plus accrued/capped reward via withdraw(). The flaw is twofold. First, listNewAsset performs no quality/liquidity check on the listed token — it only reads ERC-20 metadata (decimals(), name(), symbol()) and trusts a safeTransferFrom for the contribution. An attacker can therefore list a freshly minted token of zero value and "revamp" it. Second, the referral reward and the per-share reward pool are both funded out of msg.value of the *current* contribution, but pendingReward()'s cap is 2 × principal, which is independent of how the pool was f

**Loss: 2.99 BNB (3.2078 BNB was the contract's entire native balance; ~2.9898 BNB is net attacker profit after flash-loan repayment).** Bug class: **vuln/logic/reward-calculation · vuln/defi/flash-loan-attack · vuln/access-control/missing-validation**.

| Field | Value |
|---|---|
| Date | BNB Smart Chain / 87,423,340 / 2026-03 |
| Chain / block | BNB Smart Chain / 87,423,340 / 2026-03 |
| Vulnerable contract | Revamp — 0x46280C1A2e17CfC151f50a885363408368BB163A |
| Attacker | 0x42579d63bd5945fcfde5adff4edc40c34869914e |
| Attacker contract | 0x8b959ecdd652dee3272f1c9684dbf42ae671eb40 |
| Attack tx | 0xa0ff1de61793b0915038e644a2b45372be8d49e1060b6b2cd5e3482d7d4325ba |
| Loss | 2.99 BNB (3.2078 BNB was the contract's entire native balance; ~2.9898 BNB is net attacker profit after flash-loan repayment) |
| Bug class | vuln/logic/reward-calculation · vuln/defi/flash-loan-attack · vuln/access-control/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-Revamp_exp/Revamp_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-Revamp_exp" (rewrite)

Revamp is a "revamp" / contribution protocol on BSC. Anyone can pay a listing fee to register an ERC-20, after which users call revamp(token, tokenAmount, referral) to send native BNB in exchange for the listed token (which is burned/transferred to the contract). Each native contribution is split into fees (native, shareholding, referral) and a netValue that is added to a global dividend pool. The pool accrues "reward" to every contributor pro-rata to their totalContributed, capped at 2 × totalContributed per user. Users withdraw their principal plus accrued/capped reward via withdraw(). The flaw is twofold. First, listNewAsset performs no quality/liquidity check on the listed token — it only reads ERC-20 metadata (decimals(), name(), symbol()) and trusts a safeTransferFrom for the contribution. An attacker can therefore list a freshly minted token of zero value and "revamp" it. Second, the referral reward and the per-share reward pool are both funded out of msg.value of the *current* contribution, but pendingReward()'s cap is 2 × principal, which is independent of how the pool was f

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-Revamp_exp`: loss 2.99 BNB (3.2078 BNB was the contract's entire native balance; ~2.9898 BNB is net attacker profit after flash-loan repayment); date BNB Smart Chain / 87,423,340 / 2026-03.
- Registry classes: `vuln/logic/reward-calculation · vuln/defi/flash-loan-attack · vuln/access-control/missing-validation`.
