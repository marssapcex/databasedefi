# 2026-05 — SharwaMarginTrading: Sharwa Margin Trading — Uniswap-V3 spot-price oracle used to value NFT collateral

**Incident summary:** Sharwa's margin-trading protocol accepts ERC-721 collateral (here a Hegic option NFT, tokenId 16129) and values it through a "UniswapModuleWithoutChainlink" module. That module prices the collateral by calling the Uniswap V3 Quoter.quoteExactInput(path, amountIn) — i.e. it converts the collateral's notion into USDC over a single live Uniswap V3 pool (USDC ↔ USDC.e, 0.05% fee). The Quoter returns whatever the pool's current spot state implies, and the module applies no Chainlink cross-check, no TWAP, and no max-deviation bound. The pool in question was thin, so a single large swap moved its price dramatically. The attacker exploited this end-to-end in one transaction. They held the Hegic option NFT and safeTransferFrom'd it into an attack contract whose onERC721Received kicks off a Balancer flash loan of 22,000 USDC. Inside the flash loan they (1) swap the 22k USDC into the thin USDC/USDC.e pool to push its spot price, (2) create a Sharwa margin account and provideERC721 the option — Sharwa now quotes the option's value against the manipulated pool and credits an inflated collateral v

**Loss: ~32.85K USDC (32,850 USDC, 6 decimals).** Bug class: **vuln/oracle/spot-price · vuln/oracle/manipulable-twap · vuln/logic/price-calculation · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Arbitrum One / fork block 458,233,155 / May 2026 |
| Chain / block | Arbitrum One / fork block 458,233,155 / May 2026 |
| Vulnerable contract | UniswapModuleWithoutChainlink — 0x729cf665c09ef112c607290415a566fffa45826f (Sharwa margin collateral-pricing module) |
| Attacker | 0x4551835e7C40d2A3D407C89D6a91eFF98285C681 |
| Attacker contract | 0x7e3c13314ceefc7578242d5eae9ed4dcbeb8d377 |
| Attack tx | 0x05cfcfe9bdf8d19aaea3ba417e6559aee37c82120974e75335d06e56030f4dad |
| Loss | ~32.85K USDC (32,850 USDC, 6 decimals) |
| Bug class | vuln/oracle/spot-price · vuln/oracle/manipulable-twap · vuln/logic/price-calculation · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SharwaMarginTrading_exp/SharwaMarginTrading_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SharwaMarginTrading_exp" (rewrite)

Sharwa's margin-trading protocol accepts ERC-721 collateral (here a Hegic option NFT, tokenId 16129) and values it through a "UniswapModuleWithoutChainlink" module. That module prices the collateral by calling the Uniswap V3 Quoter.quoteExactInput(path, amountIn) — i.e. it converts the collateral's notion into USDC over a single live Uniswap V3 pool (USDC ↔ USDC.e, 0.05% fee). The Quoter returns whatever the pool's current spot state implies, and the module applies no Chainlink cross-check, no TWAP, and no max-deviation bound. The pool in question was thin, so a single large swap moved its price dramatically. The attacker exploited this end-to-end in one transaction. They held the Hegic option NFT and safeTransferFrom'd it into an attack contract whose onERC721Received kicks off a Balancer flash loan of 22,000 USDC. Inside the flash loan they (1) swap the 22k USDC into the thin USDC/USDC.e pool to push its spot price, (2) create a Sharwa margin account and provideERC721 the option — Sharwa now quotes the option's value against the manipulated pool and credits an inflated collateral v

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SharwaMarginTrading_exp`: loss ~32.85K USDC (32,850 USDC, 6 decimals); date Arbitrum One / fork block 458,233,155 / May 2026.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/manipulable-twap · vuln/logic/price-calculation · vuln/governance/flash-loan-attack`.
