# 2025-01 — LPMine (BSC): `extractReward(_tokenId)` computes the **combined** reward of both stake slots (`getCanClaimed`) but resets only the timestamp of the slot named — call `extractReward(1)` while staked in slot 2 and the `coarRewardTime` stays frozen — and the reward is valued from **live `balanceOf(pair)`**: donate 5M USDT to the pair to inflate ~2600×: 402.25M WTO (~$24K)

**Incident summary:** **`LPMine`** (`0x6BBeF6DF8db12667aE88519090984e4F871e5feb`, BSC, Solidity v0.8.12, optimizer 200) is a "stake-LP, earn-tokens" farm with a referral tree: `partakeAddLp` (275-318) adds user funds as liquidity to a token's PancakeSwap pair and records the LP; two slots — `wtoTokenId = 1` (WTO `0x692097F0D3Bd0dFBbbbb0EE35000729F05d598f5`) and `coarTokenId = 2` (ZF `0x259A9FB74d6A81eE9b3a3D4EC986F08fbb42121A`, pair `0xBE2F4D0C39416C7C4157eBFdccB65cc2FF5fb2C4`) — each with its own `LpAmount` and `RewardTime` in `PledgeInfo` (234-242). `extractReward(_tokenId)` (414-430) pays `getCanClaimed()` (446-468) = `(block.timestamp − lastRewardTime) × rewardRatePerSecond`. Two flaws compose: (1) **reward-time desync** — `getCanClaimed` computes the *combined* reward of **both** slots, yet `extractReward(_tokenId)` only resets the **one** timestamp matching `_tokenId`: stake in the coar slot, call `extractReward(1)` (the wto slot) — each call pays the coar slot's reward but only resets `wtoRewardTime`, never `coarRewardTime`, so `block.timestamp − coarRewardTime` stays frozen and every call re-pays the same reward (PoC loops up to **2,000** times); (2) **reward valued from live pool balances** — `getRemoveTokens()` (480-486) reads the instantaneous `balanceOf(pair)` of USDT, so a flash-loaned 5,000,000 USDT donation inflates the LP's apparent USD value ~2600× and the per-call reward to ~447,502 WTO.

Attack (BSC, block **45,583,892**, **2025-01-08**, txs add-LP `0x11c1ef2c61f5a2e41d570a1547d2d891bf916853ddd94e32097e86bcdd21cb4c` and claim-reward `0x00c5a772a58b117f142b2cbc8721b80d145ef7a910043ad08439863d0e78e300`; attacker test contract; "parent" recipient `0x114FAA79157c6Ba61818CE2A383841e56B20250B`; TenArmor credit):
1. two nested flash loans (DODO for the seed USDT, PancakeV3 for the **5,000,000 USDT** donation);
2. transfers the 5M USDT straight into the ZF/USDT pair before the loop, inflating the LP valuation;
3. stakes in the coar slot, then loops `extractReward(1)` ~2,000 times — draining the `TokenDistributor` reward pool `0x3200Be834b791D09017Bd924c71174e47959b087` of **≈402,251,181 WTO** (379.48M to attacker, 22.77M to a "parent");
4. sells the WTO + ZF back to USDT, repays both flash loans; net **+23,293.95 USDT (~$24K)**.

**Loss: ~$24K.** Bug class: **broken reward accounting — (1) reward-timestamp desynchronization across stake "slots" and (2) reward valuation read from live, flash-manipulable pool balances**.

| Field | Value |
|---|---|
| Date | 2025-01-08 (block **45,583,892**) |
| Chain / block | BSC |
| Vulnerable contract | `LPMine` `0x6BBeF6DF8db12667aE88519090984e4F871e5feb` (v0.8.12) |
| Reward pool | `TokenDistributor` `0x3200Be834b791D09017Bd924c71174e47959b087` |
| Reward token | WTO `0x692097F0D3Bd0dFBbbbb0EE35000729F05d598f5` |
| Staked LP token | ZF `0x259A9FB74d6A81eE9b3a3D4EC986F08fbb42121A`, pair `0xBE2F4D0C39416C7C4157eBFdccB65cc2FF5fb2C4` |
| Attack txs | add-LP `0x11c1ef2c…cb4c` · claim `0x00c5a772…e300` |
| Loss | **≈402.25M WTO / +23,293.95 USDT (~$24K)** |
| Bug class | Slot timestamp desync + pool-balance valuation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LPMine_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LPMine_exp" (rewrite)

Stake in slot 2, donate 5M USDT to pair, loop `extractReward(1)` ×2000 → `coarRewardTime` never resets → drain WTO pool.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-LPMine_exp` forks BSC at block **45,583,892**:

- PoC: ~2,000 claims; ≈402,251,181 WTO drained; **+23,293.95 USDT** (txs `0x11c1ef2c…`, `0x00c5a772…`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/oracle/price-manipulation`.
