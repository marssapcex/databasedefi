# 2023-07 — Conic Finance ETH Omnipool: a Curve **read-only reentrancy** during `remove_liquidity`'s ETH send leaves rETH/ETH `balances(0)` drained, rETH intact, `totalSupply` burned — `CurveLPOracleV2` reads the live ratio (3,921 → 13,263 USD/LP, +238%), inflating `cncETH`'s exchange rate; burn 6,292 cncETH for 9,319 WETH: 1,724.21 WETH (~$3.25M)

**Incident summary:** **`ConicEthPool`** (`0xBb787d6243a8D450659E09ea6fD82F1C859691e9`, Solidity 0.8.17) prices its Curve/Convex LP holdings through **`CurveLPOracleV2`** (reached via `GenericOracleV2` `0x286eF89cD2DA6728FD2cb3e1d1c5766Bcea344b0`): a balance-based oracle valuing an LP as **(sum of pool coin balances × spot prices) / LP totalSupply**, read straight from Curve storage. Curve's `remove_liquidity` sends the native-ETH side via a raw call **before** its accounting is consistent — a classic **read-only reentrancy** window. For the rETH/ETH pool the oracle then reads `balances(0)` (WETH/ETH side) = **248.4** (already drained), `balances(1)` (rETH) = **23,241.4** (still full), `totalSupply` = **3,595.9** (already burned) — the per-LP price spikes **3,921 → 13,263 USD (+238%)**. Conic shipped a `_reentrancyCheck()`, but it only probes pools whose registered coins include the **native-ETH placeholder**; rETH/ETH and cbETH/ETH register **WETH**, so their locks were never checked.

Attack (Ethereum mainnet, block **17,740,954**, **21 July 2023**, tx `0x8b74995d1d61d3d7547575649136b8765acb22882960f0636941c44ec7bbe146`; attacker EOA `0x8d67db0b205e32a5dd96145f022fa18aae7dc8aa`, contract `0x743599ba5cfa3ce8c59691af5ef279aaafa2e4eb`): holding ~8,478 cncETH, the attacker reentrantly burns **6,292 cncETH** and receives **9,319 WETH** — ~48% more than the ~6,292 WETH those shares were worth. Repeating across steCRV (+6%), cbETH/ETH (+17%) and rETH/ETH (+238%) nets **1,724.21 WETH (~$3.25M)** after repaying all flash loans.

**Loss: ~$3.25M (1,724.21 WETH).** Bug class: **Curve read-only reentrancy → manipulated Curve-LP oracle price → inflated Omnipool exchange rate → over-withdrawal**.

| Field | Value |
|---|---|
| Date | July 21, 2023 (fork block **17,740,954**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ConicEthPool` `0xBb787d6243a8D450659E09ea6fD82F1C859691e9` (v0.8.17) |
| Mispricing component | `CurveLPOracleV2` via `GenericOracleV2` `0x286eF89c…44b0` |
| Victim | Conic ETH Omnipool LPs (Curve/Convex steCRV, rETH/ETH, cbETH/ETH) |
| Attacker | EOA `0x8d67db0b…c8aa` / contract `0x743599ba…e4eb` |
| Attack tx | `0x8b74995d1d61d3d7547575649136b8765acb22882960f0636941c44ec7bbe146` |
| Loss | **1,724.21 WETH (~$3.25M)** |
| Bug class | Curve read-only reentrancy inflates LP oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Conic_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Conic_exp" (rewrite)

`remove_liquidity` ETH callback → oracle reads 248.4 WETH / 23,241.4 rETH / 3,595.9 supply → LP price +238% → burn 6,292 cncETH for 9,319 WETH; all pools → **1,724.21 WETH**. `_reentrancyCheck` missed WETH-registered pools.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Conic_exp` forks Ethereum at block **17,740,954**:

- PoC: reentrant withdraw at inflated rate across steCRV/cbETH/rETH pools → **1,724.21 WETH** (tx `0x8b74995d…e146`).
- Registry notes: classes `vuln/reentrancy/read-only · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
