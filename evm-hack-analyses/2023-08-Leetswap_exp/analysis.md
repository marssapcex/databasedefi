# 2023-08 — LeetSwap V2: the fee helper `_transferFeesSupportingTaxTokens(token, amount)` is declared **`public`** with no access control — call it to ship the pair's entire axlUSDC balance to the `fees` contract, `sync()` the reserves, and sell a tiny axlUSDC balance back for the WETH side: +120.18 WETH (~$630K across pairs)

**Incident summary:** **`LeetSwapV2Pair`** (`0x94dAC4a3Ce998143aa119c05460731dA80ad90cf`, Solidity v0.8.17, opt 200; router `LeetSwapV2Router01` `0xfCD3842f85ed87ba2889b4D35893403796e67FF1`) is a Solidly/Velodrome-style AMM fork on Base whose distinguishing feature is fee segregation: each swap's fee is transferred out to a dedicated `LeetSwapV2Fees` contract by `_transferFeesSupportingTaxTokens(address token, uint256 amount)` — meant to be **internal** (called only from `_update0`/`_update1`), but declared **`public`** with **no access control**. Anyone can order the pair to `_safeTransfer(token, fees, amount)` any amount of any token out of the pair, then call the pair's permissionless **`sync()`** to force the cached reserves down to the pair's new balances.

Attack (Base, block **2,031,746**, **31 July 2023**, tx `0xbb837d417b76dd237b4418e1695a50941a69259a1c4dee561ea57d982b9f10ec`; attacker EOA `0x705f736145bb9d4a4a186f4595907b60815085c3`, contract `0xea8f89f47f3d4293897b4fe8cb69b5c233b9f560`; WETH/axlUSDC pair `0x94dAC4a3Ce998143aa119c05460731dA80ad90cf`):
1. makes a tiny swap to acquire a small amount of token1 (axlUSDC);
2. calls `_transferFeesSupportingTaxTokens(axlUSDC, ~all of the pair's axlUSDC)` — moving the pool's axlUSDC to `fees`;
3. `sync()` overwrites reserves to the now-empty axlUSDC side, leaving the WETH reserve intact;
4. sells its tiny axlUSDC balance back for **120.18 WETH**; ~$630K drained across all LeetSwap V2 pairs.

**Loss: ~$630K across pairs (120.18 WETH in PoC).** Bug class: **broken function visibility — internal accounting helper exposed as `public`, allowing permissionless reserve drain**.

| Field | Value |
|---|---|
| Date | July 31, 2023 (block **2,031,746**) |
| Chain / block | Base |
| Vulnerable contract | `LeetSwapV2Pair` `0x94dAC4a3Ce998143aa119c05460731dA80ad90cf` (v0.8.17, opt 200) |
| Victim pool (PoC) | WETH/axlUSDC pair `0x94dAC4a3…90cf` |
| Attacker | EOA `0x705f7361…85c3` / contract `0xea8f89f4…f560` |
| Attack tx | `0xbb837d417b76dd237b4418e1695a50941a69259a1c4dee561ea57d982b9f10ec` |
| Loss | **+120.18 WETH (~$630K total)** |
| Bug class | Public `_transferFeesSupportingTaxTokens` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Leetswap_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Leetswap_exp" (rewrite)

Public fee helper drains pair's axlUSDC → `sync()` → sell dust axlUSDC for **120.18 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-Leetswap_exp` forks Base at block **2,031,746**:

- PoC: WETH/axlUSDC pair drained → **120.18 WETH** (tx `0xbb837d41…10ec`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/logic/missing-check`.
