# 2022-08 — MakerDAO UNIV2DAIUSDC CDP: `frob` closes the vault by repaying 50K DAI while handing back the LP collateral worth far more (50,562 USDC extracted)

**Incident summary:** The registry's `2022-08-Circle_exp1` entry reproduces a **MakerDAO CDP accounting exploit** on the **`UNIV2DAIUSDC-A`** collateral vault — the collateral is the **Uniswap V2 DAI/USDC LP token** `0xAE461cA67B15dc8dc81CE7615e0320dA1A9aB8D5`, held in **CDP `28311`** (urn `0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc`, owner authority `0xfd51531b26f9Be08240f7459Eea5BE80D5B047D9` — the same address as the attacker contract). On a mainnet fork **1 block before block 15,331,020** (Aug 2022), the attacker:
1. takes a **zero-fee DAI flash loan** from Maker's **`FlashLender` (DssFlash)** `0x1EB4CF3A948E7D72A198fe073cCb8C7a948cD853`;
2. calls into the Maker core (`Vat` `0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B`, via `DssCdpManager` `0x5ef30b9986345249bc32d8928B7ee64DE9435E39` / `GemJoin` `0xA81598667AC561986b70ae11bBE2dd5348ed4327` / `DaiJoin` `0x9759A6Ac90977b93B58547b4A71c78317f391A28`): the CDP position is **freed (`frob`) by repaying a `dart` denominated in DAI while the freed collateral (`dink`, the LP token) is worth far more than the debt repaid**; the position is then closed and the **LP collateral withdrawn**;
3. the LP token is burned/redeemed into DAI + USDC via the pair, and arbitraged to USDC — netting **50,562.51 USDC** (~$50.5K) from the single CDP's collateral position. The tx is `0xa4e650772f6e6b7ecc0964fe4c3854850669d1467570a2fa2b6edfa0f112c4b7` (attacker EOA `0xdfdEa277f6b44270bCb804997d1e6CC4aD8407Db`, contract `0xfd51531b26f9Be08240f7459Eea5BE80D5B047D9`).

