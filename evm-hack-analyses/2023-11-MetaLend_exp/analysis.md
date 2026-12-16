# 2023-11 — MetaLend (CREAM fork): seed the `mETH` market with 1 ETH, `redeem` down to `totalSupply = 2`, then `selfdestruct`-donate ~100 ETH — `getCash()` reads `address(this).balance` so cash inflates without minting cToken; exchange rate hits 5e37, the 2 cTokens become ~50 ETH collateral and borrow the whole `mWBTC` cash: 1.984 WETH

**Incident summary:** MetaLend is a Compound-V2/CREAM fork: each market's **exchange rate** is `(cash + totalBorrows − totalReserves) / totalCTokenSupply`. Two facts compose: (1) **`redeem` rounds the burned supply down**, letting the attacker drain a freshly seeded market to a non-zero but minuscule supply (`totalSupply = 2` cToken units, 8 decimals); (2) **the `mETH` market (`0x5578f2E245e932a599c46215a0cA88707230F17B`) holds the chain's native asset and reads cash via `getCash()` (`address(this).balance`)**, so a raw ETH **`selfdestruct`** transfer inflates `cash` **without minting any cToken**. Seeding `mETH` with 1 ETH, redeeming to `totalSupply = 2`, and `selfdestruct`-donating ~100 ETH drives the exchange rate to `5e37` mantissa — each of the 2 cTokens worth ~50 ETH of collateral — which collateralises a borrow draining the entire `mWBTC` market (`0x0D8Df79195EC37C6cD53036f9F8eE0c24b23601E`, 0.10999999 WBTC cash). The donated ETH is recovered via `redeemUnderlying`.

Attack (Ethereum mainnet, fork block **18,648,753**, ~**25 November 2023**, tx `0x4c684fb2618c29743531dec9253ede1b757bda0b323dc2f305e3b50ab1773da7`; attacker EOA `0x0c06340f5024c114fe196fcb38e42d20ab00f6eb`, contract `0x80a6419cb8e7d1ef1af074368f7eace1ae2358ca`; Comptroller `0x0ee4b2C533ED3fFbd9f04CD7E812A4041bbE89f6`; Spark/Aave-V3 pool flashLoanSimple, premium 0): seed → redeem to 2 → `selfdestruct` ~100 ETH → exchange rate 5e37 → borrow all WBTC → swap to WETH → **+1.9841441 WETH (~$4K)**; the protocol loses its entire `mWBTC` cash as bad debt.

**Loss: ~$4K (1.9841441 WETH; 0.10999999 WBTC drained).** Bug class: **empty-market share-price inflation/first-depositor donation attack (rounding + `selfdestruct` cash injection)**.

| Field | Value |
|---|---|
| Date | ~Nov 25, 2023 (fork block **18,648,753**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `mETH` market `0x5578f2E245e932a599c46215a0cA88707230F17B` (CEther-style) |
| Drained market | `mWBTC` `0x0D8Df79195EC37C6cD53036f9F8eE0c24b23601E` (0.11 WBTC cash) |
| Comptroller | `0x0ee4b2C533ED3fFbd9f04CD7E812A4041bbE89f6` |
| Attacker | EOA `0x0c06340f…f6eb` / contract `0x80a6419c…58ca` |
| Attack tx | `0x4c684fb2618c29743531dec9253ede1b757bda0b323dc2f305e3b50ab1773da7` |
| Loss | **+1.9841441 WETH (~$4K)** |
| Bug class | `selfdestruct` ETH donation inflates mETH exchange rate |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MetaLend_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MetaLend_exp" (rewrite)

Seed mETH, redeem to 2 cTokens, selfdestruct ~100 ETH → rate 5e37 → borrow all mWBTC → **+1.9841441 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-MetaLend_exp` forks Ethereum at block **18,648,753**:

- PoC: exchange rate 5e37; mWBTC 0.10999999 WBTC drained; net **1.9841441 WETH** (tx `0x4c684fb2…3da7`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/price-calculation`.
