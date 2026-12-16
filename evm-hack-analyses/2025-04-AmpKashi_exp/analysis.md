# 2025-04 — AmpKashi (Kashi AMP/USDC) (ETH): `borrow()`'s `solvent` check uses a **stored exchange rate derived from spot reserves that is never refreshed inside `borrow()`** — flash 4.71 WETH to pump AMP's spot price across three thin pools, then borrow USDC against inflated AMP collateral: 572.31 USDC

**Incident summary:** Kashi is SushiSwap's isolated-pair lending protocol on BentoBox (shares accounting). Each market is a thin `KashiPairMediumRiskV1` clone holding a collateral token (AMP) and lending an asset (USDC), tracking `userCollateralShare` / `userBorrowPart` and pricing collateral with an external `IOracle` plus an `exchangeRate` storage variable. **The fatal design choice is in `borrow()`**: it calls `accrue()` (interest only) and then runs the `solvent` modifier, which evaluates `_isSolvent(msg.sender, false, exchangeRate)` using a **stored, spot-reserves-derived exchange rate that is never refreshed inside `borrow()`** — so a flash-manipulated AMP spot price is accepted (oracle/price-manipulation, spot-price, stale-price, flash-loan). Contract: `KashiPairMediumRiskV1` AMP/USDC pair `0x63d4026cBC902E538618b9Aa51A4D05Ef48ef5a4` (v0.6.12, optimizer 350 runs; `Amp` v0.6.10).

Attack (Ethereum mainnet, block **22,217,307**, **April 2025**, tx `0x21c91633ca99b991b3ba20e02b12bbeef187fd3fea756cece4748c2ee0173db3`; attacker EOA `0xdA9d65086A986624cbf71989118938f0CF9a0c68`, contract `0x7132492aF58aB4c8787b381Da997dfaEb3cA5f85`):
1. flash-borrows **4.71 WETH** from the Balancer Vault (zero-fee tier);
2. drives AMP's spot price up across three thin pools — Uniswap V3 1% AMP/WETH, Uniswap V2 AMP/WETH, SushiSwap AMP/WETH;
3. deposits the inflated AMP as collateral and calls `borrow()` — the stale `exchangeRate` passes the solvency check;
4. borrows USDC, unwinds, repays the flash; attacker USDC **597.007507 → 1,169.319062**, net **+572.311556 USDC** (~572.31 USDC).

**Loss: 572.31 USDC.** Bug class: **solvency check borrows against a stored, spot-reserves-derived exchange rate that is never refreshed inside `borrow()`**.

| Field | Value |
|---|---|
| Date | April 2025 (block **22,217,307**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `KashiPairMediumRiskV1` `0x63d4026cBC902E538618b9Aa51A4D05Ef48ef5a4` (v0.6.12) |
| Attacker | EOA `0xdA9d6508…0c68` / contract `0x7132492a…5f85` |
| Attack tx | `0x21c91633ca99b991b3ba20e02b12bbeef187fd3fea756cece4748c2ee0173db3` |
| Loss | **+572.31 USDC** |
| Bug class | Spot exchange-rate oracle manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-AmpKashi_exp/AmpKashi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AmpKashi_exp" (rewrite)

Flash 4.71 WETH → pump AMP across 3 pools → collateral + `borrow()` on stale exchangeRate → +572 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-AmpKashi_exp` forks Ethereum at block **22,217,307**:

- PoC: 4.71 WETH Balancer flash; **+572.311556 USDC** (tx `0x21c91633…73db3`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/oracle/stale-price · vuln/defi/flash-loan-attack`.
