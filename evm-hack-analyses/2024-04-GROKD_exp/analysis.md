# 2024-04 — GROKD staking (BSC): two functions have **no access control** — `updatePool(pid, PoolInfo)` lets anyone overwrite `startBlock`/`endBlock`/`rewardPerBlock`, and `depositFromIDO(to, amount)` lets anyone register an arbitrary stake — set `rewardPerBlock = 48M ether` and stake 71 LP: `pending()` = 1,337,275 GROKD against a contract holding 1,346,595 → drain the reward pool, sell: 129.8 BNB

**Incident summary:** The GROKD project ran a MasterChef-style staking/IDO contract behind an ERC-1967 proxy — its `LiquiditySharePool` (`0x31d3231cDa62C0b7989b488cA747245676a32D81`, Solidity v0.8.21, optimizer 200 runs), which receives the **GROKD** token's 3.5% sell-fee revenue (buyFee = sellFee = 35/1000, contracts_GROKD_GrokDToken.sol:48-49; `process()` forwards a share to the pool via `IFund(...).fund{value: rewardAmount}()`, 101-126) and distributes it to LP stakers. Two functions had **no access control**: (1) **`updatePool(uint256 pid, PoolInfo)`** lets the caller overwrite a pool's `startBlock`, `endBlock` and `rewardPerBlock` — the attacker set `rewardPerBlock = 48,000,000 ether` and `endBlock = block.number + 100,000,000`; (2) **`depositFromIDO(address to, uint256 amount)`**, meant to credit IDO participants, let the attacker register an arbitrary stake (`userInfo[attacker].amount`) for themselves. Combined: register a stake, crank the emission rate, roll one block, call `reward()`.

Attack (BSC, block **37,622,476**, ~**Apr 2024**, txs `0x383dbb44a91687b2b9bbd8b6779957a198d114f24af662776f384569b84fc549` and `0x8293946b5c88c4a21250ca6dc93c6d1a695fb5d067bb2d4aed0a11bd5af1fb32`; GROKD token `0xa4133feD73Ea3361f2f928f98313b1e1e5049612`, v0.8.20; GROKD/WBNB pair `0x8AF65d9114DfcCd050e7352D77eeC98f40c42CFD`, credit hipalex921):
1. buys a tiny real stake (≈71 LP tokens for 2.5 BNB so `userInfo.amount > 0`) and calls `depositFromIDO(attacker, amount)`;
2. overwrites the pool via `updatePool`: `rewardPerBlock = 48,000,000 ether`, `endBlock = block.number + 100,000,000`;
3. `pending()` computes **1,337,275 GROKD** owed against the contract's **1,346,595 GROKD** of accumulated fee revenue — payout drains essentially the whole reward balance;
4. receives **668,637 GROKD** (rest lost to the token's transfer fee/self-buffer), sells into the GROKD/WBNB pair: **~129.8 BNB** in this fork (~$72.7K); the live attack across two txs netted **~150 BNB (~$84K)**.

**Loss: ~129.8 BNB (PoC); ~150 BNB live.** Bug class: **missing access control on privileged reward-config + stake-registration functions (`updatePool`, `depositFromIDO`)**.

| Field | Value |
|---|---|
| Date | ~Apr 2024 (block **37,622,476**) |
| Chain / block | BSC |
| Vulnerable contract | `LiquiditySharePool` proxy `0x31d3231cDa62C0b7989b488cA747245676a32D81` (v0.8.21) |
| Reward asset | GROKD `0xa4133feD73Ea3361f2f928f98313b1e1e5049612` |
| Victim pool | GROKD/WBNB pair `0x8AF65d9114DfcCd050e7352D77eeC98f40c42CFD` |
| Attack tx | `0x383dbb44…c549`, `0x8293946b…1fb32` |
| Loss | **+129.8 BNB (PoC)** |
| Bug class | Public `updatePool` + `depositFromIDO` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GROKD_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (hipalex921)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GROKD_exp" (rewrite)

Public `depositFromIDO` + `updatePool(48M/block)` → `reward()` pays 668,637 GROKD → sell → **+129.8 BNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-GROKD_exp` forks BSC at block **37,622,476**:

- PoC: pending 1,337,275 GROKD vs balance 1,346,595; net **+129.805 BNB** (txs `0x383dbb44…`, `0x8293946b…`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/reward-calculation`.
