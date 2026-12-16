# 2025-06 — Meta Pool mpETH (ETH): the Staking vault overrode `_deposit` for **native ETH** but left OZ's inherited **`mint(shares, receiver)`** non-payable — `msg.value == 0`, no transfer happens, yet shares are minted for free (and `totalUnderlying` padded): 8.892 ETH + 77.79 mpETH (~94.7 ETH) per tx

**Incident summary:** `Staking` (mpETH, proxy `0x48AFbBd342F64EF8a9Ab1C143719b63C2AD81710`, Ethereum, Solidity v0.8.4, optimizer 200) is Meta Pool's liquid-staking ERC4626 vault whose asset is **native ETH**, not the ERC20 `_asset` (WETH) OZ `ERC4626Upgradeable` expects. Meta Pool **overrode `_deposit`** to consume `msg.value` instead of `safeTransferFrom` (contracts_Staking.sol:355-380) — **but left the inherited `mint(uint256 shares, address receiver)` untouched** (ERC4626Upgradeable.sol:143-150). OZ `mint()` computes `assets = previewMint(shares)` and calls the overridden `_deposit(caller, receiver, assets, shares)`; **`mint()` is not payable**, so `msg.value == 0` and the override never transfers anything in — anyone can call `mint(shares, self)` and receive freshly-minted mpETH **for free**, while `totalUnderlying` is bumped by the phantom `assets`, papering over the theft (ERC4626 accounting bug on a native-ETH vault; missing check).

Attack (Ethereum mainnet, fork at block **22,722,910**, **June 17, 2025**, tx `0x57ee419a001d85085478d04dd2a73daa91175b1d7c11d8a8fb5622c56fd1fa69`; attacker EOA `0x48f1d0f5831eb6e544f8cbde777b527b87a1be98`, contract `0xff13d5899aa7d84c10e4cd6fb030b80554424136`; Balancer 200 WETH flash):
1. flash-borrows 200 WETH from Balancer;
2. one **legitimate** `depositETH{value: 107 ETH}` → 97.02 mpETH (1 mpETH = 1.10287 ETH at fork);
3. calls **`mint(97.02 mpETH, self)`** → another **97.02 mpETH for 0 ETH**;
4. swaps mpETH back to ETH through `LiquidUnstakePool` (`0xdF261F967E87B2aa44e18a22f4aCE5d7f74f03Cc`) and a small Uniswap V3 leg;
5. repays the flash → **8.892 ETH cash + 77.79 mpETH left (~85.8 ETH)** ≈ **~94.7 ETH per tx** (header tag "25k USD"; broader incident ongoing).

**Loss: ≈94.7 ETH per tx (8.892 ETH + 77.79 mpETH).** Bug class: **ERC4626 accounting: inherited `mint()` mints shares without collecting assets on a native-ETH (non-`transferFrom`) vault**.

| Field | Value |
|---|---|
| Date | 2025-06-17 (fork block **22,722,910**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Staking` (mpETH) proxy `0x48AFbBd342F64EF8a9Ab1C143719b63C2AD81710` (v0.8.4) |
| Victim pool | `LiquidUnstakePool` mpETH/ETH `0xdF261F967E87B2aa44e18a22f4aCE5d7f74f03Cc` |
| Attacker | EOA `0x48f1d0f5…be98` / contract `0xff13d589…4136` |
| Attack tx | `0x57ee419a001d85085478d04dd2a73daa91175b1d7c11d8a8fb5622c56fd1fa69` |
| Loss | **8.892 ETH + 77.79 mpETH ≈ 94.7 ETH** |
| Bug class | Free ERC4626 `mint()` on native-ETH vault |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-MetaPool_exp/MetaPool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "MetaPool_exp" (rewrite)

Balancer flash 200 WETH → `depositETH(107)` → 97.02 mpETH → `mint(97.02, self)` free → swap via LiquidUnstakePool → 8.892 ETH + 77.79 mpETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-MetaPool_exp` forks Ethereum at block **22,722,910**:

- PoC: **8.8924 ETH cash + 77.7877 mpETH ≈ 94.7 ETH** (tx `0x57ee419a…fa69`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/missing-check · vuln/data/uninitialized`.
