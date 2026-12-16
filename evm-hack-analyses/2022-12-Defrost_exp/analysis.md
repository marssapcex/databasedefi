# 2022-12 — Defrost Finance: `lendingSwitchErc20.flashLoan()` mutates balances (`onWithdraw` before callback, `onDeposit` after) with no reentrancy lock — deposit inside the callback mints 9.49× inflated shares, redeemed for 173,635.82 USDC

**Incident summary:** **Defrost's `lendingSwitchErc20` vault** (`0xfF152e21C5A511c478ED23D1b89Bb9391bE6de96`, Solidity v0.7.5, optimizer 1 run) implements an **ERC-3156 flash loan** whose `flashLoan()` runs the balance mutation **`onWithdraw()` *before* calling back the borrower** and the repayment mutation **`onDeposit()` *after*** — yet the function is **not guarded by a reentrancy lock** (`ReentrancyGuard` is inherited but never applied to `flashLoan`). The vault's share/asset exchange rate is computed live from `getTotalAssets()` = underlying supplied to Aave V3 (aUSDC `0x625E7708f30cA75bfd92586e17077590C60eb4cD`). During the borrower callback the Aave supply has already been withdrawn, so the exchange rate is at its most distorted.

Attack (Avalanche, block **24,003,940**, 23 December 2022, tx `0xc6fb8217e45870a93c25e2098f54f6e3b24674a3083c30664867de474bf0212d`):
1. **borrows the entire vault (194,263.95 USDC)** via a Trader Joe USDC/WAVAX pair `0xf4003F4efBE8691B60249E6afbD307aBE7758adb` flash swap;
2. inside the `joeCall`, calls **`LSW.flashLoan(...)`** — `onWithdraw` drains the Aave position to **0**, then calls the borrower back;
3. inside `onFlashLoan`, calls **`LSW.deposit(amount)`** against the now-empty vault, minting an inflated number of shares (**1,844,317,480,751 shares for 194,263,946,041 assets — ~9.49×**);
4. `flashLoan` returns: `onDeposit` re-supplies principal + fee to Aave, restoring the vault;
5. back in `joeCall`, calls **`LSW.redeem(shares)`** against the restored pool — the inflated shares buy **368,503.79 USDC** (~1.89× the deposit);
6. repays the Trader Joe flash swap (**194,867.98 USDC**), keeps the **173,635.82 USDC** difference.

**Loss: ~173,635.82 USDC drained from the LSW vault.** Bug class: **reentrancy via ERC-3156 flash-loan callback → vault share-price inflation inside an unguarded callback window**.

| Field | Value |
|---|---|
| Date | Dec 23, 2022 (block **24,003,940**) |
| Chain / block | Avalanche |
| Vulnerable contract | `lendingSwitchErc20` `0xfF152e21C5A511c478ED23D1b89Bb9391bE6de96` (v0.7.5, opt 1) — unguarded `flashLoan()` callback |
| Victim vault | LSW vault, all USDC supplied to Aave V3 aUSDC `0x625E7708f30cA75bfd92586e17077590C60eb4cD` |
| Flash-loan source | Trader Joe USDC/WAVAX pair `0xf4003F4efBE8691B60249E6afbD307aBE7758adb` |
| Attacker | PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0xc6fb8217e45870a93c25e2098f54f6e3b24674a3083c30664867de474bf0212d` |
| Loss | **~173,635.82 USDC** |
| Bug class | Reentrancy via ERC-3156 callback → vault share-price inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Defrost_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Defrost_exp" (rewrite)

`lendingSwitchErc20`'s ERC-3156 `flashLoan()` calls `onWithdraw()` (draining the Aave position) **before** the borrower callback and `onDeposit()` **after**, without a reentrancy lock. The share/asset rate is computed live from `getTotalAssets()` (Aave supply), so during the callback the rate is maximally distorted.

1. Borrow the entire 194,263.95 USDC vault via Trader Joe flash swap.
2. Call `LSW.flashLoan` → `onWithdraw` zeros the Aave position → callback.
3. In `onFlashLoan`, `deposit()` against the empty vault mints **~9.49×** shares (1,844,317,480,751 shares for 194,263,946,041 assets).
4. `onDeposit` restores the vault.
5. `redeem(shares)` → **368,503.79 USDC**.
6. Repay 194,867.98 USDC; keep **173,635.82 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-Defrost_exp` forks Avalanche at block **24,003,940**:

- PoC: Trader Joe flash swap 194,263.95 USDC → `flashLoan` callback → deposit 194,263.946 USDC for 1,844,317,480,751 shares → redeem 368,503.79 USDC → repay 194,867.98 → **+173,635.82 USDC** (tx `0xc6fb8217…212d`).
- Registry notes: Solidity v0.7.5 optimizer 1 run; bug class "reentrancy via ERC-3156 flash-loan callback → vault share-price inflation".
