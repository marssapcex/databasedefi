# 2023-11 — KR token: the token contract holds its own KR/BUSD LP, and a **public `sellKr(uint256)`** (selector `0x4fa4b9f0`), with no access control and no ownership requirement, calls `removeLiquidity` on that LP and pays **85% of the released BUSD to `msg.sender`**: 15,223.24 BUSD

**Incident summary:** The **`KR`** token (`0x15b1Ed79cA9D7955AF3E169d7B323c4F1eeb5D12`, unverified) itself holds the LP tokens for its only meaningful pool, the KR/BUSD PancakePair `0xAD1e7BF0A469b7B912D2B9d766d0C93291cA2656` (v0.5.16, opt 200) — no vesting contract, no timelock. It exposes a **public `sellKr(uint256 tokenToSell)`** (selector `0x4fa4b9f0`) that, with no access control and no requirement that the caller own any KR: (1) reads the pair's KR reserve and LP total supply; (2) computes an LP amount proportional to `tokenToSell / pairReserveKR` (the PoC passes 94%); (3) calls `PancakeRouter.removeLiquidity(...)` pulling that LP **out of the KR contract itself**, burning it, with the KR contract as `to`; (4) the released KR hits `_transfer` (20% burn tax) and the released **BUSD is distributed 85% to `msg.sender`**, 10%/5% to two hard-coded fee wallets.

Attack (BSC, block **33,267,985**, **6 November 2023** ≈22:23 UTC, tx `0x2abf871eb91d03bc8145bf2a415e79132a103ae9f2b5bbf18b8342ea9207ccd7`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`): a single `sellKr(94%)` call with zero KR and zero BUSD supplied → **+15,223.24 BUSD** (17,909.70 BUSD pulled from the pair's LP in total).

**Loss: ~$15,223 (15,223 BUSD).** Bug class: **broken access control — public `sellKr()` liquidates the token contract's own LP and pays the BUSD proceeds to an arbitrary `msg.sender`**.

| Field | Value |
|---|---|
| Date | Nov 6, 2023 (block **33,267,985**) |
| Chain / block | BSC |
| Vulnerable contract | `KR` `0x15b1Ed79cA9D7955AF3E169d7B323c4F1eeb5D12` — `sellKr()` |
| Victim pool | KR/BUSD pair `0xAD1e7BF0A469b7B912D2B9d766d0C93291cA2656` |
| Attacker | EOA `0x835b45d3…c502` |
| Attack tx | `0x2abf871eb91d03bc8145bf2a415e79132a103ae9f2b5bbf18b8342ea9207ccd7` |
| Loss | **+15,223.24 BUSD** |
| Bug class | Public `sellKr()` LP liquidation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *KR_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "KR_exp" (rewrite)

`sellKr(94%)` → `removeLiquidity` on own LP → 85% of BUSD to caller → **+15,223.24 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-KR_exp` forks BSC at block **33,267,985**:

- PoC: 17,909.70 BUSD pulled; attacker +15,223.24 (tx `0x2abf871e…ccd7`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
