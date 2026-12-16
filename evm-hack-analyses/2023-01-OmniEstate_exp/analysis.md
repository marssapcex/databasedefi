# 2023-01 — OmniEstate: `invest(end_date, qty)` accepts any `end_date`, so `0` leaves `end_staking == 0` (never locks) and `_Check_reward` keeps a stale contract-storage `total_percent` (6,000 ORT) — a 1-wei stake claims 6,000 ORT and withdraws in the same tx

**Incident summary:** **`OmniStakingPool`** (`0x6f40A3d0c89cFfdC8A1af212A019C220A295E9bB`, transparent proxy, impl `0x26bc12…`; Solidity v0.8.10+commit.fc410830, optimizer 999,999 runs) has `invest(end_date, qty_ort)` accepting **any** `end_date`, but only the four values `3, 6, 12, 24` actually set `duration[msg.sender]` and `end_staking[msg.sender]`. Any other `end_date` (the PoC uses **0**) leaves both mappings at default `0`, so **`end_staking == 0` and the lock never locks**. Worse, the reward is computed by `_Check_reward(duration, qty_ort)` which writes its intermediate result into a **contract storage variable `total_percent`** (not a local) and only *overwrites* it inside one of the four matched duration branches; for `duration == 0` no branch matches, so `total_percent` retains whatever the **previous** legitimate investor's call left in it. At the fork block that stale value happens to be **6,000 × 1e18 ORT** — so `invest(0, 1)` (staking **1 wei** of ORT) records `check_claim = 6,000 ORT`, and because `end_staking == 0`, `_withdraw`'s `block.timestamp >= end_staking` check passes immediately: `withdrawAndClaim(139)` in the same transaction pays out 6,000 ORT.

Attack (BSC, fork block **24,850,696**, Jan 2023; invest tx `0x49bed801b9a9432728b1939951acaa8f2e874453d39c7d881a62c2c157aa7613`, withdraw tx `0xa916674fb8203fac6d78f5f9afc604be468a514aa61ea36c6d6ef26ecfbd0e97`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`): the PoC seeds 1 WBNB and ends with **1.120132465266157761 WBNB** — a **+0.120132465266157761 WBNB (~0.12 BNB)** net profit just from a single iteration; the same primitive was looped to drain the pool's ORT in the live attack (tokens ORT `0x1d6432…`, v0.8.4, optimizer 999,999 runs).

**Loss: ORT minted to the attacker for free — PoC nets +0.120132 WBNB per iteration; looped to drain the pool's ORT reward reserve in the live attack.** Bug class: **stale non-local state in reward calc + missing `end_date` validation → reward minted on a 1-wei / 0-duration "stake", withdrawable immediately**.

| Field | Value |
|---|---|
| Date | Jan 2023 (fork block **24,850,696**) |
| Chain / block | BSC |
| Vulnerable contract | `OmniStakingPool` proxy `0x6f40A3d0c89cFfdC8A1af212A019C220A295E9bB` (impl `0x26bc12…`, v0.8.10, opt 999,999) |
| Victim pool | `OmniStakingPool` ORT reward reserve (`rewardToken.mint` sink) |
| Attacker | PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack txs | invest `0x49bed801b9a9432728b1939951acaa8f2e874453d39c7d881a62c2c157aa7613`; withdraw `0xa916674fb8203fac6d78f5f9afc604be468a514aa61ea36c6d6ef26ecfbd0e97` |
| Loss | **+0.120132 WBNB per iteration (free ORT mint)** |
| Bug class | Stale storage `total_percent` + missing `end_date` validation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OmniEstate_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OmniEstate_exp" (rewrite)

`invest(end_date, qty)` only handles `end_date ∈ {3,6,12,24}`; any other value (0) leaves `end_staking == 0` (no lock). `_Check_reward` stores its result in the contract variable `total_percent`, untouched for `duration == 0` — retaining the previous investor's **6,000 ORT**. `invest(0, 1 wei)` records a 6,000 ORT claim, and `withdrawAndClaim(139)` succeeds immediately because `end_staking == 0`. PoC nets **+0.120132 WBNB** per iteration; looped on-chain to drain the ORT reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-OmniEstate_exp` forks BSC at block **24,850,696**:

- PoC: `invest(0, 1 wei)` → stale `total_percent` = 6,000 ORT → `withdrawAndClaim` in same tx → **+0.120132 WBNB** — 1 WBNB in, 1.120132465266157761 out (txs `0x49bed801…7613`, `0xa916674f…0e97`).
- Registry notes: StakingPool v0.8.10 opt 999,999; bug class "stale non-local state in reward calc + missing `end_date` validation".
