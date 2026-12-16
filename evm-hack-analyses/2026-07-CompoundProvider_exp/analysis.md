# 2026-07 — CompoundProvider: BarnBridge SMART Yield — Governance Capture of an Abandoned DAO → Controller Swap → Approval Drain

**Incident summary:** The money left through the front door of the DAO. This was not a Solidity bug in the drain path — it was a governance takeover of an abandoned protocol. The whole attack is the *access acquisition*; the drain is a formality that follows once the attacker owns the vault's controller. Capture economics: ~$2,243 of BOND bought → $774,943 drained from proposal 14 alone — a ~345x return. A dormant protocol that still holds live token approvals and live admin power is not retired; it is a bug bounty with no expiration date. Read live from the Governance/Barn at the time of the attack: The two load-bearing facts, straight from the source: That asymmetry — quorum on raw stake, votes on multiplied stake — is the root cause, and it is catastrophic once participation drains away from an abandoned DAO. - Attacker #1 bought 32,795 BOND, staked 32,000 with a near-max lock. balanceAtTs at the #14 snapshot = 32,000 raw BOND; votingPowerAtTs = 63,824.17 (≈1.99x). Quorum for #14 = 58,404.32 (40% of the 146,010.80 BOND staked at snapshot). So the attacker's *raw stake alone was below quorum*, but the l

**Loss: 776,575.547933 USDC (drain #1 774,943.379409 + drain #2 1,632.168524).** Bug class: **vuln/governance/quorum-manipulation · vuln/governance/vote-weight-vs-quorum-asymmetry · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/leftover-approvals**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25535096 (pre-execute) / 2026-07-15 |
| Chain / block | Ethereum mainnet / fork 25535096 (pre-execute) / 2026-07-15 |
| Vulnerable contract | BarnBridge CompoundProvider 0xdaa037… (Controller swap) |
| Victim / pool | 0x0391D2021f89DC339F60Fff84546EA23E337750f (10,000,000 supply) |
| Attacker | 0x66c6f3b4B4b458e6d764759Ecf122484ebEf7580 (admin = attacker #1) |
| Loss | 776,575.547933 USDC (drain #1 774,943.379409 + drain #2 1,632.168524) |
| Bug class | vuln/governance/quorum-manipulation · vuln/governance/vote-weight-vs-quorum-asymmetry · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/leftover-approvals |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-CompoundProvider_exp/CompoundProvider_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-CompoundProvider_exp" (rewrite)

The money left through the front door of the DAO. This was not a Solidity bug in the drain path — it was a governance takeover of an abandoned protocol. The whole attack is the *access acquisition*; the drain is a formality that follows once the attacker owns the vault's controller. Capture economics: ~$2,243 of BOND bought → $774,943 drained from proposal 14 alone — a ~345x return. A dormant protocol that still holds live token approvals and live admin power is not retired; it is a bug bounty with no expiration date. Read live from the Governance/Barn at the time of the attack: The two load-bearing facts, straight from the source: That asymmetry — quorum on raw stake, votes on multiplied stake — is the root cause, and it is catastrophic once participation drains away from an abandoned DAO. - Attacker #1 bought 32,795 BOND, staked 32,000 with a near-max lock. balanceAtTs at the #14 snapshot = 32,000 raw BOND; votingPowerAtTs = 63,824.17 (≈1.99x). Quorum for #14 = 58,404.32 (40% of the 146,010.80 BOND staked at snapshot). So the attacker's *raw stake alone was below quorum*, but the l

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-CompoundProvider_exp`: loss 776,575.547933 USDC (drain #1 774,943.379409 + drain #2 1,632.168524); date Ethereum mainnet / fork 25535096 (pre-execute) / 2026-07-15.
- Registry classes: `vuln/governance/quorum-manipulation · vuln/governance/vote-weight-vs-quorum-asymmetry · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/leftover-approvals`.
