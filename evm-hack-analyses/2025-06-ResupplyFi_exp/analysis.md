# 2025-06 — Resupply Finance (ETH): became **first depositor** of an empty CurveLend ERC-4626 vault (2e18 crvUSD assets for 1 wei of shares) → oracle reads `convertToAssets(1e18) ≈ 2e36` → `_exchangeRate = 1e36 / 2e36 = 0` → LTV computes to 0 for any debt → borrow 10M reUSD against 1 wei of collateral: 9,806,396 USDC

**Incident summary:** Resupply is a CDP/lending protocol minting **reUSD**; each `ResupplyPair` (logic `ResupplyPairCore`, `0x6e90c85a495d54c6d7E1f3400FEF1f6e59f86bd6`, Ethereum, Solidity v0.8.28, optimizer 200) is an isolated market accepting ERC-4626 vault shares as collateral — here the brand-new, completely empty CurveLend `crvUSD/wstUSR` vault (`0x01144442fba7aDccB5C9DC9cF33dd009D50A9e1D`, `totalSupply == 0`). The collateral oracle `BasicVaultOracle` (`0xcb7E25fbbd8aFE4ce73D7Dac647dbC3D847F3c82`, BasicVaultOracle.sol:22-24) just reads `convertToAssets(1e18)`. **Attack:** deposit ~2e18 crvUSD assets as **first depositor for exactly 1 wei of shares** → assets-per-share becomes `convertToAssets(1e18) ≈ 2.0e36`. `ResupplyPairCore` inverts that price into its internal exchange rate (**:572**): `_exchangeRate = 1e36 / IOracle(oracle).getPrices(collateral)` → `1e36 / 2e36 = 0` (integer truncation, `UpdateExchangeRate(exchangeRate: 0)`). With `exchangeRate == 0`, `_ltv = ((_borrowerAmount * _exchangeRate * LTV_PRECISION) / EXCHANGE_PRECISION) / _collateralAmount = 0`, and `0 <= _maxLTV (95000)` always passes — the solvency check is defeated for any debt size (empty-vault share-price inflation + rounding to zero; wrong condition).

Attack (Ethereum mainnet, block **22,785,460**, **2025-06-26 01:53:47 UTC**, tx `0xffbbd492e0605a8bb6d490c3cd879e87ff60862b0684160d08fd5711e7a872d3`; attacker EOA `0x6d9f6e900ac2ce6770fd9f04f98b7b0fc355e2ea`, contract `0xf90da523a7c19a0a3d8d4606242c46f1ee459dc7`):
1. with a 4,000 USDC flash loan and zero starting capital, deposits assets into the empty CurveLend vault for 1 wei of shares, inflating its price to ~2e36;
2. the pair's `_exchangeRate` truncates to **0**;
3. borrows against the 1-wei collateral: **+10,000,000 reUSD**, swapped/settled to **9,806,396.36 USDC** (~$9.6M).

**Loss: ~$9.6M (9,806,396.36 USDC).** Bug class: **ERC-4626 first-depositor/empty-vault price inflation + unsafe inverse-price division truncating to zero, defeating the LTV solvency check**.

| Field | Value |
|---|---|
| Date | 2025-06-26 (block **22,785,460**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ResupplyPair` / `ResupplyPairCore` `0x6e90c85a495d54c6d7E1f3400FEF1f6e59f86bd6` (v0.8.28) |
| Faulty oracle | `BasicVaultOracle` `0xcb7E25fbbd8aFE4ce73D7Dac647dbC3D847F3c82` |
| Manipulated collateral | CurveLend crvUSD/wstUSR vault `0x01144442fba7aDccB5C9DC9cF33dd009D50A9e1D` |
| Minted asset | reUSD `0x57aB1E0003F623289CD798B1824Be09a793e4Bec` |
| Attacker | EOA `0x6d9f6e90…e2ea` / contract `0xf90da523…9dc7` |
| Attack tx | `0xffbbd492e0605a8bb6d490c3cd879e87ff60862b0684160d08fd5711e7a872d3` |
| Loss | **~9,806,396.36 USDC (~$9.6M)** |
| Bug class | Exchange-rate truncation to 0 |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-ResupplyFi_exp/ResupplyFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ResupplyFi_exp" (rewrite)

Empty vault: 1 wei shares for 2e18 assets → oracle ≈2e36 → `1e36 / 2e36 = 0` → LTV always 0 → borrow 10M reUSD against 1 wei → 9.8M USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-ResupplyFi_exp` forks Ethereum at block **22,785,460**:

- PoC: exchangeRate 0; **+10,000,000 reUSD → 9,806,396.36 USDC** (tx `0xffbbd492…72d3`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/arithmetic/rounding · vuln/logic/wrong-condition`.
