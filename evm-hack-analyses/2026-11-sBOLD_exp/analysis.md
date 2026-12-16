# 2026-11 — sBOLD: swap credits BOLD that the approved collateral never paid for

**Incident summary:** sBOLD is an ERC-4626 vault over Liquity V2 BOLD stability pools. swap() is permissionless. It approves a stability-pool token to a fixed 1inch v6 adapter and then only checks that the vault's BOLD balance rose by at least minOut. The adapter's generic swap lets the caller name the executor. The attacker names their own contract, which delivers BOLD from a Liquity trove. The approved collateral is not spent on the first swap, and the second swap pulls the prefunded WETH back out through the leftover approval. Each cycle deposits 9,000,000 BOLD, transfers 4 WETH into the vault so totalAssets counts it, injects BOLD, redeems the shares at the higher rate, and recovers the 4 WETH. After eight cycles the skim is about 21,480 BOLD. Redeeming that BOLD through Liquity's collateral registry pays the three collateral tokens above, and the BOLD balance returns to about zero. A deposit of 8,000,000 BOLD followed by a redeem, with no swap, returns less than was deposited. Offline, from this folder: testExploit asserts the three collateral nets. testControl_DepositRedeemNoProfit asserts a plain d

**Loss: 4.219135442551128639 WETH, 5.768363658222702678 wstETH, and 0.388632737229426117 rETH on one representative transaction. The campaign is reported near $3.43M across about 34 transactions.** Bug class: **vuln/defi/share-inflation · vuln/logic/swap-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 26,441,928 / 2026-11-18 |
| Chain / block | Ethereum mainnet / fork block 26,441,928 / 2026-11-18 |
| Vulnerable contract | sBOLD 0x50bd66d59911f5e086ec87ae43c811e0d059dd11 |
| Loss | 4.219135442551128639 WETH, 5.768363658222702678 wstETH, and 0.388632737229426117 rETH on one representative transaction. The campaign is reported near $3.43M across about 34 transactions |
| Bug class | vuln/defi/share-inflation · vuln/logic/swap-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-sBOLD_exp/sBOLD_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-sBOLD_exp" (rewrite)

sBOLD is an ERC-4626 vault over Liquity V2 BOLD stability pools. swap() is permissionless. It approves a stability-pool token to a fixed 1inch v6 adapter and then only checks that the vault's BOLD balance rose by at least minOut. The adapter's generic swap lets the caller name the executor. The attacker names their own contract, which delivers BOLD from a Liquity trove. The approved collateral is not spent on the first swap, and the second swap pulls the prefunded WETH back out through the leftover approval. Each cycle deposits 9,000,000 BOLD, transfers 4 WETH into the vault so totalAssets counts it, injects BOLD, redeems the shares at the higher rate, and recovers the 4 WETH. After eight cycles the skim is about 21,480 BOLD. Redeeming that BOLD through Liquity's collateral registry pays the three collateral tokens above, and the BOLD balance returns to about zero. A deposit of 8,000,000 BOLD followed by a redeem, with no swap, returns less than was deposited. Offline, from this folder: testExploit asserts the three collateral nets. testControl_DepositRedeemNoProfit asserts a plain d

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-sBOLD_exp`: loss 4.219135442551128639 WETH, 5.768363658222702678 wstETH, and 0.388632737229426117 rETH on one representative transaction. The campaign is reported near $3.43M across about 34 transactions; date Ethereum mainnet / fork block 26,441,928 / 2026-11-18.
- Registry classes: `vuln/defi/share-inflation · vuln/logic/swap-check`.
