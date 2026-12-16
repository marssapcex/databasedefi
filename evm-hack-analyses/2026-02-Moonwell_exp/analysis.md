# 2026-02 — Moonwell: Moonwell cbETH Oracle Incident — Mispriced Collateral Enables Near-Free Liquidation

**Incident summary:** Moonwell (a Compound-v2 fork on Base) values collateral and debt for liquidations through its ChainlinkOracle. For cbETH that oracle reads a ChainlinkOEVWrapper, which in turn reads the Chainlink cbETH/USD aggregator. During this incident the underlying aggregator returned a grossly wrong answer — 1122662744874806300 = $1.1227 — while WETH was correctly $1,965.58. The real cbETH price was ≈ $2,272 (cbETH trades at a small premium to ETH). Moonwell's oracle has no sanity bound: it only requires answer > 0. So the $1.12 price flowed straight into the Comptroller's seize formula (liquidateCalculateSeizeTokens): With priceCollateral (cbETH) ≈ 2,024× too small, the seize amount is ≈ 2,024× too large. Every cbETH-collateralised borrower also instantly showed a massive account "shortfall," making them liquidatable. The attacker: 1. Flash-borrows 0.129906 WETH from an Aerodrome CL pool. 2. Calls mWETH.liquidateBorrow(victim, 0.1299 WETH, mcbETH) — repaying ~$255 of the victim's 2,227.59 WETH debt and seizing essentially the victim's entire cbETH position (1,245,281,245,597 mcbETH). 3. Redeem

**Loss: ~$1.78M protocol-wide bad debt (cbETH $1.03M, WETH $479K, USDC $233K, EURC, cbBTC, cbXRP, DAI, USDS, AERO, MORPHO, wstETH). This single PoC tx nets 272.296 WETH profit..** Bug class: **vuln/oracle/stale-price · vuln/oracle/missing-validation**.

| Field | Value |
|---|---|
| Date | Base / ≈ block 42,194,664 (block ts 1771178675) / 2026-02-15 |
| Chain / block | Base / ≈ block 42,194,664 (block ts 1771178675) / 2026-02-15 |
| Vulnerable contract | Moonwell ChainlinkOracle — 0xEC942bE8A8114bFD0396A5052c36027f2cA6a9d0 (Base). The cbETH feed routes through ChainlinkOEVWrapper 0x67996D1ff7a3711a91E2839d1059Fcb950C0495D. |
| Victim / pool | 0x4C1A699166CD60473040d0618C47Ad82251B9D0f — held cbETH collateral in mcbETH, borrowed 2,227.59 WETH from mWETH. |
| Attacker | 0x0100ab3021dE6e00c39BE16424472164c281C308 |
| Attacker contract | 0x083CfA7FD187Be983ce5D519fE7ae78357779998 (PoC redeploys it; in-trace 0x5615dEB7…23b72f) |
| Attack tx | 0x2f4ff77c77ce2a52c80fcd59a4cac4b05f4285afe1f3b92118b0a004a325953c |
| Loss | ~$1.78M protocol-wide bad debt (cbETH $1.03M, WETH $479K, USDC $233K, EURC, cbBTC, cbXRP, DAI, USDS, AERO, MORPHO, wstETH). This single PoC tx nets 272.296 WETH profit. |
| Bug class | vuln/oracle/stale-price · vuln/oracle/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-02-Moonwell_exp/Moonwell_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-02-Moonwell_exp" (rewrite)

Moonwell (a Compound-v2 fork on Base) values collateral and debt for liquidations through its ChainlinkOracle. For cbETH that oracle reads a ChainlinkOEVWrapper, which in turn reads the Chainlink cbETH/USD aggregator. During this incident the underlying aggregator returned a grossly wrong answer — 1122662744874806300 = $1.1227 — while WETH was correctly $1,965.58. The real cbETH price was ≈ $2,272 (cbETH trades at a small premium to ETH). Moonwell's oracle has no sanity bound: it only requires answer > 0. So the $1.12 price flowed straight into the Comptroller's seize formula (liquidateCalculateSeizeTokens): With priceCollateral (cbETH) ≈ 2,024× too small, the seize amount is ≈ 2,024× too large. Every cbETH-collateralised borrower also instantly showed a massive account "shortfall," making them liquidatable. The attacker: 1. Flash-borrows 0.129906 WETH from an Aerodrome CL pool. 2. Calls mWETH.liquidateBorrow(victim, 0.1299 WETH, mcbETH) — repaying ~$255 of the victim's 2,227.59 WETH debt and seizing essentially the victim's entire cbETH position (1,245,281,245,597 mcbETH). 3. Redeem

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-02-Moonwell_exp`: loss ~$1.78M protocol-wide bad debt (cbETH $1.03M, WETH $479K, USDC $233K, EURC, cbBTC, cbXRP, DAI, USDS, AERO, MORPHO, wstETH). This single PoC tx nets 272.296 WETH profit.; date Base / ≈ block 42,194,664 (block ts 1771178675) / 2026-02-15.
- Registry classes: `vuln/oracle/stale-price · vuln/oracle/missing-validation`.
