# 2023-05 — SNK Miner: the referral ("community") reward multiplies the accrued per-token rate delta by the **instantaneous** `_getMyChildersBalanceOf(parent)` — flash-stake fresh child capital under parents with a 20-day stale snapshot, call `getReward()`, and each child earns 45% of 20 days of rewards in microseconds: 9,845.81 SNK net (~24,008 BUSD, ≈9.7× inflation)

**Incident summary:** **`SNKMiner`** (`0xA3f5ea945c4970f48E322f1e70F4CC08e70039ee`, Solidity v0.5.17, optimizer 200 runs) is a Synthetix-style staking farm with a multi-level referral ("community") bonus. A parent's **dynamic** reward is `_getMyChildersBalanceOf(parent) × (rewardPerToken() − userRewardPerTokenPaid[parent]) × 45%`. The `rewardPerToken − paid` delta accrues over time (normalized by `totalSupply`), but it is then multiplied by the **instantaneous, freshly-read sum of every child's staked balance** — not by an *accrued, snapshotted* stake, and with no lower bound on how recently a child deposited. So a 20-day-old stale parent snapshot meets fresh child capital.

Attack (BSC, block **27,784,455**, ~May 2023, txs `0xace112925935335d0d7460a2470a612494f910467e263c7ff477221deee90a2c` and `0x7394f2520ff4e913321dd78f67dd84483e396eb7a25cbb02e06fe875fc47013a`; SNK/BUSD pair `0x7957096Bd7324357172B765C4b0996Bb164ebfd4` flash; reward token `SNKToken` `0x05e2899179003d7c328de3C224e9dF2827406509`; invite registry `0xCDe4E0d76ACAa3241Cc52bf23f9c5ACbfeB71a51`):
1. sets up **10 parent accounts** with tiny stale `userRewardPerTokenPaid` snapshots from 20 days ago (large delta);
2. **flash-borrows a huge SNK amount** and freshly stakes it under brand-new **child** accounts bound to those parents;
3. immediately calls each parent's **`getReward()`** — pays `45% × (huge fresh child balance) × (20-day delta)` though the child capital was staked microseconds ago;
4. withdraws the children's stake, repays the flash loan.

Result: **17,845.81 SNK** minted across 10 sock-puppet accounts; **9,845.81 SNK retained ≈ 24,007.99 BUSD**, vs 1,016.48 SNK ≈ 2,747 BUSD for the same capital legitimately — an **≈9.7× inflation (~8.7× in BUSD)**.

**Loss: 9,845.81 SNK net ≈ 24,008 BUSD (17,845.81 SNK minted).** Bug class: **reward-accounting flaw — referral reward multiplies a per-token rate by the full instantaneous sum of children's balances, with no time-lock/staleness guard on the snapshot**.

| Field | Value |
|---|---|
| Date | ~May 2023 (fork block **27,784,455**) |
| Chain / block | BSC |
| Vulnerable contract | `SNKMiner` `0xA3f5ea945c4970f48E322f1e70F4CC08e70039ee` (v0.5.17) |
| Reward token | `SNKToken` `0x05e2899179003d7c328de3C224e9dF2827406509` |
| Flash source | SNK/BUSD pair `0x7957096Bd7324357172B765C4b0996Bb164ebfd4` |
| Attack txs | `0xace112925935335d0d7460a2470a612494f910467e263c7ff477221deee90a2c`, `0x7394f2520ff4e913321dd78f67dd84483e396eb7a25cbb02e06fe875fc47013a` |
| Loss | **9,845.81 SNK ≈ 24,008 BUSD** |
| Bug class | JIT child-staking inflates referral rewards |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SNK_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SNK_exp" (rewrite)

Parent reward = `childBalance × rateDelta × 45%`, and `childBalance` is read live. 10 stale parents + flash-staked fresh children → `getReward()` pays 20 days of rate on brand-new capital → **9,845.81 SNK** net.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-SNK_exp` forks BSC at block **27,784,455**:

- PoC: flash SNK stake as children → parents' `getReward()` → 17,845.81 SNK minted → **9,845.81 SNK ≈ 24,007.99 BUSD**.
- Registry notes: SNKMiner v0.5.17; classes `vuln/logic/reward-calculation · vuln/logic/incorrect-order-of-operations · vuln/logic/state-update`.
