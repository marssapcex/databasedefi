# 2024-08 — VOW / Vow Finance (ETH): `VSCTokenManager` mints vUSD at a **static admin `usdRate`** (1 VOW = $100 internally, versus pennies on the open market) via a **permissionless, oracle-free** burn-and-mint on the ERC777 `tokensReceived` hook — flash 1,486,625 VOW → mint 148,662,529 vUSD (×100) → dump into vUSD/VOW for 59.5M VOW: ~$1.0M (175.48 ETH + 595,970.52 USDT + 5.80M VOW)

**Incident summary:** Vow is a "stored-value" merchant system of ERC777+ERC20 tokens (Solidity **v0.6.7**): **VOW** (`0x1BBf25e71EC48B84d773809B4bA55B6F4bE946Fb`, `usdRate` set by a `usdRateSetter`, VSCTokenManager.sol:904-905, 981-988), **VSC/vUSD** (`0x0fc6…`, pegged to $1, vUSD `usdRate`), and **`VSCTokenManager`** (`0x184497031808F2b6A2126886C712CC41f146E5dC`, :2644) — the conversion engine. When VOW lands on it via the **ERC777 `tokensReceived` hook**, it burns the VOW and mints vUSD at `vscAmount = vowAmount × numVSC / numVOW`, where the ratios come purely from the two tokens' hard-coded `usdRate` slots (2752-2767). At the fork block those rates valued **1 VOW at 100 vUSD** — internally VOW was "worth $100" while the market priced it at a tiny fraction. The conversion is **permissionless** (any non-MVD-merchant hits the plain burn-and-mint path), **un-collateralised** (vUSD minted from thin air) and **oracle-free** (`usdRate` is static admin data, never reconciled against the VOW/WETH, VOW/USDT or vUSD/VOW AMM prices).

Attack (Ethereum mainnet, fork at block **20,519,308**, attack block **20,519,309**, **Aug 13, 2024**, tx `0x758efef41e60c0f218682e2fa027c54d8b67029d193dd7277d6a881a24b9a561`; attacker EOA `0x48de6bF9e301946b0a32b053804c61DC5f00c0c3`, contract `0xb7f221e373e3f44409f91c233477ec2859261758`):
1. **flash-borrows 1,486,625.30 VOW** from the VOW/WETH Uni-V2 pair (`0x7FdEB46b3a0916630f36E886D675602b1007Fcbb`);
2. sends it to `VSCTokenManager` — burned, **148,662,529.62 vUSD minted** (×100);
3. **dumps the vUSD into the vUSD/VOW pool** (`0x97BE09f2523B39B835Da9EA3857CfA1D3C660cBb`), receiving **59,507,425.74 VOW** back;
4. repays the flash loan, keeps ~58,016,327 VOW; 10% kept as VOW, half sold for **175.48 ETH** (VOW/WETH), the rest for **595,970.52 USDT** (VOW/USDT `0x1E49768714E438E789047f48FD386686a5707db2`).

**Loss: ~$1.0M.** Bug class: **economic / oracle mispricing — un-validated, permissionless mint at a stale internal `usdRate` peg far above market price**.

| Field | Value |
|---|---|
| Date | Aug 13, 2024 (block **20,519,309**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `VSCTokenManager` `0x184497031808F2b6A2126886C712CC41f146E5dC` (v0.6.7) |
| Mispriced token | VOW `0x1BBf25e71EC48B84d773809B4bA55B6F4bE946Fb`; vUSD |
| Victim pools | VOW/WETH, vUSD/VOW, VOW/USDT |
| Attacker | EOA `0x48de6bF9…c0c3` / contract `0xb7f221e3…1758` |
| Attack tx | `0x758efef41e60c0f218682e2fa027c54d8b67029d193dd7277d6a881a24b9a561` |
| Loss | **~$1.0M (175.48 ETH + 595,970.52 USDT + 5.80M VOW)** |
| Bug class | Static $100 `usdRate` mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *VOW_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "VOW_exp" (rewrite)

Flash VOW → `tokensReceived` burn-and-mint ×100 into vUSD → dump vUSD for VOW → sell for ETH/USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-VOW_exp` forks Ethereum at block **20,519,308**:

- PoC: 1,486,625.30 VOW → 148,662,529.62 vUSD → 59,507,425.74 VOW; **175.48 ETH + 595,970.52 USDT + 5,801,632.71 VOW** (tx `0x758efef4…a561`).
- Registry notes: classes `vuln/oracle/single-source · vuln/logic/price-calculation`.
