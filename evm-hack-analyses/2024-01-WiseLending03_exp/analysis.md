# 2024-01 — Wise Lending (second write-up, 12 Jan 2024): the same deposit-floor / withdraw-ceil share asymmetry plus an uncaught **bad-debt donation** — `withdrawExactAmount(id, LPT, 1)` burns the whole collateral share (donating `sharePrice − 1` while the debt stays outstanding) as `checksWithdraw` only validates the remaining position; share price 1 → ~71.1 LPT/share: 73.50 WETH + 93.79 wstETH + 469.4 LPT (~$464K)

**Incident summary:** **`WiseLending`** (`0x37e49bf3749513A02FA535F0CbC383796E8107E4`) prices a pool share as `pseudoTotalPool / totalDepositShares`, and its conversions round asymmetrically: **deposit** mints shares with `_maxSharePrice = false` → floor (MainHelper.sol:46-60 via `_handleDeposit` WiseCore.sol:114-129); **withdraw** burns shares with `_maxSharePrice = true` → **ceil** (MainHelper.sol:138-160). That asymmetry lets an attacker who is the only share holder repeatedly "deposit `2·underlying − 1`, withdraw `1`", leaving underlying in `pseudoTotalPool` while the share count never changes. A second, larger donation channel: open helper positions, borrow real assets against ~1 share of collateral, then call `withdrawExactAmount(id, LPT, 1)` — because the security check `checksWithdraw` (WiseCore.sol:70-75) validates only the *remaining* position and not dust rounding, the call burns the whole collateral share, **donating `sharePrice − 1` underlying to the pool while the debt stays outstanding as bad debt** (WiseLending03_exp.sol:184-185).

Attack (Ethereum mainnet, fork at **18,992,907**, **Jan 12, 2024**, tx `0x04e16a79ff928db2fa88619cdd045cdfc7979a61d836c9c9e585b3d6f6d8bc31`; attacker EOA `0xb90cf1d740b206b6d80854bc525e609dc42b45dc`, contract `0x91c49Cc7FBfE8f70AceEb075952cD64817f9d82c`; victim pool `LPTPoolToken` (Pendle Power Farm token) `0xB40b073d7E47986D3A45Ca7Fd30772C25A2AD57f`; collateral factor 0.75e18): the share price is pumped from `1` to **~71.1 LPT/share** (trace line 1591) and the attacker's **6 pre-bought shares** cash out **469.36 LPT** (trace 8562) — almost the entire pool — while the borrowed WETH/wstETH/LPT are never repaid: **~73.50 WETH + 93.79 wstETH + ~469.4 LPT (~$464K)**.

**Loss: ~$464K.** Bug class: **inflation/donation attack on a lending share-pool, enabled by deposit/withdraw rounding asymmetry + uncaught bad-debt donation**.

| Field | Value |
|---|---|
| Date | Jan 12, 2024 (fork at **18,992,907**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WiseLending` `0x37e49bf3749513A02FA535F0CbC383796E8107E4` |
| Victim pool | `LPTPoolToken` `0xB40b073d7E47986D3A45Ca7Fd30772C25A2AD57f` |
| Attacker | EOA `0xb90cf1d7…45dc` / contract `0x91c49Cc7…d82c` |
| Attack tx | `0x04e16a79ff928db2fa88619cdd045cdfc7979a61d836c9c9e585b3d6f6d8bc31` |
| Loss | **~$464K (73.50 WETH + 93.79 wstETH + ~469.4 LPT)** |
| Bug class | Rounding asymmetry + bad-debt donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WiseLending03_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WiseLending03_exp" (rewrite)

Deposit-floor / withdraw-ceil donates underlying; `withdrawExactAmount(id, LPT, 1)` burns share leaving bad debt → price 71.1 LPT/share → 469.36 LPT cash-out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-WiseLending03_exp` forks Ethereum at block **18,992,907**:

- PoC: share price 1 → ~71.1 LPT/share; 469.36 LPT (trace 8562); ~$464K (tx `0x04e16a79…bc31`).
- Registry notes: classes `vuln/arithmetic/rounding-direction · vuln/arithmetic/rounding`.
