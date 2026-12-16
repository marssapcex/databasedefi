# 2024-01 — Radiant Capital (Aave V3 fork): empty the new `rUSDCn` reserve to 1 wei of underlying, then a flash-loan premium divided over a single scaled share explodes the `liquidityIndex` from 1e27 to **2.718e38**; at that index the opposite rounding of `rayDiv` (half-up mint) vs `rayMul` (truncate withdraw) is worth half an index per op — 271.8B in / 407.7B out repeatedly — and the phantom collateral borrows 90.055 WETH: ~$4.5M

**Incident summary:** Radiant is an Aave-V3 fork: `RadiantLendingPool` (`0xF4B1486DD74D07706052A33d31d7c0AAFD0659E1`, Solidity v0.8.12, opt 1000) and aToken `rUSDCn` (`0x3a2d44e354f2d88EF6DA7A5A4646fd70182A7F55`, impl `0x88ef6bef…`) store *scaled* balances: real balance = `scaledBalance.rayMul(liquidityIndex)`; deposits mint `amount.rayDiv(liquidityIndex)`. `liquidityIndex` starts at RAY = 1e27 and only grows — interest and, crucially, **flash-loan premiums**, bumped by `premium.rayDiv(totalScaledSupply)`. When a brand-new market has been **emptied down to 1 wei of underlying** (~1 scaled share), the premium lands on that single share and the index explodes to **2.718e38** (~2.7×10¹¹× normal). At that index the opposite rounding of `rayDiv` (round-half-up on mint) vs `rayMul` (truncate on burn/withdraw) is worth **half a liquidityIndex of underlying per operation**.

Attack (Arbitrum, fork at **166,405,686**, **2024-01-02**, tx `0x1ce7e9a9e3b6dd3293c9067221ac3260858ce119ecb7ca860eac28b2474c7c9b`; attacker EOA `0x826d5f4d8084980366f975e10db6c4cf1f9dde6d`, contract `0x39519c027b503f40867548fb0c890b11728faa8f`; Aave V3 flash 3,000,000 USDC):
1. empties the new `rUSDCn` reserve to 1 wei → premium inflates the index to **2.718e38**;
2. loops deposits of 1 index worth and withdrawals of **1.5 index** worth (`271,800,000,001` in → `407,700,000,000` out per cycle), draining real USDC;
3. the tiny scaled deposit is now worth a gigantic phantom collateral → borrows **90.69 WETH** from the rWETH reserve;
4. ends with **90.055430 WETH** net (~$4.5M total across markets).

**Loss: ~$4.5M total; +90.0554 WETH this leg.** Bug class: **empty-market share-price (`liquidityIndex`) manipulation → `rayDiv`/`rayMul` rounding drain**.

| Field | Value |
|---|---|
| Date | 2024-01-02 (fork at **166,405,686**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `RadiantLendingPool` `0xF4B1486DD74D07706052A33d31d7c0AAFD0659E1` (v0.8.12, opt 1000) |
| Vulnerable aToken | `rUSDCn` `0x3a2d44e354f2d88EF6DA7A5A4646fd70182A7F55` |
| Attacker | EOA `0x826d5f4d…de6d` / contract `0x39519c02…aa8f` |
| Attack tx | `0x1ce7e9a9e3b6dd3293c9067221ac3260858ce119ecb7ca860eac28b2474c7c9b` |
| Loss | **+90.0554 WETH (~$4.5M total)** |
| Bug class | Flashloan-fee index inflation + rounding |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RadiantCapital_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RadiantCapital_exp" (rewrite)

1-wei reserve → premium → index 2.718e38 → rounding loop → borrow 90.69 WETH → **90.0554 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-RadiantCapital_exp` forks Arbitrum at block **166,405,686**:

- PoC: index 1e27 → 2.718e38; exploiter WETH **90.055430** (tx `0x1ce7e9a9…7c9b`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
