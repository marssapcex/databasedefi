# 2024-03 — LavaLending `WrapperOracle`: the "manipulation-resistant" LP oracle rebuilds a 1:1 `sqrtPriceX96` from Chainlink and asks the wrapper `getAssetsBasedOnPrice` how much its UniV3 position *would* be worth at 1:1 — skew the USDC/USDCe pool so the wrapper occupies a huge slice, supply the LP as collateral priced ~$100,995/share, borrow the whole pool: ~$340K

**Incident summary:** LavaLending is an Aave-v3 fork on Arbitrum whose lending pool (`0x403049E886b13E42C149f15450CEB795216cddC6`) lists a UniV3-wrapped USDC/USDCe LP token (`USDC_USDC_LP` at `0x10bdA0…`, ticks 0..2 — essentially price 1) as collateral, priced by a custom **`WrapperOracle`** (`0x7746872c6892bCfB4254390283719f2Bd2D4Da76`, Solidity v0.8.20, optimizer 1). The oracle is *designed* to defeat pool-price manipulation by deriving the ratio from Chainlink (based on MakerDAO's `GUniLPOracle`): it rebuilds a "fair" `sqrtPriceX96 ≈ 2^96` (USDC:USDCe = 1:1) and asks the wrapper `getAssetsBasedOnPrice(sqrtPriceX96)` how many tokens its position would be worth **at that 1:1 price**. The flaw: that query returns the position's *theoretical* reserves assuming the pool sits at 1:1 — but the wrapper's actual UniV3 position can be made to occupy a much larger slice of a manipulated pool, so the oracle reports a **far higher collateral value than the position can ever be redeemed for**.

Attack (Arbitrum, block **195,240,642**, **Mar 27, 2024**, tx `0xcb1a2f5eeb1a767ea5ccbc3665351fadc1af135d12a38c504f8f6eb997e9e603`; attacker EOA `0x851aA754c39bF23CdaAC2025367514dfd7530418`, contracts `0x3e52C217a902002CA296fe6769C22fEdAEE9FDA1` and `0x42faE47296b26385C4a5b62C…`):
1. flash-loans WETH/USDC/USDCe from Balancer and USDC from Aave;
2. **skews the USDC/USDCe UniV3 pool** swapping 5.49M USDCe for USDC, emptying its small USDC reserve (only 840K USDC out) and pushing the spot tick out of the wrapper's narrow band;
3. deposits into `USDC_USDC_LP` while skewed, supplies the LP shares + WETH as collateral — the LP is booked at **~$100,995 per share** (manipulated theoretical value, not realizable);
4. borrows nearly the entire pool: **~234K stables (USDC + USDCe + USDT) + 20.33 WETH + 8.53 wstETH ≈ $337.6K (~$340K)**.

**Loss: ~$340K.** Bug class: **oracle manipulation — Chainlink-derived fair price fed to `getAssetsBasedOnPrice` ignores the manipulated spot state of the underlying UniV3 pool**.

| Field | Value |
|---|---|
| Date | Mar 27, 2024 (block **195,240,642**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `WrapperOracle` `0x7746872c6892bCfB4254390283719f2Bd2D4Da76` (v0.8.20) |
| Victim pool | LavaLending pool `0x403049E886b13E42C149f15450CEB795216cddC6` |
| Stolen assets | ~234K USDC/USDCe/USDT + 20.33 WETH + 8.53 wstETH |
| Attacker | EOA `0x851aA754…0418` / contracts `0x3e52C217…FDA1`, `0x42faE472…` |
| Attack tx | `0xcb1a2f5eeb1a767ea5ccbc3665351fadc1af135d12a38c504f8f6eb997e9e603` |
| Loss | **~$340K** |
| Bug class | WrapperOracle LP inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LavaLending_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LavaLending_exp" (rewrite)

Skew USDC/USDCe pool → deposit LP at skewed state → oracle prices 1:1 theoretical → borrow all reserves → **~$340K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-LavaLending_exp` forks Arbitrum at block **195,240,642**:

- PoC: LP booked ~$100,995/share; borrow ~234K stables + 20.33 WETH + 8.53 wstETH ≈ **$337.6K** (tx `0xcb1a2f5e…e603`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/manipulable-twap`.
