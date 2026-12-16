# 2023-02 — DYNA: a follow-up `deposit` inflates `principal` but never advances `lastProcessAt`, so `redeem` pays 7 days of 32% APR on a flash-loaned ~62.64M DYNA across 200 pre-seeded stakers — 65.44 WBNB drained from the DYNA/WBNB pair

**Incident summary:** **`StakingDYNA`** (`0xa7B5eabC3Ee82c585f5F4ccC26b81c3Bd62Ff3a9`, Solidity v0.8.13, optimizer 200 runs) computes interest as `principal × apr × (now − lastProcessAt) / YEAR / 10000`. The bug is in booking a **follow-up** deposit: `if (stakeDetail.firstStakeAt == 0)` sets `principal += _stakeAmount` **and** `lastProcessAt = block.timestamp`; the `else` branch (subsequent deposits) adds `_stakeAmount` to `principal` but **does NOT touch `lastProcessAt`** — interest keeps running from the old timestamp, now against the freshly inflated principal. Interest is paid out of the staking contract's own DYNA balance (which held the project's lion's share of the 1B supply).

Attack (BSC, block **25,879,486**, 1 March 2023, fork timestamp `1,677,648,989`; txs `0x06bbe093d9b84783b8ca92abab5eb8590cb2321285660f9b2a529d665d3f18e4` and `0xc09678fec49c643a30fc8e4dec36d0507dae7e9123c270e1f073d335deab6cf0`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; DYNA `0x5c0d0111ffc638802c9EfCcF55934D5C63aB3f79`, pair `0xb6148c6fA6Ebdd6e22eF5150c5C3ceE78b24a3a0`):
1. pre-seeds **200 staking contracts**, each staking 5 DYNA "now" — setting `firstStakeAt = lastProcessAt = now`;
2. fast-forwards **7 days**, so each 5 DYNA has "earned" 7 days of 32%-APR interest;
3. takes a **flash swap of ≈62.64M DYNA** out of the pair;
4. inside `pancakeCall`, loops the 200 contracts: each **`deposit`s the entire ~62.64M DYNA** (principal balloons, `lastProcessAt` unchanged), then immediately **`redeem`s** the same amount — `getInterest` returns `62.64M × apr × 7 days` on each of the 200 stakers, paid in DYNA from the staking contract;
5. the per-address daily sell cap on the DYNA token is **bypassed** (each of the 200 contracts stays under its own limit / the cap check is per-address), so the inflated DYNA is dumped through the DYNA/WBNB pair for **65.44 WBNB** (pair drained 70.02 WBNB).

**Loss: ~65.44 WBNB drained from the DYNA/WBNB pair (`65,440,735,110,133,004,365 wei`).** Bug class: **staking reward miscalculation — `deposit` on an existing staker does not advance `lastProcessAt`, so `redeem` accrues interest over a stale interval against an inflated principal**.

| Field | Value |
|---|---|
| Date | March 1, 2023 (block **25,879,486**, fork timestamp 1,677,648,989) |
| Chain / block | BSC |
| Vulnerable contract | `StakingDYNA` `0xa7B5eabC3Ee82c585f5F4ccC26b81c3Bd62Ff3a9` (v0.8.13, opt 200); DYNA `0x5c0d0111ffc638802c9EfCcF55934D5C63aB3f79` (v0.8.17, opt off) |
| Victim pool | DYNA/WBNB pair `0xb6148c6fA6Ebdd6e22eF5150c5C3ceE78b24a3a0` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` + 200 staking contracts |
| Attack txs | `0x06bbe093d9b84783b8ca92abab5eb8590cb2321285660f9b2a529d665d3f18e4`, `0xc09678fec49c643a30fc8e4dec36d0507dae7e9123c270e1f073d335deab6cf0` |
| Loss | **~65.44 WBNB** (pair drained 70.02 WBNB) |
| Bug class | Stale `lastProcessAt` on subsequent deposit → reward inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DYNA_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DYNA_exp" (rewrite)

`StakingDYNA` sets `lastProcessAt` only when `firstStakeAt == 0`; later deposits inflate `principal` while interest continues from the old timestamp. 200 contracts are seeded with 5 DYNA each, warped 7 days, then each deposits and redeems the flash-swapped ~62.64M DYNA — `getInterest` pays `principal × 32% APR × 7 days` each time, 200×. The staking contract's DYNA is dumped via the pair (bypassing the per-address daily sell cap) for **65.44 WBNB** (pair drained 70.02).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-DYNA_exp` forks BSC at block **25,879,486**:

- PoC: 200 stakers × 5 DYNA → warp 7 days → flash-swap ~62.64M DYNA → 200× deposit+redeem → dump → **65,440,735,110,133,004,365 wei (65.44 WBNB)** (txs `0x06bbe093…18e4`, `0xc09678fe…6cf0`).
- Registry notes: StakingDYNA v0.8.13 opt 200; classes `vuln/logic/reward-calculation · vuln/logic/state-update`.
