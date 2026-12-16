# 2025-07 — GMX v1 (Arbitrum): the Vault recomputes `globalShortAveragePrice` **only when a short is opened**, never on close — repeatedly open/close BTC shorts to ratchet the average price down 1.087e35 → 1.122e33, inflating short-loss `delta` in AUM from ~$105K to ~$1.49B, mint GLP cheap and redeem across all pool tokens: ~$41M

**Incident summary:** GMX v1 is a perpetual DEX on Arbitrum whose liquidity sits in a single **Vault** (`0x489ee077994B6658eAfA855C308275EAd8097C4A`, Solidity v0.6.12 optimizer 1 run) holding a basket (WETH, BTC/WBTC, USDC, USDe, LINK, UNI, USDT, FRAX, DAI); LPs mint **GLP** (`0x4277f8F2c384827B5273592FF7CeBd9f2C1ac258`) as a pro-rata claim, priced `glpPrice = AUM / glpTotalSupply`, `mintAmount = depositUsd × glpSupply / AUM`, `redeemAmount = glpAmount × AUM / glpSupply`. AUM includes the **aggregate unrealised PnL of all shorts**: `delta = globalShortSize × |globalShortAveragePrice − markPrice| / globalShortAveragePrice`, added when shorts lose. **The flaw:** the Vault recomputes `globalShortAveragePrices[token]` **only when a short is opened** (`increasePosition`, Vault.sol:1336); when a short is *closed* it only shrinks the size (`_decreaseGlobalShortSize`, :1399) — **the average price is never re-derived**. The open-side formula `nextAveragePrice = nextPrice × nextSize / (nextSize ± delta)` (:1654) is convex, and with a self-chosen mark price can be driven arbitrarily small (stale/asymmetric global-short accounting; reentrancy-assisted price ratcheting via `gmxPositionCallback`).

Attack (Arbitrum One, fork at **355,878,384** (attack block 355,878,385), **2025-07-09** 12:22 UTC; first leg tx `0x0b8cd648fb585bc3d421fc02150013eab79e211ef8d1c68100f2820ce90a4712`; enabling contracts OrderBook `0x09f77E…2ACB`, PositionRouter `0xb87a43…09868`, PositionManager `0x75E42e…4A0C`, ShortsTracker `0xf58eEc…434da`, FastPriceFeed `0x11D628…3BB7`):
1. repeatedly opens/closes BTC shorts (reentering through `gmxPositionCallback`), ratcheting `globalShortAveragePrice` for BTC from **1.087e35 → 1.122e33** (~97% collapse);
2. since that price sits in the `delta` denominator, the fictitious "short loss" in AUM explodes from ~**$105K to ~$1.49 billion** — GLP NAV inflated by orders of magnitude;
3. mints GLP with a small flash-loaned USDC deposit, then **redeems across every pool token** — walking away with **~$41M** (~$41.1M) of real reserves.

**Loss: ~$41M.** Bug class: **stale/asymmetric global-short accounting → manipulable share (GLP) price; reentrancy-assisted price ratcheting**.

| Field | Value |
|---|---|
| Date | 2025-07-09 (block **355,878,385**) |
| Chain / block | Arbitrum One |
| Vulnerable contracts | GMX v1 Vault `0x489ee077994B6658eAfA855C308275EAd8097C4A`; GlpManager |
| Victim pool | GLP pool (Vault); GLP `0x4277f8F2c384827B5273592FF7CeBd9f2C1ac258` |
| Attack tx (first leg) | `0x0b8cd648fb585bc3d421fc02150013eab79e211ef8d1c68100f2820ce90a4712` |
| Loss | **~$41M** |
| Bug class | Stale globalShortAveragePrice |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-gmx_exp/gmx_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "gmx_exp" (rewrite)

Open/close BTC shorts ratchets `globalShortAveragePrice` 1.087e35→1.122e33 → AUM fake short loss $1.49B → mint GLP → redeem 9 tokens → ~$41M.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-gmx_exp` forks Arbitrum One at block **355,878,384**:

- PoC: average price collapse ~97%; AUM delta $105K → $1.49B; **~$41M** drained (tx `0x0b8cd648…4712` first leg).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/reentrancy/single-function · vuln/logic/state-update`.