As the registry frames it, the bug class is **"accounting / collateral mis-valuation in a CDP vault — debt position is freed by repaying a `dart` denominated in DAI while the freed collateral (`dink`, an LP token) is worth far more than the debt repaid."** The paired registry entry `2022-08-Circle_exp2` (same address pair, 17 August 2022, tx `0xf1818f62c635e5c80ef16b7857da812c74ce330ebed46682b4d173bffe84c666`) demonstrates the sequel: the same attacker-owned CDP is **closed for free** thanks to a **pre-authorized vault authority** (`0xfd51531B…47D9` was both the CDP's authority and the attacker contract), the LP collateral redeemed and **arbitraged through MakerDAO's USDC PSM** (`DssPsm` `0x89B78CfA322F6C5dE0aBcEecab66Aee45393cC5A`, `AuthGemJoin5` `0x0A59649758aa4d66E25f08Dd01271e891fe52199`) for **151,669.86 USDC**. The two are the same root situation: a **mis-administered CDP / leaked vault authority** — when the vault's authority is the attacker's own contract, the attacker can close the vault (repaying only the DAI debt, taking the valuable LP collateral) and cash out through the PSM; Maker's audit-fixed code did exactly what the authority allowed. (Registry compilers: victim contracts 0.5.12 / 0.5.16 / 0.6.7; PoC Solidity 0.8.34.)

| Field | Value |
|---|---|
| Date | ~August 2022 (fork at block **15,331,019**, 1 block before 15,331,020) |
| Chain / block | Ethereum mainnet |
| Vulnerable system | MakerDAO `UNIV2DAIUSDC-A` collateral vault — LP token `0xAE461cA67B15dc8dc81CE7615e0320dA1A9aB8D5`; CDP `28311`, urn `0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc` |
| Maker contracts touched | Vat `0x35D1b3F3D7966A1DFe207aa4514C12a259A0492B`, DssCdpManager `0x5ef30b9986345249bc32d8928B7ee64DE9435E39`, DaiJoin `0x9759A6Ac90977b93B58547b4A71c78317f391A28`, GemJoin `0xA81598667AC561986b70ae11bBE2dd5348ed4327`, DssPsm `0x89B78CfA322F6C5dE0aBcEecab66Aee45393cC5A`, AuthGemJoin5 `0x0A59649758aa4d66E25f08Dd01271e891fe52199` |
| Flash-loan source | Maker `FlashLender` (DssFlash) `0x1EB4CF3A948E7D72A198fe073cCb8C7a948cD853` (DAI flash loan, 0 fee) |
| Attacker | EOA `0xdfdEa277f6b44270bCb804997d1e6CC4aD8407Db`; contract `0xfd51531b26f9Be08240f7459Eea5BE80D5B047D9` (also held the CDP authority) |
| Attack tx | `0xa4e650772f6e6b7ecc0964fe4c3854850669d1467570a2fa2b6edfa0f112c4b7` |
| Loss | **~$50.5K** — 50,562.51 USDC extracted from the single CDP's collateral position |
| Bug class | Accounting / collateral mis-valuation in a CDP vault — debt position is freed by repaying a `dart` denominated in DAI while the freed collateral (`dink`, an LP token) is worth far more than the debt repaid |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *Circle_exp1* (MakerDAO UNIV2DAIUSDC CDP) reproduction — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up and reproduction notes (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Circle_exp1" (rewrite)

**Setup.** The fork is pinned at block **15,331,019** (one block before 15,331,020, Aug 2022). The victim position is **MakerDAO CDP `28311`** on the `UNIV2DAIUSDC-A` ilk whose collateral is the **Uniswap V2 DAI/USDC LP** `0xAE461cA67B15dc8dc81CE7615e0320dA1A9aB8D5`; the urn is `0x5e33F5A7Dc9c314AbA9Ab4e7c98f2cB7b05f5CCc` and the owner authority is `0xfd51531b26f9Be08240f7459Eea5BE80D5B047D9`.

**Flow.**
1. Flash-borrow DAI from the Maker **FlashLender** (`DssFlash`) `0x1EB4CF3A…D853` (zero fee).
2. Interact with the Maker core (`Vat`, `DssCdpManager`, `GemJoin`, `DaiJoin`): the position is **freed (`frob`) by repaying the DAI `dart`** while the freed collateral — `dink` of the DAI/USDC LP token — is **worth far more than the debt repaid**.
3. Withdraw the LP collateral, redeem it for its USDC/DAI constituents, and keep the difference: **50,562.51 USDC** from the one CDP (tx `0xa4e65077…c4b7`, from EOA `0xdfdEa277…07Db` via contract `0xfd51531b…47D9`, which itself held the CDP authority).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-08-Circle_exp1` forks mainnet at block **15,331,019**:

- The PoC uses a **DAI flash loan** from `DssFlash` `0x1EB4CF3A948E7D72A198fe073cCb8C7a948cD853`, and calls `frob`/`DssCdpManager` on CDP `28311` (urn `0x5e33F5A7…5CCc`, authority `0xfd51531b…47D9` — the attacker contract) to free the position and withdraw the **UNIV2 DAI/USDC LP** `0xAE461cA6…8D5`; redeeming it yields **50,562.51 USDC** (~$50.5K).
- Registry notes: PoC Solidity 0.8.34; victim contracts 0.5.12 / 0.5.16 / 0.6.7; bug class "accounting / collateral mis-valuation in a CDP vault — debt position is freed by repaying a `dart` denominated in DAI while the freed collateral (`dink`, an LP token) is worth far more than the debt repaid". The companion entry `2022-08-Circle_exp2` shows the same attacker-owned CDP closed for free via the pre-authorized vault authority and cashed out through the **USDC PSM** for **151,669.86 USDC** (tx `0xf1818f62…c666`, 17 Aug 2022).
