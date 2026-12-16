# 2023-01 — Midas Capital: `remove_liquidity(..., donate_dust=true)` on the Curve stMATIC pool sends MATIC to the attacker's `receive()` before `D` rebalances, so a reentrant `borrowAll()` reads stMATIC collateral priced at 10× (1.002e18 → 1.009e19) — ~$6.6M across Midas markets on Polygon (663,101.30 WMATIC reproduced)

**Incident summary:** **Midas** is a Compound v2 fork whose Fuse pools price a `WMATIC_STMATIC` cToken collateral (`0x23F43c1002EEB2b146F286105a9a2FC75Bf770A4`) by delegating through the **`MasterPriceOracle`** (behind `PriceProvider` `0xb9e1c2B011f252B9931BBA7fcee418b95b6Bdc31`, impl `0xcC6Aa6…`; Unitroller `0xD265ff7e5487E9DD556a4BB900ccA6D087Eb3AD2`) to a leaf oracle (`0x3803527d…`) that derives the stMATIC/WMATIC price from the **Curve stMATIC pool's `get_virtual_price()`** (`0xFb6FE7802bA9290ef8b00CA16Af4Bc26eb663a28`). `get_virtual_price()` is `D / totalSupply` of the Curve LP — and the pool's `remove_liquidity(_amount, [0,0], donate_dust=true)` **sends the underlying MATIC back to the caller (hitting the attacker's `receive()` callback) *before* it has re-balanced its internal `D`**, while the attacker's LP tokens have already been burned. The attacker uses that callback to call `borrowAll()` while the oracle is in the inflated state.

Attack (Polygon, fork block **38,118,347**, Jan 2023, tx `0x0053490215baf541362fc78be0de98e3147f40223238d5b12512b3e26c0a2c2f`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`, helper `LiquidateContract` `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f`):
1. flash-loans **~72.1M WMATIC** stacked from Balancer → Aave V3 → Aave V2;
2. converts 270,000 WMATIC → stMATIC-f LP via `curvePool.add_liquidity([0, 270_000e18], 0)`, then deposits 131,863 stMATIC-f as `WMATIC_STMATIC` collateral;
3. `curvePool.add_liquidity([0, 71.85M WMATIC], 0)` then immediately `remove_liquidity(LPAmount, [0,0], true)`: Curve burns the LP, transfers ~1.153M stMATIC + **~68.07M MATIC** to the attacker, and the MATIC send fires the attacker's `receive()`;
4. in `receive()`, calls **`borrowAll()`** on the four markets (`FJCHF`/`FJEUR`/`FJGBP`/`FAGEUR`) **while the oracle prints the stMATIC collateral price jumping from 1 to 10** (1.002e18 → 1.009e19);
5. unwinds, repays the flash loans; **net ~663,101.30 WMATIC** in the PoC.

**Loss: ~$6.6M across multiple Midas markets on Polygon.** Bug class: **price-oracle manipulation via reentrancy on a Curve pool's `get_virtual_price()` that prices an LST (stMATIC) collateral — the inflation is read mid-withdrawal, before the pool's reserves have rebalanced**.

| Field | Value |
|---|---|
| Date | Jan 2023 (fork block **38,118,347**) |
| Chain / block | Polygon |
| Vulnerable contract | Midas Fuse/Compound-v2 markets — `Unitroller` `0xD265ff7e…3AD2`; collateral market `WMATIC_STMATIC` `0x23F43c1002EEB2b146F286105a9a2FC75Bf770A4` |
| Victim pool / oracle | Curve stMATIC pool `0xFb6FE7802bA9290ef8b00CA16Af4Bc26eb663a28` (`get_virtual_price`); `PriceProvider` `0xb9e1c2B011f252B9931BBA7fcee418b95b6Bdc31` → `MasterPriceOracle` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496`; helper `LiquidateContract` `0x5615dEB7…b72f` |
| Attack tx | `0x0053490215baf541362fc78be0de98e3147f40223238d5b12512b3e26c0a2c2f` |
| Loss | **~$6.6M** (663,101.30 WMATIC PoC net) |
| Bug class | Reentrancy on Curve `get_virtual_price()` → collateral price 1 → 10 |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Midas_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Midas_exp" (rewrite)

Midas prices stMATIC collateral from Curve's `get_virtual_price()`. `remove_liquidity(..., donate_dust=true)` transfers MATIC to the caller before rebalancing `D`, firing the attacker's `receive()`. The attacker stacks ~72.1M WMATIC flash loans, deposits 131,863 stMATIC-f as collateral, adds 71.85M WMATIC to the Curve pool, then removes liquidity — inside `receive()`, the oracle shows stMATIC at **10×** (1.002e18 → 1.009e19) and `borrowAll()` drains four markets. Net **663,101.30 WMATIC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-Midas_exp` forks Polygon at block **38,118,347**:

- PoC: Balancer→Aave V3→Aave V2 ~72.1M WMATIC → stMATIC-f collateral → Curve add/remove with `donate_dust` → reentrant `borrowAll()` → **663,101.30 WMATIC** (tx `0x00534902…2c2f`).
- Registry notes: MasterPriceOracle v0.8.10 opt 1; bug class "price-oracle manipulation via reentrancy on a Curve pool's `get_virtual_price()`".
