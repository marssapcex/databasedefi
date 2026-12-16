# 2023-02 — dForce: read-only reentrancy on Curve wstETH `remove_liquidity` — the callback re-enters `liquidateBorrow` while `get_virtual_price()` reads 0.2038 (vs ~1.0), collateral valued at 314.87 instead of 1562.44, seizing ~5× more vault shares per USX repaid; 1,217.87 WETH net (~$3.65M)

**Incident summary:** **dForce**'s Arbitrum money market (`IDForce` `0xC462fF1063172BAC6f6823A17ED181a0586f0FC8`, collateral `VWSTETHCRVGAUGE` `0x2cE498b79C499c6BB64934042eBA487bD31F75ea`) priced vaulted wstETH/CRV-gauge tokens through `PriceOracleV2.getUnderlyingPrice()`, which queries an external aggregator (`0x9a0B57…`) whose `getAssetPrice()` reads **Curve's wstETHCRV pool `get_virtual_price()`** live. That Curve pool (Vyper 0.3.1) burns LP tokens and **transfers the underlying ETH back to the caller before re-syncing its own `virtual_price` storage** — a classic read-only reentrancy window. dForce's `liquidateBorrow` reads the half-updated price.

Attack (Arbitrum, block **59,527,633**, 9 Feb 2023, tx `0x5db5c2400ab56db697b3cc9aa02a05deab658e1438ce2f8692ca009cc45171dd`):
1. stacks ~9 WETH flash loans (Balancer → Aave V3 → Radiant → UniV3 → 3× Sushi → Zyber → Saddle) to amass **~68,429 WETH**, unwraps and `add_liquidity` into the Curve wstETH pool to mint LP tokens, then borrows **2,080,000 USX** from dForce against a `wstETHCRV-gauge` position;
2. calls `curvePool.remove_liquidity(burnAmount, …)` — Curve burns the LP and sends the underlying ETH to the attacker's contract **before** recomputing `virtual_price`; the ETH transfer fires the attacker's `fallback()`;
3. inside the reentrant `fallback`, calls **`liquidateBorrow(...)`** — the oracle chain reads `get_virtual_price()` and gets **203,843,338,190,912,215 (~0.2038) instead of ~1.0**, so collateral is reported as **314.87** instead of the true **1562.44** — a ~5× under-valuation;
4. each unit of repaid USX seizes ~5× more `VWSTETHCRVGAUGE` — the attacker liquidates its own underwater borrower (`0x916792f7734089470de27297903BED8a4630b26D`) and seizes the inflated collateral;
5. unwinds, repays the flash loans; ends with **1,217.87 WETH** net (~$3.65M).

**Loss: ~$3.65M drained from dForce's Arbitrum `wstETHCRV-gauge` collateral market (1,217.87 WETH net).** Bug class: **read-only reentrancy — an external call in dForce's price path (`PriceOracle → aggregator → Curve.get_virtual_price()`) is re-entered from Curve's `remove_liquidity` while reserves/`totalSupply` are mid-update, returning a deflated virtual price**.

| Field | Value |
|---|---|
| Date | Feb 9, 2023 (block **59,527,633**) |
| Chain / block | Arbitrum |
| Vulnerable contract | dForce `IDForce` `0xC462fF1063172BAC6f6823A17ED181a0586f0FC8`; collateral `VWSTETHCRVGAUGE` `0x2cE498b79C499c6BB64934042eBA487bD31F75ea` |
| Price path | `PriceOracleV2` `0x159624…` → aggregator `0x9a0B57…` → Curve `wstETHCRV` `get_virtual_price()` |
| Victim borrower | `0x916792f7734089470de27297903BED8a4630b26D` (self-liquidated at manipulated price) |
| Attack tx | `0x5db5c2400ab56db697b3cc9aa02a05deab658e1438ce2f8692ca009cc45171dd` |
| Loss | **~$3.65M (1,217.87 WETH net)** |
| Bug class | Read-only reentrancy on Curve `get_virtual_price()` → liquidation at 5× under-valued collateral |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *dForce_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "dForce_exp" (rewrite)

dForce's `PriceOracleV2` reads Curve's wstETHCRV `get_virtual_price()` through an aggregator. Curve's `remove_liquidity` transfers ETH to the caller before updating `virtual_price` — the callback re-enters `liquidateBorrow`, where the price reads **0.2038** (collateral 314.87 vs true 1562.44, ~5× low), so repaid USX seizes ~5× more `VWSTETHCRVGAUGE`. Flash-loan stack of ~68,429 WETH; ends with **1,217.87 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-dForce_exp` forks Arbitrum at block **59,527,633**:

- PoC: ~68,429 WETH stacked flash loans → Curve wstETH pool LP → borrow 2,080,000 USX → `remove_liquidity` → reentrant `liquidateBorrow` at 0.2038 virtual price → **1,217.87 WETH** (tx `0x5db5c240…71dd`).
- Registry notes: PriceOracleV2 v0.6.12 opt 200; Curve pool Vyper 0.3.1; classes `vuln/reentrancy/read-only · vuln/oracle/price-manipulation`.
