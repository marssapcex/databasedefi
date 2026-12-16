# 2026-04 — SubQuerySettings: SubQuery (SQT) Exploit — Unprotected Settings.setBatchAddress() Role Hijack

**Incident summary:** 1. SubQuery routes every privileged-role lookup through a single Settings registry. The Staking contract decides "who is allowed to call me" by reading settings.getContractAddress(StakingManager) and settings.getContractAddress(RewardsDistributor) at call time (contracts_Staking.sol:190-193, :518-519, :459). 2. The deployed Settings implementation 0xf282737992… exposes setBatchAddress(SQContracts[] sq, address[] newAddresses) without an owner/admin guard. In the trace the attacker's helper — an ordinary contract, not the owner — calls setBatchAddress([2,8], …) and it succeeds, overwriting the StakingManager (enum 2) and RewardsDistributor (enum 8) slots with the helper's own address (output.txt:1616-1622). 3. Now masquerading as RewardsDistributor, the helper calls Staking.unbondCommission(helper, 218.29M SQT) (contracts_Staking.sol:518-524). This passes the msg.sender == RewardsDistributor check and queues a full-balance commission-unbond request with startTime = block.timestamp (output.txt:1623-1646). 4. Still in the same block, masquerading as StakingManager, the helper calls Stak

**Loss: 218,070,478.035174175990999309 SQT (~218.07M SQT) transferred to the attacker, plus a 0.1% unbond fee of ~218,288.77 SQT to treasury — the entire SQT balance of the Staking proxy (output.txt:1564-1565, output.txt:1727).** Bug class: **vuln/access-control/missing-modifier · vuln/access-control/centralization**.

| Field | Value |
|---|---|
| Date | Base (chainId 8453) / fork block 44,590,468 / April 2026 |
| Chain / block | Base (chainId 8453) / fork block 44,590,468 / April 2026 |
| Vulnerable contract | SubQuery Settings — live implementation 0xf282737992Da4217bf5f8B6AE621181e84d7d3b9, reached through Settings proxy 0x1d1e8C85A2C99575fCb95903C9aD9Ae2aDEA54fc |
| Victim / pool | SubQuery Staking proxy 0x7A68b10EB116a8b71A9b6f77B32B47EB591B6Ded (held the drained SQT), Staking impl 0xf6C913C506881D7EB37Ce52af4Dc8E59FD61694d |
| Attacker | 0x910175f3fee798ADD5faBD3e9cbB63D0a785482C |
| Attacker contract | 0xF5D3C18416f364342d8AaD69AFC13e490d05a7af (real on-chain helper; the PoC re-deploys an equivalent helper at 0x5615dEB7… under Foundry) |
| Attack tx | 0xd063b3848a6b8c67f46990ab166665d454147855819acb60c083c0aea0180b2d |
| Loss | 218,070,478.035174175990999309 SQT (~218.07M SQT) transferred to the attacker, plus a 0.1% unbond fee of ~218,288.77 SQT to treasury — the entire SQT balance of the Staking proxy (output.txt:1564-1565, output.txt:1727) |
| Bug class | vuln/access-control/missing-modifier · vuln/access-control/centralization |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-SubQuerySettings_exp/SubQuerySettings_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-SubQuerySettings_exp" (rewrite)

1. SubQuery routes every privileged-role lookup through a single Settings registry. The Staking contract decides "who is allowed to call me" by reading settings.getContractAddress(StakingManager) and settings.getContractAddress(RewardsDistributor) at call time (contracts_Staking.sol:190-193, :518-519, :459). 2. The deployed Settings implementation 0xf282737992… exposes setBatchAddress(SQContracts[] sq, address[] newAddresses) without an owner/admin guard. In the trace the attacker's helper — an ordinary contract, not the owner — calls setBatchAddress([2,8], …) and it succeeds, overwriting the StakingManager (enum 2) and RewardsDistributor (enum 8) slots with the helper's own address (output.txt:1616-1622). 3. Now masquerading as RewardsDistributor, the helper calls Staking.unbondCommission(helper, 218.29M SQT) (contracts_Staking.sol:518-524). This passes the msg.sender == RewardsDistributor check and queues a full-balance commission-unbond request with startTime = block.timestamp (output.txt:1623-1646). 4. Still in the same block, masquerading as StakingManager, the helper calls Stak

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-SubQuerySettings_exp`: loss 218,070,478.035174175990999309 SQT (~218.07M SQT) transferred to the attacker, plus a 0.1% unbond fee of ~218,288.77 SQT to treasury — the entire SQT balance of the Staking proxy (output.txt:1564-1565, output.txt:1727); date Base (chainId 8453) / fork block 44,590,468 / April 2026.
- Registry classes: `vuln/access-control/missing-modifier · vuln/access-control/centralization`.
