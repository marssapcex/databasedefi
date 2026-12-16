# 2023-10 — Kerberus (kTAF): Compound-v2 `exchangeRate = (cash + borrows − reserves) / totalSupply` on a market with only 3,300 TAF cash — mint then redeem all but **2 wei** of cTAF and transfer the redeemed TAF **back** to `kTAF`: the rate explodes to 1.65e39, 2 wei of cTAF become $3,300 of collateral, borrow 1,320 DAI per loop, then `redeemUnderlying` the TAF back out: 8,187.51 DAI drained

**Incident summary:** **`kTAF`** (`0xf5140fC35C6f94D02d7466f793fEB0216082d7E5`, Solidity v0.5.12, opt 200) is a textbook Compound v2 `CErc20Immutable` market whose exchange rate is computed live: `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply` (lines 1418-1447), `cash = TAF.balanceOf(kTAF)`. Two facts make it lethal: the market is tiny (**3,300 TAF** cash at the fork block), and the rate is **donation-driven** — `cash` is just the raw balance, so any direct TAF transfer inflates it while redeeming shrinks `totalSupply`. `TAF` (`0xf573E6740045b5387F6d36a26B102C2adF639af5`, AssetToken v0.5.16) and DAI both price at $1 in the Comptroller, `kTAF` collateral factor 80%.

Attack (Ethereum mainnet, fork block **18,385,885**, October 2023, tx `0x325999373f1aae98db2d89662ff1afbe0c842736f7564d16a7b52bf5c777d3a4`; attacker EOA `0x9b99d7ce9e39c68ab93348fd31fd4c99f79e4b19`, contract `0xa6d35c97bd00b99a962393408aaa9eb275a45c5e`; drained market `kDAI` `0xE5C6c14F466A4F3A73eCEc7F3aAaA15c5EcBc769`; Balancer flash 4,000 DAI):
1. mint `kTAF` with 3,300 TAF (→ 1.65e13 cTAF wei), then **redeem all but 2 wei** of cTAF and **transfer the redeemed TAF straight back into `kTAF`** — `cash` ~3,300 TAF, `totalSupply` = 2 wei → exchange rate mantissa **1.65e39**;
2. those 2 wei of cTAF value at `2 × 1.65e39 / 1e18 = 3.3e21` = **3,300 TAF = $3,300** collateral → 80% CF backs a **1,320 DAI** borrow;
3. immediately `redeemUnderlying(3,300 TAF)` pulls all TAF back out (burning the 2 wei) leaving zero collateral — the DAI was already borrowed;
4. loops: **8,187.51 DAI** of `kDAI` cash drained (+ **3,300 TAF** retained), net **+4,187.51 DAI** above the loan.

**Loss: ~$8.19K (8,187.51 DAI).** Bug class: **Compound-fork donation/exchange-rate manipulation → under-collateralized borrow (collateral mirage)**.

| Field | Value |
|---|---|
| Date | October 2023 (fork block **18,385,885**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `kTAF` `0xf5140fC35C6f94D02d7466f793fEB0216082d7E5` (v0.5.12, opt 200) |
| Drained market | `kDAI` `0xE5C6c14F466A4F3A73eCEc7F3aAaA15c5EcBc769` |
| Collateral underlying | TAF `0xf573E674…9af5`; Comptroller `0x959Fb43E…41b3` |
| Attacker | EOA `0x9b99d7ce…4b19` / contract `0xa6d35c97…c5e` |
| Attack tx | `0x325999373f1aae98db2d89662ff1afbe0c842736f7564d16a7b52bf5c777d3a4` |
| Loss | **8,187.51 DAI (~$8.19K)** |
| Bug class | Tiny-market exchange-rate donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *kTAF_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "kTAF_exp" (rewrite)

Redeem to 2 wei cTAF + donate TAF back → rate 1.65e39 → 3,300 TAF phantom → borrow 1,320 DAI loop → **8,187.51 DAI** drained.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-kTAF_exp` forks Ethereum at block **18,385,885**:

- PoC: +4,187.51 DAI over the 4,000 DAI loan; +3,300 TAF; **8,187.51 DAI** loss (tx `0x32599937…d3a4`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/price-calculation`.
