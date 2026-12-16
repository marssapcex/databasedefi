# 2022-11 — sDAO: a permissionless `withdrawTeam()` wipes the contract's LP divisor while a 7% transfer hook pumps `totalStakeReward`, so `getReward()` mints 3.7M SDAO from a ~199 SDAO pool — 13,162 USDT out

**Incident summary:** **`sDAO`** `0x6666625Ab26131B490E7015333F97306F05Bf816` (Solidity v0.8.10, optimizer 200) bolts a "stake the LP token, earn SDAO rewards" feature onto an ERC-20, with **two independently attacker-controlled inputs and zero protection**:
1. **the numerator** — `totalStakeReward` — is incremented by a **7%-on-transfer hook** that fires every time SDAO is sent *to the LP pair*; anyone can pump it by transferring SDAO into the pool;
2. **the divisor** — `LPInstance.balanceOf(address(this))`, the LP the sDAO contract custodies — is read **live** in `getPerTokenReward()`; anyone can shrink it: **`withdrawTeam()` is permissionless** and sweeps the contract's *entire* token balance — including all staked LP — to the TEAM address.

The per-token reward index is `Δ(totalStakeReward) · 1e18 / LP_balance`. By (a) staking a chunk of LP, (b) snapshotting the baseline via the `updateReward` modifier, (c) inflating `totalStakeReward` with a 7%-hook transfer, (d) calling `withdrawTeam` to wipe the contract's LP balance, then (e) re-donating a **dust** amount of LP so the divisor is **0.013** instead of ~1,894, the attacker makes `getReward()` mint:

```
241.98 LP_staked × 198.69 SDAO_delta / 0.013 LP_divisor = 3,698,480 SDAO
```

— inflating a legitimate ~199-SDAO reward pool into **3.7 million SDAO**, dumped into the **sDAO/USDT PancakeSwap pair** `0x333896437125fF680f146f18c8A164Be831C4C71` for **13,662 USDT**. Bootstrapped from a **500-USDT DODO flash loan** (`DPPOracle` `0x26d0c625e5F5D6de034495fbDe1F6e9377185618`).

Registry: BSC, block **23,241,440**, 21 November 2022, tx `0xb3ac111d294ea9dedfd99349304a9606df0b572d05da8cedf47ba169d10791ed`. **Loss: ~13,162 USDT profit to the attacker** (final balance 13,661.9 USDT minus the 500 USDT principal) — the SDAO/USDT pool drained of ~13,662 USDT of real liquidity. Bug class: **broken staking-reward accounting — flash-manipulable reward divisor + attacker-controllable `totalStakeReward` numerator**.

| Field | Value |
|---|---|
| Date | 21 November 2022 (block **23,241,440**) |
| Chain / block | BSC |
| Vulnerable contract | `sDAO` `0x6666625Ab26131B490E7015333F97306F05Bf816` (v0.8.10, optimizer 200) — permissionless `withdrawTeam()`, 7% `totalStakeReward` hook |
| Victim pool | PancakeSwap sDAO/USDT pair `0x333896437125fF680f146f18c8A164Be831C4C71` (pair v0.5.16) |
| Flash-loan source | DODO `DPPOracle` `0x26d0c625e5F5D6de034495fbDe1F6e9377185618` |
| Attacker tx | `0xb3ac111d294ea9dedfd99349304a9606df0b572d05da8cedf47ba169d10791ed` |
| Loss | **~13,162 USDT** net (≈13,662 USDT drained) |
| Bug class | Broken staking-reward accounting — manipulable divisor + controllable numerator |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SDAO_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SDAO_exp" (rewrite)

`sDAO` attaches an LP-staking reward module to an ERC-20. The reward math has two attacker-controlled inputs: the numerator `totalStakeReward` is incremented by a **7%-on-transfer hook** every time SDAO is sent to the LP pair (anyone can pump it), and the divisor `LPInstance.balanceOf(address(this))` is read **live** in `getPerTokenReward()` — and anyone can shrink it because **`withdrawTeam()` is permissionless** and sweeps the contract's entire token balance (including all staked LP) to the TEAM address.

Sequence: stake LP → snapshot via `updateReward` → inflate `totalStakeReward` with a 7%-hook transfer → `withdrawTeam()` wipes the LP divisor → re-donate a dust amount of LP (divisor 0.013 instead of ~1,894) → `getReward()` mints `241.98 × 198.69 / 0.013 = 3,698,480 SDAO` → dump into the sDAO/USDT pair for **13,662 USDT**, repay the 500-USDT DODO flash loan, keep **~13,162 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-SDAO_exp` forks BSC at block **23,241,440**:

- PoC: 500 USDT DODO flash loan → stake LP → pump `totalStakeReward` → `withdrawTeam()` → dust LP re-donation → `getReward()` **3,698,480 SDAO** → sell → **13,661.9 USDT** final (≈**13,162 USDT** net) (tx `0xb3ac111d…91ed`).
- Registry notes: `sDAO` v0.8.10 optimizer 200, pair v0.5.16; bug class "broken staking-reward accounting — flash-manipulable reward divisor + attacker-controllable `totalStakeReward` numerator".
