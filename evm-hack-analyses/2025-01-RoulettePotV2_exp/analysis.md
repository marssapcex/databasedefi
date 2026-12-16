# 2025-01 — RoulettePotV2 (BSC): `swapProfitFees()` is **permissionless**, sizes the LINK purchase via `router.getAmountsIn` on the **live WBNB/LINK spot price** and swaps with `amountOutMin = 0` — flash 4,203.73 WBNB into LINK to make it ~70× pricier, call `finishRound()` then `swapProfitFees()`, unwind: +39.52 WBNB

**Incident summary:** **`RoulettePotV2`** (`0xf573748637E0576387289f1914627d716927F90f`, BSC) is an on-chain roulette casino: each "casino" tokenId holds liquidity, takes bets, pays winners, accrues `profit`/`fee`; randomness uses Chainlink VRF v2, which must be funded with **LINK**. Two maintenance entry points are **externally callable with no access control**: `finishRound()` (contracts_Roulette_RouletteV2.sol:508) and **`swapProfitFees()`**, which converts accrued fee tokens into BNB then buys LINK. To size the LINK purchase it asks PancakeSwap for live spot quotes (`router.getAmountsIn(...)`, line 695) and executes swaps with **`amountOutMin = 0`** (828-833); both quote and execution use the same single-pool spot reserves of the WBNB/LINK pair, which an attacker controls within the transaction (spot-AMM price manipulation feeding a permissionless fee-swap).

Attack (BSC, block **45,668,285**, **Jan 11, 2025**, tx `0xd9e0014a32d96cfc8b72864988a6e1664a9b6a2e90aeaa895fcd42da11cc3490`; attacker EOA `0x0000000000004f3d8aaf9175fd824cb00ad4bf80`, contract `0x000000000000bb1b11e5ac8099e92e366b64c133`; PancakeSwap V3 WBNB/USDT flash `0x172fcD41E0913e95784454622d1c3724f546f849`; WBNB/LINK pair `0x824eb9faDFb377394430d2744fa7C42916DE3eCe`):
1. flash-borrows **4,203.73 WBNB**;
2. manipulates WBNB/LINK by swapping all 4,203.73 WBNB into LINK — pool goes 570 WBNB / 19,911 LINK → 4,774 WBNB / 2,384 LINK (~70× pricier LINK);
3. calls `finishRound()` then **`swapProfitFees()`** — the casino dumps its fee tokens for WBNB and **overpays 43.09 WBNB for only 21.27 LINK**, donating the WBNB into the cornered pool;
4. unwinds: swaps borrowed LINK back for WBNB → 4,243.67 WBNB out (gross round-trip +39.94);
5. repays the flash loan (4,203.73 + 0.42 fee); net **+39.52 WBNB ≈ $27.7K**.

**Loss: ~$27.7K (39.52 WBNB).** Bug class: **spot-AMM price manipulation feeding a permissionless fee-swap (`getAmountsIn/Out` + `amountOutMin = 0`)**.

| Field | Value |
|---|---|
| Date | Jan 11, 2025 (block **45,668,285**) |
| Chain / block | BSC |
| Vulnerable contract | `RoulettePotV2` `0xf573748637E0576387289f1914627d716927F90f` |
| Victim pool | WBNB/LINK pair `0x824eb9faDFb377394430d2744fa7C42916DE3eCe` |
| Flash source | PancakeSwap V3 WBNB/USDT `0x172fcD41E0913e95784454622d1c3724f546f849` |
| Attacker | EOA `0x0000000000004f3d…bf80` / contract `0x000000000000bb1b…c133` |
| Attack tx | `0xd9e0014a32d96cfc8b72864988a6e1664a9b6a2e90aeaa895fcd42da11cc3490` |
| Loss | **+39.52 WBNB ≈ $27.7K** |
| Bug class | Permissionless `swapProfitFees` + spot pricing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RoulettePotV2_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RoulettePotV2_exp" (rewrite)

Flash 4,203.73 WBNB → pump LINK ~70× → `finishRound()` + `swapProfitFees()` overpays 43.09 WBNB for 21.27 LINK → unwind.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-RoulettePotV2_exp` forks BSC at block **45,668,285**:

- PoC: gross +39.94 WBNB; **+39.52 WBNB ≈ $27.7K** (tx `0xd9e0014a…3490`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price`.
