# 2022-09 — DPC (DARK_POOL): `claimStakeLp()` checkpoints `oldClaimQuota += elapsed·rate + oldClaimQuota` — every call doubles the reward, so 1.09 DPC becomes 279.77 DPC and is sold for 11.87 WBNB

**Incident summary:** **DPC ("DARK_POOL")** — `0xB75cA3C3e99747d0e2F6e75A9fBD17F5Ac03cebE` (Solidity v0.8.7, optimizer 200 runs), a reflection-style BEP-20 on BSC with an LP-staking "airdrop quota" — computes accrued reward in **`getClaimQuota(addr)`** as `(now - QuotastartTime) * secondQuota + oldClaimQuota[addr]` (time-since-last-checkpoint × rate, **plus a carried-over balance**). Both `stakeLp()` and **`claimStakeLp(from, amount)`** "checkpoint" the user with `oldClaimQuota[_from] += getClaimQuota(_from)`. Because `getClaimQuota()` **already includes `oldClaimQuota[addr]` in its return value**, this update reads `oldClaimQuota += (timeComponent + oldClaimQuota)`. After the first checkpoint sets the time anchor to "now" (time component → 0), **every subsequent `claimStakeLp()` collapses to `oldClaimQuota := oldClaimQuota + oldClaimQuota` — it DOUBLES.**

`claimStakeLp` is permissionless, has no per-block/per-day rate limit, and the caller may unstake **1 wei of LP at a time** — so the attacker simply loops it: **nine calls turn a legitimate 24-hour accrual of 1.09 DPC into 279.77 DPC (`= 2⁸ × 1.09`)**, all of which **`claimDpcAirdrop()`** then mints from the contract's reserve straight to the attacker, who sells it on the DPC/USDT PancakePair `0x79cD24Ed4524373aF6e047556018b1440CF04be3` (token0 = USDT, token1 = DPC), routing via the WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` and PancakeRouter `0x10ED43C718714eb63d5aA57B78B54704E256024E`.

**Loss (this PoC):** attacker turns **2 BNB → 11.87 WBNB (+9.87 WBNB net)** by minting **279.77 DPC out of thin air** and dumping it (fork block **21,179,209**, 2022-09-09 UTC; the live incident drained the pool repeatedly for the full reported loss). Bug class: **reward-accounting error — accrual function adds its own output back into the running total without advancing the time anchor, causing geometric self-compounding of an airdrop/LP-reward quota**. Fix: store the raw time component separately (`oldClaimQuota += (now - start) * rate; start = now`), never re-add a getter that already includes the accumulator.

| Field | Value |
|---|---|
| Date | 2022-09-09 (UTC); fork block **21,179,209** |
| Chain / block | BSC |
| Vulnerable contract | `DPC` / "DARK_POOL" `0xB75cA3C3e99747d0e2F6e75A9fBD17F5Ac03cebE` (Solidity v0.8.7, optimizer 200) — `claimStakeLp()` / `getClaimQuota()` geometric doubling |
| Victim pool | DPC/USDT PancakePair `0x79cD24Ed4524373aF6e047556018b1440CF04be3` (token0 = USDT, token1 = DPC) |
| Routing pool / router | WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`; PancakeRouter `0x10ED43C718714eb63d5aA57B78B54704E256024E` |
| Attacker | PoC harness `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (Foundry test contract) |
| Attack tx | 2022-09-09 (UTC), BSC |
| Loss | PoC: **+9.87 WBNB net** (2 BNB → 11.87 WBNB) via **279.77 DPC minted from thin air**; live incident drained the pool |
| Bug class | Reward-accounting error — accrual adds its own output back into the running total without advancing the time anchor → geometric self-compounding quota |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DPC_exp* reproduction, 2022-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DPC_exp" (rewrite)

DPC ships a "stake LP, earn an airdrop quota over time" mechanism. The accrued quota is computed by `getClaimQuota()` as:

```
ClaimQuota = (now - QuotastartTime) * secondQuota   +   oldClaimQuota[addr]
```

i.e. *time-since-last-checkpoint × rate*, **plus a carried-over balance** `oldClaimQuota`. Both `stakeLp()` and `claimStakeLp()` "checkpoint" the user by doing `oldClaimQuota[_from] += getClaimQuota(_from)`. Because `getClaimQuota()` **already includes `oldClaimQuota[addr]` in its return value**, this update reads `oldClaimQuota += (timeComponent + oldClaimQuota)`. After the first checkpoint sets the time anchor to "now" (time component → 0 on the next call), every subsequent `claimStakeLp()` collapses to:

```
oldClaimQuota := oldClaimQuota + oldClaimQuota   // DOUBLES
```

`claimStakeLp` is permissionless, has no per-block / per-day rate limit, and the caller may unstake **1 wei of LP at a time** — so the attacker calls it in a tight loop, doubling the quota on every iteration. Nine calls turn a legitimate 24-hour accrual of **1.09 DPC** into **279.77 DPC (`= 2⁸ × 1.09`)**, all of which `claimDpcAirdrop()` then mints from the contract's reserve straight to the attacker — who sells it for BNB.

**Background — what DPC is.** `DPC` ("DARK_POOL") is a reflection-style BEP-20 on BSC with a constellation of bolted-on "DeFi" features: a USDT-priced IDO/airdrop ledger, an inviter/referral tree, a DAO bonus, and an **LP-staking reward** where users deposit DPC/USDT LP tokens and accrue a DPC "airdrop" quota proportional to time and LP value. Moving parts:
- **`tokenAirdrop(from, to, 100)`**: pay exactly **100 USDT** and the contract credits the caller a claimable quota `dpcAirdrop[from] += IdoPrice·1e18·10` (with `IdoPrice = 50`, **500 DPC** of future quota); 70% of the USDT goes to `ucur1`, referral cuts go to the inviter chain.
- **`stakeLp(from, this, amount)`**: pull LP in, `dpcLp[from] += amount`, checkpoint reward, set `dpcLpTime[from] = now`.
- **`claimStakeLp(from, amount)`**: withdraw `amount` LP back to the user, checkpoint reward, set `dpcLpTime[from] = now` — **this is the function that compounds**.
- **`getClaimQuota(addr)`**: view returning `elapsed·secondQuota + oldClaimQuota`.
- **`claimDpcAirdrop(addr)`**: reads `getClaimQuota(addr)`, **mints** that many DPC to `addr` (debiting the contract's `_rOwned` balance), then resets `oldClaimQuota[addr] = 0`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-DPC_exp` forks BSC at block **21,179,209** (2022-09-09 UTC):

- The PoC stakes LP, calls **`claimStakeLp`** in a loop with 1 wei LP to double `oldClaimQuota` per call (9 iterations: **1.09 → 279.77 DPC**), mints the quota via `claimDpcAirdrop()`, swaps DPC→USDT→WBNB on the Pancake pairs (`0x79cD…4be3`, `0x16b9…0daE`): **2 BNB → 11.87 WBNB, +9.87 WBNB net**.
- Registry notes: DPC v0.8.7, optimizer 200 (PoC recompiled under 0.8.34); bug class "reward-accounting error — accrual function adds its own output back into the running total without advancing the time anchor".
