# 2023-06 — Midas Capital: the near-empty fsAMM-HAY-BUSD market (totalSupply ≈ 1,001 wei) gets its underlying donated via the ERC-4626 vault `deposit(assets, receiver = cToken)` — `exchangeRate` jumps to ~2.116e37, a dust cToken balance becomes phantom collateral, and the attacker borrows out fankrBNB/fHAY/fANKR: ~$600K

**Incident summary:** **Midas Capital** (BSC) is a Fuse/Compound-v2 fork: each asset is an isolated `CErc20` market behind `CErc20Delegator`, coordinated by `Comptroller` behind `Unitroller` `0x1851e32F34565cb95754310b031C5a2Fc0a8a905`. Several markets used **ERC-4626-vault-wrapped Thena LP tokens** as cToken underlying; the underlying for `fsAMM-HAY-BUSD` `0xF8527Dc5611B589CbB365aCACaac0d1DC70b25cB` (impl `0x13a2eb85…`, v0.8.10, optimizer 200) is the ERC4626 vault `0x02706A482fc9f6B20238157B56763391a45bE60E` over the Thena `sAMM-HAY/BUSD-T` LP. Compound cToken pricing: **`exchangeRate = (getCash() + totalBorrows − reserves) / totalSupply`** — and `getCash()` is just the market's token balance.

Attack (BSC, block **29,185,768**, June 2023, tx `0x4a304ff08851106691f626045b0f55d403e3a0958363bdf82b96e8ce7209c3a6`; attacker EOA `0x4b92cc3452ef1e37528470495b86d3f976470734`, contract `0xc40119c7269a5fa813d878bf83d14e3462fc8fde`):
1. **mints ~105,924 `fsAMM` cTokens** by depositing 21,184.7 LP-vault shares;
2. **redeems all but 1,001 wei** of those cTokens, leaving the market with `totalSupply ≈ 1,001 wei` and `getCash ≈ 0`;
3. **donates the same 21,184.7 shares back** via the ERC4626 vault's `deposit(assets, receiver = fsAMM_HAY_BUSD)` — crediting `getCash()` without minting cTokens;
4. `exchangeRate = 21,184.7e18 / 1,001 ≈ 2.116e37` (trace snapshot `21163567836568468923536463536463536463` for 1,001 wei) — dust balance valued as tens of thousands of dollars;
5. with that phantom collateral plus a legit flash-loaned ANKR `fANKR` position, **borrows out every market** — `fankrBNB`, `fHAY`, `fANKR` — repays two flash loans (Pancake V2 swap + Algebra/Thena V3 `flash`), keeps **590,964 ANKR + 116 ankrBNB** (~$600K), leaving the pool insolvent.

**Loss: ~$600K (590,964 ANKR + 116 ankrBNB + borrowed HAY/ankrBNB).** Bug class: **Compound/Fuse cToken exchange-rate inflation via direct donation into a market with near-zero `totalSupply`; manipulated collateral → over-borrow → bad debt**.

| Field | Value |
|---|---|
| Date | June 2023 (fork block **29,185,768**) |
| Chain / block | BSC |
| Vulnerable contract | Midas `fsAMM-HAY-BUSD` `0xF8527Dc5611B589CbB365aCACaac0d1DC70b25cB` (impl `0x13a2eb85…`, v0.8.10, opt 200) |
| Root cause locus | `CToken.exchangeRateStoredInternal()` |
| Manipulated underlying | ERC4626 vault `0x02706A482fc9f6B20238157B56763391a45bE60E` (Thena sAMM-HAY/BUSD-T LP) |
| Comptroller | `0x1851e32F34565cb95754310b031C5a2Fc0a8a905` |
| Attacker | EOA `0x4b92cc34…0734` / contract `0xc40119c7…8fde` |
| Attack tx | `0x4a304ff08851106691f626045b0f55d403e3a0958363bdf82b96e8ce7209c3a6` |
| Loss | **~$600K (590,964 ANKR + 116 ankrBNB)** |
| Bug class | Empty-market exchange-rate inflation via ERC4626 donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MidasCapitalXYZ_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MidasCapitalXYZ_exp" (rewrite)

Empty `fsAMM-HAY-BUSD`: mint 105,924 cTokens → redeem to 1,001 wei → donate 21,184.7 vault shares via `deposit(..., receiver=market)` → rate **2.116e37** → borrow fankrBNB/fHAY/fANKR → **590,964 ANKR + 116 ankrBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-MidasCapitalXYZ_exp` forks BSC at block **29,185,768**:

- PoC: donation inflates exchangeRate to 2.116e37 → borrow all markets → **~$600K** (tx `0x4a304ff0…c3a6`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/incorrect-state-transition · vuln/oracle/price-manipulation`.
