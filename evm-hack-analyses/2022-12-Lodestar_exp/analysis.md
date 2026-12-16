# 2022-12 — Lodestar Finance: `GlpDepositor.donate()` pushes sGLP into the ERC-4626 `PlvGlpToken` without minting shares, spiking `totalAssets()/totalSupply()` to 1.83 GLP per plvGLP — collateral overvalued, ~$6.5M borrowed from every pool

**Incident summary:** Lodestar priced its **plvGLP** collateral with a **GLPOracle** that read the on-chain share price of PlutusDAO's **`PlvGlpToken`** (`0x5326E71Ff593Ecc2CF7AcaE5Fe57582D6e74CFF1`, Solidity v0.8.9, optimizer 1, 1000 runs) — an OpenZeppelin ERC-4626 vault whose price-per-share is `totalAssets() / totalSupply()`. The **`GlpDepositor.donate(amount)`** function lets anyone push sGLP into that vault **without minting any plvGLP shares** (`totalAssets()` inherited from ERC-4626 = `_asset.balanceOf(address(this))`). A donation raises the numerator while the denominator stays put, so the reported plvGLP price **spikes inside the same block**.

Attack (Arbitrum, block **45,121,903**, 10 December 2022, tx `0xc523c6307b025ebd9aef155ba792d1ba18d5d83f97c7a846f267d3d9a3004e8c`; attacker EOA `0xc29d94386ff784006ff8461c170d1953cc9e2b5c`):
1. **flash-loans ~$70M** (USDC/WETH/DAI) across Aave, Radiant, three Uniswap V3 pools, a V2 pair, a Curve-style swap-flash-loan, plus 14,960 WETH from the V2 pair;
2. converts everything to **sGLP** via GMX `mintAndStakeGlp(ETH/FRAX/USDC/DAI/USDT)`;
3. uses ~$70M USDC as **honest collateral** on Lodestar's cUSDC market to mint cUSDC, enters the market, then **recursively borrows + re-mints the entire `cplvGLP` supply** (`for (i=0;i<16) { borrow; mint }`) to vacuum up essentially all plvGLP held by the cToken (`cplvGLP` `0xCC25daC54A1a62061b596fD3Baf7D454f34c56fF`; Unitroller `0x8f2354F9464514eFDAe441314b8325E97Bf96cdc`);
4. **donates the freshly minted sGLP** to `GlpDepositor.donate()`, inflating plvGLP's reported price to **1.83 GLP per plvGLP** (collateral suddenly worth 83% more than reality);
5. enters the cplvGLP market and **borrows every asset in Lodestar's pools** (USDC, WETH, MIM, USDT, FRAX, DAI, WBTC) via `borrowAll()`; the flash loans are repaid from the borrowed funds.

**Loss: ~$6.5M drained from Lodestar's lending pools (~2.8M GLP / ~$2.4M of it later flagged recoverable).** Bug class: **single-block price-oracle manipulation of an ERC-4626 vault share price via a donation (`donate()`) that inflates `totalAssets` without minting shares**.

| Field | Value |
|---|---|
| Date | December 10, 2022 (block **45,121,903**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `PlvGlpToken` `0x5326E71Ff593Ecc2CF7AcaE5Fe57582D6e74CFF1` (v0.8.9, opt 1, 1000 runs) + GLPOracle |
| Victim protocol | Lodestar Finance — Unitroller `0x8f2354F9464514eFDAe441314b8325E97Bf96cdc`; borrowable market `cplvGLP` `0xCC25daC54A1a62061b596fD3Baf7D454f34c56fF` |
| Attacker EOA | `0xc29d94386ff784006ff8461c170d1953cc9e2b5c` |
| Flash-loan sources | Aave, Radiant, Uniswap V3 ×3, Uniswap V2 pair (14,960 WETH), Curve-style (~$70M total) |
| Attack tx | `0xc523c6307b025ebd9aef155ba792d1ba18d5d83f97c7a846f267d3d9a3004e8c` |
| Loss | **~$6.5M** (~2.8M GLP; ~$2.4M later flagged recoverable) |
| Bug class | ERC-4626 share-price manipulation via donation (`donate()`) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Lodestar_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **SlowMist** — Lodestar Finance incident analysis — <https://hacked.slowmist.io/>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Lodestar_exp" (rewrite)

Lodestar's GLPOracle read the share price of PlutusDAO's ERC-4626 `PlvGlpToken`: `totalAssets()/totalSupply()`, where `totalAssets()` = `_asset.balanceOf(this)`. `GlpDepositor.donate(amount)` lets anyone push sGLP into the vault without minting shares, raising the numerator only — the price spikes in-block.

1. Flash-loan ~$70M (USDC/WETH/DAI) across Aave, Radiant, Uniswap V3/V2, Curve + 14,960 WETH.
2. Mint sGLP via GMX.
3. Mint cUSDC with ~$70M USDC as honest collateral, then the 16-iteration `borrow; mint` loop grabs nearly all `cplvGLP`.
4. `donate()` the sGLP → plvGLP price = **1.83 GLP/plvGLP**.
5. `borrowAll()` every asset: USDC, WETH, MIM, USDT, FRAX, DAI, WBTC → ~$6.5M; flash loans repaid from proceeds.

---

## 2. SlowMist — Lodestar Finance incident analysis (rewrite)

SlowMist classified the Dec 10 Lodestar drain as oracle manipulation: the attacker inflated the ERC-4626 share price of plvGLP by donating sGLP and then borrowed against it. Estimated loss ~$6.5M, with ~$2.4M of the 2.8M GLP flagged as potentially recoverable.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-Lodestar_exp` forks Arbitrum at block **45,121,903**:

- PoC: ~$70M flash loans across 7 venues → sGLP via GMX → cUSDC collateral → cplvGLP borrow/mint loop ×16 → `donate()` → price 1.83 → `borrowAll()` → **~$6.5M** (tx `0xc523c630…4e8c`).
- Registry notes: PlvGlpToken v0.8.9 opt 1/1000 runs; Lodestar cTokens v0.8.10 opt 1/200 runs; bug class "single-block price-oracle manipulation of an ERC-4626 vault share price via a donation".
