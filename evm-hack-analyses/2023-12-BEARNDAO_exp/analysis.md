# 2023-12 — BEARN Bvaults: housekeeping `convertDustToEarned()` is **public** and swaps the strategy's **entire** want balance (768,358.95 BUSD) with `amountOutMin = 0` along a hard-coded `[BUSD, WBNB, ALPACA]` path — crash ALPACA with a 10,000 WBNB flash, trigger it, the strategy gets 513 ALPACA for 768K BUSD and donates the value to the pools: ~$769K

**Incident summary:** **`BvaultsStrategy`** (`0x21125d94Cfe886e7179c8D2fE8c1EA8D57C73E0e`, Solidity v0.6.12, opt 999,999 runs) is an Alpaca-yield auto-compound strategy over `want` = **BUSD** earning **ALPACA**. Its housekeeping routine **`convertDustToEarned()`** (lines 1260-1273) is broken in three ways: (1) it is **`public` with no access control** (line 1260); (2) it swaps the strategy's **entire `want` balance with `amountOutMin = 0`** (line 1270); (3) it routes through a hard-coded, attacker-known path `paths[BUSD][ALPACA] = [BUSD, WBNB, ALPACA]`. At the fork block the strategy held **768,358.95 BUSD** as "dust".

Attack (BSC, fork at **34,099,688**, ~**5 Dec 2023**, tx `0x51913be3f31d5ddbfc77da789e5f9653ed6b219a52772309802226445a1edd5f`; attacker EOA `0xce27b195fa6de27081a86b98b64f77f5fb328dd5`, contract `0xe1997bC971D5986AA57Ee8ffB57eb1DeBa4fDAaa`; flash 10,000 WBNB from CAKE/WBNB `0x0eD7e529…4fD0`):
1. **crashes ALPACA**: swaps the 10,000 WBNB → **220,581.5 ALPACA** on the ALPACA/WBNB pair, stuffing that pool with WBNB;
2. **triggers `convertDustToEarned()`**: the strategy dumps 768,358.95 BUSD through BUSD → WBNB → ALPACA; the first hop floods WBNB/BUSD (BUSD reserve 610K → 1.38M, WBNB 2,642 → 1,171), the second returns the strategy a near-worthless **513 ALPACA**;
3. **harvests**: sells 220,581.5 ALPACA back for **11,470.6 WBNB**, repays the loan, keeps **761,101.18 BUSD + residual WBNB (~$769K)**.

**Loss: ~$769K.** Bug class: **permissionless slippage-free swap → AMM price manipulation/sandwich of a protocol-internal swap**.

| Field | Value |
|---|---|
| Date | ~Dec 5, 2023 (fork at **34,099,688**) |
| Chain / block | BSC |
| Vulnerable contract | `BvaultsStrategy` `0x21125d94Cfe886e7179c8D2fE8c1EA8D57C73E0e` (v0.6.12) |
| Vulnerable function | `convertDustToEarned()` |
| Victim pools | WBNB/BUSD `0x1B96B923…774f`; ALPACA/WBNB `0xF3CE6Aac…d308` |
| Attacker | EOA `0xce27b195…8dd5` / contract `0xe1997bC9…DAaa` |
| Attack tx | `0x51913be3f31d5ddbfc77da789e5f9653ed6b219a52772309802226445a1edd5f` |
| Loss | **~$769K (761,101.18 BUSD + WBNB)** |
| Bug class | Public `convertDustToEarned` with `amountOutMin = 0` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BEARNDAO_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BEARNDAO_exp" (rewrite)

10,000 WBNB flash crashes ALPACA → `convertDustToEarned()` sells 768K BUSD for 513 ALPACA → harvest → **~$769K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-BEARNDAO_exp` forks BSC at block **34,099,688**:

- PoC: 768,358.95 BUSD dust; 513 ALPACA returned; final **761,101.18 BUSD + WBNB** (tx `0x51913be3…dd5f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage`.
