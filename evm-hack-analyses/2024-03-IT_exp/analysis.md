# 2024-03 — IntrospectionToken (IT, BSC): the anti-speculation hook **mints free IT to the pair inside `_transfer` whenever the pair sells IT** — the mint lands *after* the constant-product check and is immediately withdrawable; deposit 2,000 USDT, `swap(reserve0−1, …)`, repeat 9× with the same flash loan: +13,356.87 USDT

**Incident summary:** **`IntrospectionToken`** (`0x1AC5Fac863c0a026e029B173f2AE4D33938AB473`, Solidity `^0.8.19`) tries to defend its USDT price by **minting free IT to the liquidity pool whenever someone buys IT out of the pool** (`mintToPoolIfNeeded`, BEP20.sol:380-419; hook at BEP20.sol:586-637: when `sender == exchange` it updates the max-USDT-rate and mints a top-up). The intent is a buy pushing the price >1% gets topped up with extra IT so the price stays flat — but the token has no idea the mint happened inside a swap, so the freshly minted IT lands in the pair's balance **after** the constant-product check and is immediately withdrawable.

Attack (BSC, block **36,934,258**, **Mar 2024**, tx `0xb33057f57ce451aa8cbb65508d298fe3c627509cc64a394736dace2671b6dcfa`; PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` + CREATE2 helper `0x28C1CFc42002C0025502e5d53f0f143E378d2a64`; IT/USDT pair `0x7265553986a81c838867aA6B3625ABA97B961f00`; 2,000 USDT flash from Pancake V3 USDT/WBNB pool `0x92b7807bF19b7DDdf89b706143896d05228f3121`), a 9-step loop:
1. **deposit 2,000 USDT directly into the pair** (`transfer`), inflating `reserve1` without touching `reserve0`;
2. compute the exact IT (`reserve0 − 1`) and USDT amounts satisfying `k` **after** the token's `_transfer` mints a large IT top-up into the pair;
3. `pair.swap(reserve0 − 1, amountout, to, "")` — pulls out nearly the entire IT reserve plus ~3,590 USDT;
4. repeat 9× with the same 2,000 USDT: IT reserve grows (inflationary mint) while USDT reserve shrinks; extracted **31,357 USDT** for 18,000 USDT deposited → repays flash → **+13,356.87 USDT**.

**Loss: ~13,357 USDT.** Bug class: **business-logic flaw — inflationary buy-side repricing mint inside `_transfer`, weaponized via direct `swap()` calls**.

| Field | Value |
|---|---|
| Date | Mar 2024 (block **36,934,258**) |
| Chain / block | BSC |
| Vulnerable contract | `IntrospectionToken` `0x1AC5Fac863c0a026e029B173f2AE4D33938AB473` (^0.8.19) |
| Victim pool | IT/USDT pair `0x7265553986a81c838867aA6B3625ABA97B961f00` |
| Attacker | `0x7FA9385b…1496` + CREATE2 `0x28C1CFc4…2a64` |
| Attack tx | `0xb33057f57ce451aa8cbb65508d298fe3c627509cc64a394736dace2671b6dcfa` |
| Loss | **+13,356.87 USDT** |
| Bug class | Inflationary repricing mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *IT_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "IT_exp" (rewrite)

Mint-to-pool inside `_transfer` after `k` check → withdraw top-up; 9 rounds, same capital → **+13,356.87 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-IT_exp` forks BSC at block **36,934,258**:

- PoC: 2,000 USDT flash; 9 iterations; 31,357 USDT out for 18,000 in; net **+13,356.87 USDT** (tx `0xb33057f5…dcfa`).
- Registry notes: classes `vuln/logic/incorrect-state-transition`.
