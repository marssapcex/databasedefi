# 2023-07 — Conic ETH Omnipool (variant 2): the LP oracle prices from Curve **spot reserves + `get_dy`** and `ensurePoolBalanced` only bands it within 2% — push rETH/ETH and cbETH/ETH to the band's edge, call permissionless `handleDepeggedCurvePool` to zero their weight, and withdraw 8,478.05 cncETH at an exchange rate inflated 1.0023 → 1.4805 WETH/cncETH (+47.7%): 1,724.17 ETH

**Incident summary:** Same incident as `2023-07-Conic_exp`, explained via spot-reserve oracle pricing. **`ConicEthPool`** (`0xBb787d6243a8D450659E09ea6fD82F1C859691e9`, Solidity 0.8.17) mints/redeems `cncETH` at `exchangeRate = totalUnderlying / lpToken.totalSupply()`, where `totalUnderlying` sums `curveLpBalance × oracle.getUSDPrice(curveLp) / oracle.getUSDPrice(underlying)`. The oracle (root-cause contract `0x7b528B4Fd3E9f6b1701817C83f2CcB16496Ba03e` behind `GenericOracle` proxy `0x286eF89c…44b0`) reads Curve's **instantaneous reserves and spot `get_dy`**; the only safety check, `CurvePoolUtils.ensurePoolBalanced`, merely requires the pool stay within a **2% imbalance band** of the Chainlink-implied price. Pushing pools to the band's edge inflates the per-LP USD value the Omnipool attributes to its own positions.

Attack (Ethereum mainnet, fork at block **17,740,954**, 21 July 2023, tx `0x8b74995d1d61d3d7547575649136b8765acb22882960f0636941c44ec7bbe146`; attacker EOA `0x8d67db0b205e32a5dd96145f022fa18aae7dc8aa`, contract `0x743599ba5cfa3ce8c59691af5ef279aaafa2e4eb`; victim pools rETH/ETH `0x0f315981…4D0F`, cbETH/ETH `0x5FAE7E60…404A`, stETH/ETH `0xDC24316b…7022`):
1. **flash-loans** stETH (Aave V2) → cbETH (Aave V3) → rETH + cbETH + WETH (Balancer), nested;
2. **deposits 7 × 1,214 WETH** at the fair rate (**≈1.0023 WETH/cncETH**), minting **8,478.05 cncETH**;
3. **imbalances** rETH/ETH and cbETH/ETH with large swaps so `get_dy(0,1,1e18)` swings — overpricing the LP;
4. calls permissionless **`handleDepeggedCurvePool`** on those pools, forcing their weight to 0 so withdrawals drain the now-overvalued pools first;
5. **withdraws 8,478.05 cncETH** at **≈1.4805 WETH/cncETH** (+47.7%), pulling **10,298.07 WETH** (~1,800 WETH more than deposited), unwinds, repays; net **+1,724.17 ETH** (≈$3.25M @ $1,886.87/ETH).

**Loss: ~$3.26M (1,724.17 ETH).** Bug class: **manipulable spot-reserve LP-token oracle → inflated Omnipool exchange rate → over-redemption of LP shares**.

| Field | Value |
|---|---|
| Date | July 21, 2023 (fork at block **17,740,954**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ConicEthPool` `0xBb787d6243a8D450659E09ea6fD82F1C859691e9` (v0.8.17) |
| Root-cause contract | LP oracle `0x7b528B4Fd3E9f6b1701817C83f2CcB16496Ba03e` + `CurvePoolUtils.ensurePoolBalanced` |
| Victim pools | Curve rETH/ETH `0x0f315981…4D0F`, cbETH/ETH `0x5FAE7E60…404A`, stETH/ETH `0xDC24316b…7022` |
| Attacker | EOA `0x8d67db0b…c8aa` / contract `0x743599ba…e4eb` |
| Attack tx | `0x8b74995d1d61d3d7547575649136b8765acb22882960f0636941c44ec7bbe146` |
| Loss | **+1,724.17 ETH (~$3.25M)** |
| Bug class | Spot-reserve LP oracle + 2% imbalance band |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Conic_exp2* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Conic_exp2" (rewrite)

Edge-of-band manipulation + `handleDepeggedCurvePool` weight zeroing lets 8,478.05 cncETH redeem at 1.4805 vs 1.0023 WETH → 10,298.07 WETH out → **+1,724.17 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Conic_exp2` forks Ethereum at block **17,740,954**:

- PoC: nested flash loans → 7×1,214 WETH mint → spot manipulation → depeg handler → withdraw 10,298.07 WETH → **+1,724.17 ETH**.
- Registry notes: bug class "manipulable spot-reserve LP-token oracle".
