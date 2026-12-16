# 2023-02 — EFVault / ENF: `assetsPerShare()` multiplies `totalAssets()` by a mis-set `assetDecimal = 5e12` on top of its own 1e18/1e24 scaling — an 18-decimal ENF share is valued ~5,000,000× too high and 676,562 wei of shares redeems 3,436,919.31 USDC

**Incident summary:** **`EFVault`** (`0x80cB73074A6965F60DF59BF8fA3CE398Ffa2702c`, Solidity v0.8.3, optimizer 200 runs) is an ERC-4626-style vault; the **ENF** share token (`0xBDB515028A6fA6CD1634B5A9651184494aBfD336`, a `TransparentUpgradeableProxy` delegating to `EFVault`) is an 18-decimal ERC-20 and **USDC** (`0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`, 6 decimals) is the asset; controller `0xf491AfE5101b2eE8abC1272FA8E2f85d68828396`. `redeem()` prices shares with `assetsPerShare()` = `(controller.totalAssets() * assetDecimal * 1e18) / totalSupply()`. The constant **`assetDecimal` was mis-set to `5e12`** for the USDC vault (laid on top of the function's own 1e18/1e24 scaling), so the returned per-share value is roughly **5,000,000× too large**. Critically, the *other* withdrawal path `withdraw(assets, receiver)` does **not** use `assetsPerShare()` — it derives shares from `assets` directly — so **only `redeem()` is broken**.

Attack (Ethereum mainnet, block **16,696,239**, 27 Feb 2023, tx `0x1fe5a53405d00ce2f3e15b214c7486c69cbc5bf165cf9596e86f797f62e81914`; attacker/receiver EOA `0x8B5A8333eC272c9Bca1E43F4d009E9B2FAd5EFc9`):
1. mints **676,562 wei** of ENF (`0.000000000000676562` ENF — dust shares);
2. calls **`ENF.redeem(676_562, exploiter)`** — the buggy `assetsPerShare()` values those dust shares at **3,440,452,523,738 raw USDC = 3,440,452.52 USDC** (honest value 688,090 raw = 0.688090 USDC), an over-payout of **≈5,000,003.66×**;
3. the vault's `controller.withdraw(3,440,452,523,738, exploiter)` honors it, pulling USDC out of two underlying yield positions (Notional nToken USDC + a Curve 3pool/Compound cDAI leg);
4. attacker receives **3,436,919.309773 USDC**.

**Loss: 3,436,919.309773 USDC drained from the Euclid/ENF USDC vault in a single `redeem()`.** Bug class: **vault share→asset conversion decimal-scaling bug — `assetsPerShare()` multiplies by a stored `assetDecimal` constant (`5e12` for USDC) on top of its own `1e18/1e24` scaling, inflating `redeem()` payouts by ~5,000,000×**.

| Field | Value |
|---|---|
| Date | Feb 27, 2023 (block **16,696,239**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `EFVault` logic `0x80cB73074A6965F60DF59BF8fA3CE398Ffa2702c` (v0.8.3, opt 200); ENF share proxy `0xBDB515028A6fA6CD1634B5A9651184494aBfD336` |
| Victim vault | ENF USDC vault (asset USDC), controller `0xf491AfE5101b2eE8abC1272FA8E2f85d68828396` |
| Attacker EOA | `0x8B5A8333eC272c9Bca1E43F4d009E9B2FAd5EFc9` |
| Attack tx | `0x1fe5a53405d00ce2f3e15b214c7486c69cbc5bf165cf9596e86f797f62e81914` |
| Loss | **3,436,919.309773 USDC** |
| Bug class | Decimal-scaling bug in `assetsPerShare()` → ~5,000,000× over-payout in `redeem()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EFVault_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EFVault_exp" (rewrite)

`assetsPerShare()` = `(controller.totalAssets() * assetDecimal * 1e18) / totalSupply()`; `assetDecimal` was mis-set to `5e12` for a 6-decimal USDC vault on top of the function's own scaling. `withdraw()` bypasses it; `redeem()` doesn't. 676,562 wei of ENF is valued at 3,440,452.52 USDC (vs honest 0.688090) → `controller.withdraw` pulls USDC from Notional nToken and a Curve/Compound leg → attacker receives **3,436,919.309773 USDC** (~5,000,003.66× over-payout).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-EFVault_exp` forks Ethereum at block **16,696,239**:

- PoC: mint 676,562 wei ENF → `redeem(676_562, exploiter)` → 3,440,452,523,738 raw USDC → **3,436,919.309773 USDC** (tx `0x1fe5a534…1914`).
- Registry notes: EFVault v0.8.3 opt 200; classes `vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation`.
