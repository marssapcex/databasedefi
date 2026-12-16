# 2023-11 — MahaLend (Aave V3 fork): collapse the USDC reserve's aToken scaled supply to **1 wei**, then 55 zero-net flashloans each fold their LP fee into `liquidityIndex` via `cumulateToLiquidityIndex` — index 1e27 → 3.189e37 (one share = ~$31,894); with half-up `rayDiv`, supplying `index/2` mints a whole share, so fake collateral borrows 10,001.47 ARTH, and the donated USDC is withdrawn: ~$21.6K

**Incident summary:** **MahaLend** is a verbatim Aave-V3 fork: `Pool` impl `0xfd11aba71c06061f446ade4eec057179f19c23c4` (proxy `0x76F0C94Ced5B48020bf0D7f3D0CEabC877744cB5`, Solidity v0.8.10, opt 25,000). Flashloan LP fees bump the reserve's `liquidityIndex` via `cumulateToLiquidityIndex` — `newIndex = (fee / totalLiquidity + 1) × oldIndex` (ReserveLogic.sol:113-125) — so when `totalLiquidity` is **1 wei**, a fee `f` multiplies the index by `(f + 1)`. A single flashloan with LP fee `579,904,242` (~$580) pushes the index `1e27 → 5.799e35`; 55 of them reach **3.189e37** (one scaled share worth 31,894,733,256 USDC units ≈ $31,894). Because `amountScaled = amount.rayDiv(index)` rounds **half-up**, supplying `index/2` mints a whole share worth `index` — pay ~50% of a share's value, receive a full share.

Attack (Ethereum mainnet, fork block **18,544,604**, **2023-11-10**, tx `0x2881e839d4d562fad5356183e4f6a9d427ba6f475614ce8ef64dbfe557a4a2cc`; attacker EOA `0x0ec330df28ae6106a774d0add3e540ea8d226e3b`, contract `0xf5836e292f716a7979f9bc5c2d3ed59913e07962`; victim reserve `mUSDC` aToken `0x658b0f629B9e3753AA555C189D0cB19C1eD59632`, impl `0xac3418ce…9b0f`; borrowed asset ARTH `0x8CC0F…`):
1. Balancer-flash USDC, supply $1.16M to the USDC reserve, then inside the MahaLend flashloan callback **donate the underlying back into the aToken and withdraw all but 1 wei of scaled supply** — `scaledTotalSupply() = 1`;
2. **55 zero-net-cost MahaLend flashloans** — each LP fee folds onto the 1-share base → index **3.189e37**;
3. supply `index/2` → whole shares, use as collateral to borrow **10,001.47 ARTH** (≈$21.6K at $2.16);
4. `redeemUnderlying` recovers 100% of the USDC → net USDC ≈ 0, **+10,001.47 ARTH ≈ $21.6K**.

**Loss: ~$21.6K (10,001.47 ARTH).** Bug class: **empty-market share-inflation (rounding) — liquidity-index manipulation on a freshly-listed reserve via repeated flashloan-fee donation**.

| Field | Value |
|---|---|
| Date | 2023-11-10 (fork block **18,544,604**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MahaLend `Pool` `0xfd11aba71c06061f446ade4eec057179f19c23c4` (proxy `0x76F0C94C…4cB5`, v0.8.10, opt 25000) |
| Victim reserve | `mUSDC` aToken `0x658b0f62…9632` (USDC drained of collateral; borrows ARTH) |
| Attacker | EOA `0x0ec330df…6e3b` / contract `0xf5836e29…7962` |
| Attack tx | `0x2881e839d4d562fad5356183e4f6a9d427ba6f475614ce8ef64dbfe557a4a2cc` |
| Loss | **+10,001.47 ARTH (~$21.6K)** |
| Bug class | Flashloan-fee liquidity-index inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MahaLend_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MahaLend_exp" (rewrite)

1-wei scaled supply → 55 flashloans → index 3.189e37 → half-up rayDiv share → borrow 10,001.47 ARTH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-MahaLend_exp` forks Ethereum at block **18,544,604**:

- PoC: index 1e27 → 3.189e37; +10,001.47 ARTH ≈ $21.6K (tx `0x2881e839…a2cc`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
