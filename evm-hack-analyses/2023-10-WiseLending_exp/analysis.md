# 2023-10 — Wise Lending: `pseudoTotalPool` is foldable from the raw token balance by `syncPool`'s `_cleanUp()` donation — deposit 1 wei of WBTC ×2 (1 share each), donate 49.99999998 WBTC so 3 shares are backed by 50 WBTC, borrow all nine pools against the phantom collateral, then `withdrawExactAmount` burns **0 shares** because `amount × 3 / pseudoTotalPool` rounds to 0: ~$260K rescued

**Incident summary:** **`WiseLending`** (`0x84524bAa1951247b3A2617A843e6eCe915Bb9674`, Solidity v0.8.21, opt 200) mints shares as `shares = amount * totalShares / pseudoTotalPool` (MainHelper.sol:55-57). The denominator `pseudoTotalPool` is **not** just what the protocol moved — `syncPool`'s `_cleanUp()` reads the contract's raw ERC20 balance and folds any surplus (`amountContract − (totalPool + bareToken)`) straight into `pseudoTotalPool` (MainHelper.sol:226-255), so a direct token transfer inflates it.

Attack (Ethereum mainnet, fork at **18,342,120**, **13 October 2023**, tx `0x7ac4a98599596adbf12fffa2bd23e2a2d2ac7e8989b6ea043fcc412a29126555`; whitehat `c0ffeebabe.eth`, MEV/attack contract `0x3aa228a80f50763045bdfc45012da124bd0a6809`; ~$260K rescued across 9 assets):
1. Balancer flash loan of **50 WBTC**;
2. opens two positions and deposits **1 wei** of WBTC into each — brand-new pool, `shares <= 1` short-circuit mints **1 share** each;
3. **donates 49.99999998 WBTC** directly to `WiseLending` → next `syncPool` absorbs it → `pseudoTotalPool = 5,000,000,001` wei backed by **3** total shares (~16.67 WBTC per share);
4. **borrows the entire reserves of nine other pools** against the inflated collateral valuation (wstETH, WETH, aEthWETH, DAI, sDAI, aEthDAI, aEthUSDC, aEthUSDT, USDC);
5. `withdrawExactAmount` in ~1/3 chunks: `withdrawShares = amount * 3 / pseudoTotalPool` **rounds down to 0**, pulling real WBTC out while burning **zero** shares — recovers nearly all 50 WBTC;
6. repays the flash loan (~0.015 WBTC residual via Uniswap V3) → walks with all nine borrowed assets (~$260K) for ~0.26 WETH cost.

**Loss: ~$260,000 (rescued by whitehat).** Bug class: **first-depositor/donation share-price inflation + division-rounding share theft (ERC4626-style)**.

| Field | Value |
|---|---|
| Date | October 13, 2023 (fork at **18,342,120**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WiseLending` `0x84524bAa1951247b3A2617A843e6eCe915Bb9674` (v0.8.21, opt 200) |
| Victim pools | WBTC collateral pool + nine borrowable pools |
| Whitehat | `c0ffeebabe.eth` via `0x3aa228a8…6809` |
| Attack tx | `0x7ac4a98599596adbf12fffa2bd23e2a2d2ac7e8989b6ea043fcc412a29126555` |
| Loss | **~$260K (rescued)** |
| Bug class | Donation share-price inflation + rounding |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WiseLending_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WiseLending_exp" (rewrite)

50 WBTC flash → 2× 1-wei deposits → donate 49.99999998 WBTC → pseudoTotalPool 5e9 / 3 shares → borrow 9 pools → zero-share withdraws → **~$260K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-WiseLending_exp` forks Ethereum at block **18,342,120**:

- PoC: pseudoTotalPool `5,000,000,001` wei / 3 shares; ~$260K across 9 assets (tx `0x7ac4a985…6555`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
