# 2026-04 — SingularityDynaVault: Singularity dynBaseUSDCv3 Exploit — totalAssets() Inflation via a Mis-Configured (Fee-Tier-42 / Zero-Liquidity) Oracle Path

**Incident summary:** PermissionedDynaVault (deployed as dynBaseUSDCv3) is an ERC-4626-style multi-asset vault. Its totalAssets() sums the USDC value of every reserve token, pricing each non-USDC token through a UniswapV3Oracle. 1. The oracle is mis-configured. For each non-USDC reserve token, the oracle first asks the Uniswap V3 factory for a direct token/USDC pool at fee tier 42 — a tier that does not exist — and gets address(0). It then falls back to a token/WETH → WETH/USDC two-hop, but the token/WETH pool it finds has zero liquidity, so the staleness/liquidity guard fires and the whole path returns (0, 0) (UniswapV3Oracle.sol:57-91). 2. A zero price is silently accepted. tokenReferenceValue returns (0, blockTimestamp) and DynaVaultLib.tokenValueInQuoteAsset propagates price = 0 with no sanity check (DynaVaultLib.sol:453-457). So every non-USDC reserve — three MetaMorpho vault tokens, a residual vault token, and a Morpho-backed redeemable token — is valued at 0. totalAssets() reports only the vault's idle USDC: in the trace, just 99.949579 USDC (output.txt:3358) against a share supply of ~420,088.99 (

**Loss: ~$413,132 — 413,132.022315 USDC drained from the vault's reserves, plus ~31,174 residual MetaMorpho-A shares forwarded to the receiver.** Bug class: **vuln/oracle/missing-validation · vuln/arithmetic/precision-loss · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Base / fork 45,183,966 → attack 45,183,967 / Apr 2026 |
| Chain / block | Base / fork 45,183,966 → attack 45,183,967 / Apr 2026 |
| Vulnerable contract | PermissionedDynaVault (dynBaseUSDCv3) — 0x67b93f6676bd1911c5FAe7Ffa90fFf5f35E14dCd |
| Victim / pool | dynBaseUSDCv3 = the vulnerable contract itself (0x67b93f66…) |
| Attacker | 0x5C2cbe53f2CE1b58532D4985A9b9d3db87d3Af4c |
| Attacker contract | 0x9ad48257024f8cd3ab7fde97c95950159fcaefae |
| Attack tx | 0x00b949bc3ed3edb58b04faedfbd8eb1db2edceae761382e80fe012919f8d3732 |
| Loss | ~$413,132 — 413,132.022315 USDC drained from the vault's reserves, plus ~31,174 residual MetaMorpho-A shares forwarded to the receiver |
| Bug class | vuln/oracle/missing-validation · vuln/arithmetic/precision-loss · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-SingularityDynaVault_exp/SingularityDynaVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-SingularityDynaVault_exp" (rewrite)

PermissionedDynaVault (deployed as dynBaseUSDCv3) is an ERC-4626-style multi-asset vault. Its totalAssets() sums the USDC value of every reserve token, pricing each non-USDC token through a UniswapV3Oracle. 1. The oracle is mis-configured. For each non-USDC reserve token, the oracle first asks the Uniswap V3 factory for a direct token/USDC pool at fee tier 42 — a tier that does not exist — and gets address(0). It then falls back to a token/WETH → WETH/USDC two-hop, but the token/WETH pool it finds has zero liquidity, so the staleness/liquidity guard fires and the whole path returns (0, 0) (UniswapV3Oracle.sol:57-91). 2. A zero price is silently accepted. tokenReferenceValue returns (0, blockTimestamp) and DynaVaultLib.tokenValueInQuoteAsset propagates price = 0 with no sanity check (DynaVaultLib.sol:453-457). So every non-USDC reserve — three MetaMorpho vault tokens, a residual vault token, and a Morpho-backed redeemable token — is valued at 0. totalAssets() reports only the vault's idle USDC: in the trace, just 99.949579 USDC (output.txt:3358) against a share supply of ~420,088.99 (

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-SingularityDynaVault_exp`: loss ~$413,132 — 413,132.022315 USDC drained from the vault's reserves, plus ~31,174 residual MetaMorpho-A shares forwarded to the receiver; date Base / fork 45,183,966 → attack 45,183,967 / Apr 2026.
- Registry classes: `vuln/oracle/missing-validation · vuln/arithmetic/precision-loss · vuln/logic/price-calculation`.
