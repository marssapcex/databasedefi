# 2022-08 — MakerDAO PSM / CDP 28311: a pre-authorized vault authority lets the attacker close the CDP for free and arbitrage the LP collateral through the USDC PSM for 151,669 USDC

**Incident summary:** This is the companion to the registry's `2022-08-Circle_exp1` (MakerDAO `UNIV2DAIUSDC-A` CDP `28311`). On **17 August 2022** (fork at block **15,354,437**, the block of the attack minus 1) the same attacker setup — EOA `0xdfDea277f6b44270bcb804997d1E6Cc4ad8407dB`, contract **`0xfd51531B26f9bE08240f7459EeA5BE80D5B047D9`** — exploited the fact that the attacker contract was itself the **pre-authorized owner/authority of the CDP**: the CDP could be **closed for free** using a **Maker DAI flash loan**, its **UNIV2 DAI/USDC LP** collateral (`0xAE461cA67B15dc8dc81CE7615e0320dA1A9aB8D5`) **redeemed and arbitraged through the MakerDAO USDC PSM** (`DssPsm` `0x89B78CfA322F6C5dE0aBcEecab66Aee45393cC5A`, `AuthGemJoin5` `0x0A59649758aa4d66E25f08Dd01271e891fe52199`). Net extraction: **151,669.858678 USDC** (~$151.67K) — tx `0xf1818f62c635e5c80ef16b7857da812c74ce330ebed46682b4d173bffe84c666`. The registry's bug class: **"mis-administered CDP / leaked vault authority — attacker-owned vault closed for free using a flash loan, then its LP collateral redeemed and arbitraged through the MakerDAO PSM"**. Victims: the MakerDAO CDP #28311 (ilk `UNIV2DAIUSDC-A`, urn `0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc`). Compilers: `AuthGemJoin5`/`DssPsm` v0.6.7 (opt 0), `GemJoin` v0.5.12, `UniswapV2Pair` v0.5.16 (opt 1, 999,999 runs); PoC pragma ≥0.8.15.

| Field | Value |
|---|---|
| Date | 17 August 2022 (fork at block **15,354,437**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MakerDAO `UNIV2DAIUSDC-A` LP collateral / PSM plumbing — `AuthGemJoin5` `0x0A59649758aa4d66E25f08Dd01271e891fe52199`, `DssPsm` `0x89B78CfA322F6C5dE0aBcEecab66Aee45393cC5A` |
| Victim collateral / CDP | MakerDAO CDP **#28311** (ilk `UNIV2DAIUSDC-A`), urn `0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc`; LP burned: UNIV2 DAI/USDC `0xAE461cA67B15dc8dc81CE7615e0320dA1A9aB8D5` |
| Attacker | EOA `0xdfDea277f6b44270bcb804997d1E6Cc4ad8407dB`; contract `0xfd51531B26f9bE08240f7459EeA5BE80D5B047D9` (the pre-authorized CDP owner) + PoC test contract |
| Attack tx | `0xf1818f62c635e5c80ef16b7857da812c74ce330ebed46682b4d173bffe84c666` |
| Loss | **~$151.67K** — 151,669.858678 USDC netted by the attacker |
| Bug class | Mis-administered CDP / leaked vault authority — attacker-owned vault closed for free using a flash loan, then its LP collateral redeemed and arbitraged through the MakerDAO PSM |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *Circle_exp2* (MakerDAO PSM) reproduction — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up and reproduction notes (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Circle_exp2" (rewrite)

**Setup.** Same actors as `Circle_exp1`: EOA `0xdfDea277…07dB`, contract `0xfd51531B26f9bE08240f7459EeA5BE80D5B047D9` — which is also the **CDP 28311 authority** (`0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc` urn, ilk `UNIV2DAIUSDC-A`). Fork is pinned at block **15,354,437** (block of attack − 1).

**Flow.**
1. Take a **DAI flash loan** (Maker `DssFlash` / `FlashLender`) to cover the CDP's debt.
2. As the **pre-authorized owner**, **close the vault for free**: repay the DAI debt and withdraw the **UNIV2 DAI/USDC LP** collateral `0xAE461cA6…8D5` via `GemJoin` `0xA8159866…4327` / `AuthGemJoin5` `0x0A596497…2199`.
3. **Redeem the LP** into DAI + USDC and **arbitrage through the MakerDAO USDC PSM** (`DssPsm` `0x89B78CfA…cC5A`): swap USDC→DAI at the fixed 1:1 PSM rate (`tin`/`tout` = 0), netting **151,669.858678 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-Circle_exp2` forks mainnet at block **15,354,437**:

- The PoC closes CDP #28311 as its authority `0xfd51531B…47D9` with a **flash loan**, redeeming the **UNIV2 DAI/USDC LP** and routing through the **USDC PSM** (`0x89B78CfA…cC5A`, `AuthGemJoin5` `0x0A596497…2199`) for a net **151,669.858678 USDC** (tx `0xf1818f62…c666`).
- Compilers: `AuthGemJoin5`/`DssPsm` v0.6.7 (opt 0), `GemJoin` v0.5.12, `UniswapV2Pair` v0.5.16 (opt 1, 999999 runs); PoC pragma ≥0.8.15.
- Registry notes: bug class "mis-administered CDP / leaked vault authority — attacker-owned vault closed for free using a flash loan, then its LP collateral redeemed and arbitraged through the MakerDAO PSM".
