# 2024-04 — OpenLeverage (OPBorrowing): `marginTrade()` executes attacker-supplied `dexData` through a DEX aggregator callback, and `liquidate()` has a **dual path** — when `dexAgg.buy(...)` reverts "sell amount not enough", bad debt is **socialized** to the protocol while the self-liquidating attacker keeps the penalty/collateral output; a 1-wei `xOLE` lock clears the liquidation gate: ~234,000 USD

**Incident summary:** OpenLeverage is a permissionless margin-trading/lending protocol: **`OpenLevV1`** (`0x6A75aC4b8d8E76d15502E69Be4cb6325422833B4` behind `OpenLevDelegator`, contracts_OpenLevV1.sol) borrows from LToken pools and swaps via a DEX aggregator, while **`OPBorrowing`** (`0xF436F8FE7B26D87eb74e5446aCEc2e8aD4075E47` behind `OPBorrowingDelegator`) is the collateralized borrowing market (here market **24**: collateral WBNB / borrow BUSDT, priced from the Pancake pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`). `OpenLevV1.marginTrade()` lets a caller supply **arbitrary `dexData`** executed by the aggregator (when the dex id encodes the **1inch path**, selector `0x12aa3caf`), so the attacker controls execution mid-trade. The money is extracted through **`OPBorrowing.liquidate()`**, whose liquidation routine has a **dual path** (contracts_OPBorrowing.sol:262-325): it first tries `dexAgg.buy(...)` via a low-level `.call()` with `maxSellAmount` pinned to the position's own collateral; if that `buy` reverts with **"sell amount not enough"** (collateral worth less than the debt at current prices), `buySuccess == false` and execution falls into the **bad-debt socialization branch** — the protocol absorbs the shortfall while the attacker, liquidating themselves, keeps the liquidation penalty / collateral-to-borrower output. The liquidation gate is trivially satisfiable: create a **1-wei `xOLE` lock** (`create_lock(1, …)`) so `require(xOLE.balanceOf(msg.sender) >= liquidationThreshold)` passes.

Attack (BSC, fork at block **37,470,328** (TX2 at 37,470,331), **Apr 2024**, txs `0xf78a85eb32a193e3ed2e708803b57ea8ea22a7f25792851e3de2d7945e6d02d5` (marginTrade + self-liquidate) and `0x210071108f3e5cd24f49ef4b8bcdc11804984b0c0334e18a9a2cdb4cd5186067` (payoff); attacker EOA `0x5bb5b6d41c3e5e41d9b9ed33d12f1537a1293d5f`):
1. creates a 1-wei xOLE lock to satisfy the liquidator gate;
2. opens a position via `marginTrade` with manipulated 1inch callback price data, engineering it under-water;
3. self-liquidates: the `dexAgg.buy` leg reverts with "sell amount not enough", the bad debt is socialized to the protocol;
4. realizes the profit: **~234,000 USD** drained from market #24.

**Loss: ~234,000 USD.** Bug class: **DeFi accounting / self-liquidation bad-debt socialization enabled by an attacker-controlled DEX-aggregator callback (price/oracle manipulation + reentrancy)**.

| Field | Value |
|---|---|
| Date | Apr 2024 (fork **37,470,328**) |
| Chain / block | BSC |
| Vulnerable contract | `OPBorrowing` `0xF436F8FE7B26D87eb74e5446aCEc2e8aD4075E47`; `OpenLevV1` `0x6A75aC4b8d8E76d15502E69Be4cb6325422833B4` |
| Victim market | OPBorrowing market 24 (WBNB/BUSDT) |
| Attacker | EOA `0x5bb5b6d4…3d5f` |
| Attack tx | `0xf78a85eb…02d5`, `0x21007110…6067` |
| Loss | **~234,000 USD** |
| Bug class | Self-liquidation bad-debt socialization |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OpenLeverage2_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OpenLeverage2_exp" (rewrite)

1-wei xOLE → `marginTrade` with crafted 1inch `dexData` → self-`liquidate` hits bad-debt branch → protocol eats shortfall.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-OpenLeverage2_exp` forks BSC at block **37,470,328**:

- PoC: market 24 (WBNB/BUSDT); **~234,000 USD** (txs `0xf78a85eb…`, `0x21007110…`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/dependency/unsafe-external-call`.
