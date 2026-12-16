# 2023-11 — WECO Staking: `offsetPoints` (reward debt) is written in **two different units** — `_claimAndLock()` stores it un-magnified while `deposit()` immediately overwrites it **divided by `MAGNIFIER` (1e20)**; the next `deposit()` therefore pays the entire accumulated reward again: loop `deposit(1 ether, 0)` ~1,461× at 1 WECOIN cost each to pull ~624,898 WECOIN a time → 888,001,185 WECOIN

**Incident summary:** **`WECOStaking`** (`0xd672b766D66662F5C6fd798a999e1193a7945451`, Solidity v0.8.19) is a MasterChef-style single-asset pool where users stake **WECOIN** (`0x5d37ABAFd5498B0E7af753a2E83bd4F0335AA89F`, 18 dec) and earn WECOIN. Each user's "already-paid" checkpoint is `UserInfo.offsetPoints`; a claim pays `userStakingPower × accumulatedRewardsPerStakingPower − offsetPoints`, scaled by `MAGNIFIER = 1e20` (line 535). The two writers **disagree on units**: `_claimAndLock()` stores it un-magnified — `user.offsetPoints = accumulatedRewards` where `accumulatedRewards = userStakingPower * accumulatedRewardsPerStakingPower` (lines 864-870) — while `deposit()` immediately overwrites it magnified-down by `MAGNIFIER`: `user.offsetPoints = ((fullAmount + bonusStakingPower) * accumulatedRewardsPerStakingPower) / MAGNIFIER` (lines 600-603). Because `deposit()` calls `_claimAndLock()` **first** (line 559) and then rewrites `offsetPoints` with the ÷`MAGNIFIER` value, the reward-debt is left **1e20× too small** — the next deposit subtracts this near-zero debt and pays the entire accumulated reward **again**, even for adding 1 wei of stake.

Attack (BSC, fork block **33,549,937**, mid-November 2023, tx `0x2040a481c933b50ee31aba257c2041c48bb7a0b4bf4b4fad1ac165f19c4269e8`; attacker EOA `0xf5f21746ff9351f16a42fa272d7707cc35760e4b`, contract `0x76c8a674e814f5bd806fe6dd9975446a76056c1a`): deposit a large stake once, then call `deposit(1 ether, 0)` in a **tight loop** — each iteration costs **1 WECOIN** and pays back **~624,898 WECOIN**, repeating ~**1,461 times** until the contract's reward balance (whole ~912.8M WECOIN) is empty: PoC **+888,001,185.82 WECOIN** (~$18K in the live incident).

**Loss: ~$18K live; PoC drains 888,001,185 WECOIN.** Bug class: **broken reward accounting — `offsetPoints` (reward-debt) stored in two different units, reset ~1e20× too small on every deposit**.

| Field | Value |
|---|---|
| Date | mid-Nov 2023 (fork **33,549,937**) |
| Chain / block | BSC |
| Vulnerable contract | `WECOStaking` `0xd672b766D66662F5C6fd798a999e1193a7945451` (v0.8.19) |
| Reward token | `WECOIN` `0x5d37ABAFd5498B0E7af753a2E83bd4F0335AA89F` |
| Attacker | EOA `0xf5f21746…0e4b` / contract `0x76c8a674…6c1a` |
| Attack tx | `0x2040a481c933b50ee31aba257c2041c48bb7a0b4bf4b4fad1ac165f19c4269e8` |
| Loss | **+888,001,185.82 WECOIN (~$18K)** |
| Bug class | `offsetPoints` unit mismatch |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WECO_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WECO_exp" (rewrite)

`_claimAndLock` un-magnified vs `deposit` ÷1e20 → loop `deposit(1 ether, 0)` 1,461× → **+888,001,185 WECOIN**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-WECO_exp` forks BSC at block **33,549,937**:

- PoC: 1 WECOIN → ~624,898 WECOIN per iteration ×1,461; net **+888,001,185.82** (tx `0x2040a481…69e8`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/logic/reward-calculation`.
