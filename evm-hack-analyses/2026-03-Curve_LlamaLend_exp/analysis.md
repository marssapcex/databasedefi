# 2026-03 — Curve_LlamaLend: Curve LlamaLend (Inverse Finance sDOLA market) Exploit — Oracle / Band Manipulation Mass-Liquidation

**Incident summary:** Curve LlamaLend is a lending market where collateral is continuously, automatically "soft-liquidated" inside a specialised AMM (LLAMMA) as the collateral price falls: as the oracle/AMM price drops through a borrower's price *bands*, that borrower's collateral is progressively converted from the collateral token into the borrowed token (crvUSD) inside the AMM. If price drops far enough the position becomes hard-liquidatable — anyone can call liquidate(user), repay the debt, and take the band's contents. This particular market used sDOLA (Inverse Finance's auto-compounding DOLA vault) as collateral. The attacker did not break any single contract; instead they moved the price of sDOLA collateral inside the LLAMMA AMM by force, in one atomic flash-loan transaction: 1. Flash-loan capital — borrow 10,000,000 USDC then 15,986 WETH from Morpho (nested flash loans). 2. Build a crvUSD warchest — mint 25,000,000 crvUSD against the borrowed WETH in a *different* LlamaLend market (the WETH market, Controller 0xA920De…), and assemble sDOLA/DOLA/scrvUSD/alUSD legs through several Curve pools. 3. Cr

**Loss: ~$240,000 — extracted as 227,325.57 DOLA + 6.94 WETH.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/liquidation-logic**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 24,566,937 / Mar 2026 |
| Chain / block | Ethereum mainnet / 24,566,937 / Mar 2026 |
| Vulnerable contract | Curve LlamaLend sDOLA market — Controller 0xaD444663c6C92B497225c6cE65feE2E7F78BFb86 + AMM 0x0079885E248B572CdC4559A8B156745e2d8EA1f7 |
| Victim / pool | 27 honest sDOLA-collateral borrowers in the LlamaLend market |
| Attacker | 0x33a0aab2642c78729873786e5903cc30f9a94be2 |
| Attacker contract | 0xd8E8544E0c808641b9b89dfB285b5655BD5B6982, 0xC6C2fcdf688BAeB7b03D9D9C088c183dbB499ac0 (liquidator) |
| Attack tx | 0xb93506af8f1a39f6a31e2d34f5f6a262c2799fef6e338640f42ab8737ed3d8a4 |
| Loss | ~$240,000 — extracted as 227,325.57 DOLA + 6.94 WETH |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/liquidation-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-Curve_LlamaLend_exp/Curve_LlamaLend_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-Curve_LlamaLend_exp" (rewrite)

Curve LlamaLend is a lending market where collateral is continuously, automatically "soft-liquidated" inside a specialised AMM (LLAMMA) as the collateral price falls: as the oracle/AMM price drops through a borrower's price *bands*, that borrower's collateral is progressively converted from the collateral token into the borrowed token (crvUSD) inside the AMM. If price drops far enough the position becomes hard-liquidatable — anyone can call liquidate(user), repay the debt, and take the band's contents. This particular market used sDOLA (Inverse Finance's auto-compounding DOLA vault) as collateral. The attacker did not break any single contract; instead they moved the price of sDOLA collateral inside the LLAMMA AMM by force, in one atomic flash-loan transaction: 1. Flash-loan capital — borrow 10,000,000 USDC then 15,986 WETH from Morpho (nested flash loans). 2. Build a crvUSD warchest — mint 25,000,000 crvUSD against the borrowed WETH in a *different* LlamaLend market (the WETH market, Controller 0xA920De…), and assemble sDOLA/DOLA/scrvUSD/alUSD legs through several Curve pools. 3. Cr

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-Curve_LlamaLend_exp`: loss ~$240,000 — extracted as 227,325.57 DOLA + 6.94 WETH; date Ethereum mainnet / 24,566,937 / Mar 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/liquidation-logic`.
