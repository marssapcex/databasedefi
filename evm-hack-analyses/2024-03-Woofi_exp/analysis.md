# 2024-03 — WooFi `WooPPV2`: every swap writes a closed-form slippage-model **`newPrice = (1 − 2·k·price·baseAmount)·price`** back into the `Wooracle` via `postPrice`, and **nothing clamps it** — with WOO's `coeff` k = 1.1e11 abnormally large, one large WOO→USDCe sell collapses the price to ~0; the `bound` flag doesn't cap the swap math — buy the whole 10.24M-WOO pool for 0.000926 USDC and take the WETH/USDCe: ~$8M

**Incident summary:** WooFi's **`WooPPV2`** (`0xeFF23B4bE1091b53205E35f3AfCD9C7182bf3062`, Arbitrum, Solidity v0.8.14, optimizer 1, runs 20000) is a single-pool, oracle-priced swap venue. Every swap **writes the trade's implied new price back into the `Wooracle`** via `postPrice(base, newPrice)` (contracts_WooPPV2.sol:378); the "new price" comes from a closed-form slippage curve `newPrice = (1 − 2·k·price·baseAmount) · price` (WooPPV2.sol:552-556) and **nothing bounds it**. With the WOO market's slippage coefficient `k` (`coeff`) set to **110,000,000,000**, a single large WOO→USDCe sell makes `(1 − 2·k·price·baseAmount)` collapse to ~0 — posted price falls from **0.5785 USDC → 9 raw (0.00000009 USDC)**. The `bound` circuit breaker in `WooracleV2_1_ZipInherit` (`0x73504eaCB100c7576146618DC306c97454CB3620`, contracts_WooracleV2_1.sol:247-248) only flips a *feasibility flag* — it does **not** clamp the price, and the swap math still consumes the broken `price` field.

Attack (Arbitrum, block **187,381,784**, **Mar 5, 2024**, tx `0x57e555328b7def90e1fc2a0f7aa6df8d601a8f15803800a5aaf0a20382f21fbd`; attacker EOA `0x9961190b258897bca7a12b8f37f415e689d281c4`, contract `0xc3910dca5d3931f4a10261b8f58e1a19a13e0203` / main logic `0x1759f791214168e0292ab6b2180da1c4cf9b764e`; flash: Uniswap V3 USDCe, Trader Joe LB WOO, Silo WOO lending pool `0x5C2B80214c1961dB06f69DD4128BcfFc6423d44F`):
1. flash-loans USDCe (10,576.45) and WOO (LBT 2,704,558 + Silo borrow 5,092,663);
2. one large WOO→USDCe sell drives `postPrice` to ~9 raw;
3. buys back the entire ~10.24M-WOO pool for **0.000926 USDC**, repays the WOO loans;
4. walks off with **522.295 WETH (~$1.89M) + 141,603.5 USDCe + 2,549,710 WOO**, ~**$8M** reported.

**Loss: ~$8M (522.3 WETH + 141,603 USDCe).** Bug class: **broken internal price oracle — unbounded slippage-model `postPrice` lets one swap drive the on-chain price to ~0**.

| Field | Value |
|---|---|
| Date | Mar 5, 2024 (block **187,381,784**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `WooPPV2` `0xeFF23B4bE1091b53205E35f3AfCD9C7182bf3062` (v0.8.14) |
| Oracle | `WooracleV2_1_ZipInherit` `0x73504eaCB100c7576146618DC306c97454CB3620` |
| Attacker | EOA `0x9961190b…81c4` / contract `0xc3910dca…0203` |
| Attack tx | `0x57e555328b7def90e1fc2a0f7aa6df8d601a8f15803800a5aaf0a20382f21fbd` |
| Loss | **~$8M (522.3 WETH + 141.6K USDCe)** |
| Bug class | Unbounded `postPrice` slippage model |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Woofi_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Woofi_exp" (rewrite)

Large WOO sell → `postPrice` ≈ 0 → buy 10.24M WOO for dust → drain WETH/USDCe.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-Woofi_exp` forks Arbitrum at block **187,381,784**:

- PoC: k = 1.1e11; price 0.5785 → 0.00000009 USDC; net **+522.295 WETH, +141,603.5 USDCe** (tx `0x57e55532…1fbd`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/missing-circuit-breaker`.
