# 2026-07 — edel-xstock: Edel xStock — ERC4626 convertToAssets Donation Inflates Collateral and Drains Reserves

**Incident summary:** 1. Edel markets treat wrapped xStock tokens (e.g. wGOOGLx) as collateral. Pricing goes through an AaveOracle path that ultimately depends on the wrapper's live convertToAssets() rate. 2. wGOOGLx is a standard ERC4626-style vault over GOOGLx. Donating GOOGLx to the vault increases assets without minting shares, so convertToAssets(shares) jumps. 3. Attack: - Morpho-flash 180,000 USDC, supply as USDC collateral on Edel. - Loop 40×: borrow all wGOOGLx reserve → re-supply via a helper (recursive leverage of the wrapper reserve). - Final borrow of remaining wGOOGLx → redeem to GOOGLx → donate GOOGLx back to wGOOGLx. - Helper now has massively inflated collateral value → borrow remaining USDC + all other wrapped xStock reserves → repay Morpho. 4. Reproduced balances after attack (output.txt): - USDC: 204,215.572188 - wSPYx: 122.20, wQQQx: 62.97, wMSTRx: 293.12, wNVDAx: 99.85, wTSLAx: 37.59 No virtual-offset / totalAssets accounting separation, no max rate change per block, no TWAP on the wrapper rate. 1. Price ERC4626 collateral with a manipulation-resistant rate (internal accounting, virtu

**Loss: 204,215.57 USDC + multi-asset xStock wrappers (wSPYx/wQQQx/wMSTRx/wNVDAx/wTSLAx).** Bug class: **vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Ethereum / 25,434,061 / July 2026 |
| Chain / block | Ethereum / 25,434,061 / July 2026 |
| Vulnerable contract | Edel lending pool (Aave-style) + oracle that values wGOOGLx via ERC4626 convertToAssets() |
| Attacker | 0x58428161bB55c14A413945f06cbDeC157F411C76 |
| Attack tx | 0xe2320086b2815d21b0927839bd0e306466c29a68d38d5361e99dd21ec5472612 |
| Loss | 204,215.57 USDC + multi-asset xStock wrappers (wSPYx/wQQQx/wMSTRx/wNVDAx/wTSLAx) |
| Bug class | vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-edel-xstock_exp/edel-xstock_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-edel-xstock_exp" (rewrite)

1. Edel markets treat wrapped xStock tokens (e.g. wGOOGLx) as collateral. Pricing goes through an AaveOracle path that ultimately depends on the wrapper's live convertToAssets() rate. 2. wGOOGLx is a standard ERC4626-style vault over GOOGLx. Donating GOOGLx to the vault increases assets without minting shares, so convertToAssets(shares) jumps. 3. Attack: - Morpho-flash 180,000 USDC, supply as USDC collateral on Edel. - Loop 40×: borrow all wGOOGLx reserve → re-supply via a helper (recursive leverage of the wrapper reserve). - Final borrow of remaining wGOOGLx → redeem to GOOGLx → donate GOOGLx back to wGOOGLx. - Helper now has massively inflated collateral value → borrow remaining USDC + all other wrapped xStock reserves → repay Morpho. 4. Reproduced balances after attack (output.txt): - USDC: 204,215.572188 - wSPYx: 122.20, wQQQx: 62.97, wMSTRx: 293.12, wNVDAx: 99.85, wTSLAx: 37.59 No virtual-offset / totalAssets accounting separation, no max rate change per block, no TWAP on the wrapper rate. 1. Price ERC4626 collateral with a manipulation-resistant rate (internal accounting, virtu

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-edel-xstock_exp`: loss 204,215.57 USDC + multi-asset xStock wrappers (wSPYx/wQQQx/wMSTRx/wNVDAx/wTSLAx); date Ethereum / 25,434,061 / July 2026.
- Registry classes: `vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack`.
