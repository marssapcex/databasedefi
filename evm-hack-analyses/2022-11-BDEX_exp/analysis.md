# 2022-11 — BDEX (Bvaults): the public, slippage-free `convertDustToEarned()` swaps the strategy's dust through the BDEX/WBNB pool — sandwich it and 16.22 WBNB walks out

**Incident summary:** **BDEX / Bvaults** — the vault strategy **`BvaultsStrategy`** `0xB2B1DC3204ee8899d6575F419e72B53E370F6B20` (Solidity v0.6.12, optimizer 999999 runs) on BSC — exposes **`convertDustToEarned()`**, which is **public** (no access control beyond `require(isAutoComp)`) and does a **protocol swap with zero slippage protection** through the **BDEX/WBNB BdexPair** (a vSwap/ValueLiquid-style weighted pair) `0x5587ba40B8B1cE090d1a61b293640a7D86Fc4c2D`. Because the swap amount and min-output are effectively unguarded, the conversion can be **sandwiched** or the pool price manipulated around it: on **4 November 2022** (BSC block **22,629,431**, tx `0xe7b7c974e51d8bca3617f927f86bf907a25991fe654f457991cbf656b190fe94`) the attacker (PoC harness `ContractTest`) triggers `convertDustToEarned()` and sandwiches the strategy's no-slippage swap in the BDEX/WBNB pool, extracting **16.22 WBNB** in a single transaction (~$4.6K at the Nov-2022 BNB price).

Token involved: **BDEX** `0x7E0F01918D92b2750bbb18fcebeEDD5B94ebB867` (AdminUpgradeabilityProxy → impl `BdexToken` `0x319A1F…`). **Loss: 16.22 WBNB (~$4.6K)** extracted from the BDEX/WBNB pair (the original SlowMist/Beosin classification lists the campaign loss higher). Bug class: **public, un-permissioned, slippage-free protocol swap → sandwich / pool-price manipulation**.

| Field | Value |
|---|---|
| Date | 4 November 2022 (block **22,629,431**) |
| Chain / block | BSC |
| Vulnerable contract | `BvaultsStrategy` `0xB2B1DC3204ee8899d6575F419e72B53E370F6B20` (v0.6.12, optimizer 999999) — public `convertDustToEarned()` |
| Victim pool | BDEX/WBNB BdexPair `0x5587ba40B8B1cE090d1a61b293640a7D86Fc4c2D` (vSwap/ValueLiquid-style weighted pair) |
| Swapped token | BDEX `0x7E0F01918D92b2750bbb18fcebeEDD5B94ebB867` (proxy → impl `0x319A1F…`) |
| WBNB | `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c` |
| Attacker tx | `0xe7b7c974e51d8bca3617f927f86bf907a25991fe654f457991cbf656b190fe94` |
| Loss | **16.22 WBNB** (~$4.6K) |
| Bug class | Public, un-permissioned, slippage-free protocol swap → sandwich / pool-price manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BDEX_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BDEX_exp" (rewrite)

`BvaultsStrategy.convertDustToEarned()` is meant to be **auto-compounding internal maintenance**: convert accumulated dust fees to the earned token via the protocol's own swap. It is **public** (`require(isAutoComp)` is the only gate) and performs the swap with **no slippage/min-out protection** against the BDEX/WBNB weighted pair. The attacker calls it while sandwitching the pool (pushing the price before and after the slippage-free swap), so the strategy's dust is sold at an attacker-favorable price and the attacker keeps **16.22 WBNB** — all within one transaction.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-BDEX_exp` forks BSC at block **22,629,431**:

- PoC: call **`convertDustToEarned()`** on `0xB2B1…6B20` while sandwiching the BDEX/WBNB pair `0x5587…4c2D` → **16.22 WBNB** extracted (tx `0xe7b7c974…fe94`).
- Registry notes: strategy v0.6.12 (optimizer 999999), pair v0.5.16; bug class "public, un-permissioned, slippage-free protocol swap → sandwich / pool-price manipulation".
