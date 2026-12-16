# 2025-08 — Grizzifi (BSC): reward eligibility is per-account with a **self-referral chain and unattached milestone counting** — a Sybil set of fresh addresses farms the milestone reward budget from the staking treasury: ~$61K on-chain (PoC +1,000 BSC-USD per round)

**Incident summary:** `Grizzifi` (`0x21ab8943380B752306aBF4D49C203B011A89266B`, BSC) is a staking pool with BSC-USD treasury (depositors' principal + milestone reward budget) that pays milestone rewards per invitee/referral chain. **The flaw: reward eligibility is keyed per account and the referral/milestone accounting can be self-fulfilled** — a Sybil chain of attacker-controlled addresses (fake account substitution) refers/joins under each other, claims the milestone rewards, and drains the reward budget and depositors' BSC-USD (reward-calculation / state-update). The minimal PoC nets **+1,000 BSC-USD** per round (600 → 1,600); the real attacker repeated/scaled the pattern for **~$61,000 USD on-chain (BSC-USD)**.

Attack (BSC, tx `0x36438165d701c883fd9a03631ee0cdeec35a138153720006ab59264db7e075c1`; attacker EOA `0xe2336b08a43f87a4ac8de7707ab7333ba4dbaf7c`, contract `0xEd35746F389177eCD52A16987b2aaC74AA0c1128`):
1. deploys/uses multiple attacker-controlled accounts in a referral chain;
2. each completes the staking/milestone conditions and claims the milestone reward from the pool's BSC-USD treasury;
3. repeats the pattern; net **+1,000 BSC-USD** per round in the PoC, **~$61K** on-chain.

**Loss: ~$61,000 (BSC-USD on-chain).** Bug class: **Sybil milestone-reward farming via self-referral chain**.

| Field | Value |
|---|---|
| Date | 2025-08 |
| Chain / block | BSC |
| Vulnerable contract | `Grizzifi` `0x21ab8943380B752306aBF4D49C203B011A89266B` |
| Attacker | EOA `0xe2336b08…af7c` / contract `0xEd35746F…1128` |
| Attack tx | `0x36438165d701c883fd9a03631ee0cdeec35a138153720006ab59264db7e075c1` |
| Loss | **~$61,000 (BSC-USD); PoC +1,000 per round** |
| Bug class | Sybil self-referral milestones |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-Grizzifi_exp/Grizzifi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Grizzifi_exp" (rewrite)

Sybil referral chain completes milestones → claims BSC-USD milestone rewards → +1,000 per round (PoC), ~$61K on-chain.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-Grizzifi_exp` forks BSC:

- PoC: 600 → 1,600 BSC-USD (per round); **~$61,000 on-chain** (tx `0x36438165…75c1`).
- Registry notes: classes `vuln/access-control/fake-account-substitution · vuln/logic/reward-calculation · vuln/logic/state-update`.
