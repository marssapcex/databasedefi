# 2023-11 — LinkDao DEX pair: the fork's `K` check multiplies the left side by `totalFeePercentage² = 1e8` but the right side only by `1e6` — off by 100×, so it really enforces `balance0·balance1 ≥ reserve0·reserve1 / 100`: a flash swap pulls 29,663.36 USDT, repays 1.00 USDT, product lands at 1.0033% (> 1%): +29,662.36 USDT

**Incident summary:** **`LinkdaoDexPair`** (`0x6524a5Fd3FEc179Db3b3C1d21F700Da7aBE6B0de`, Solidity v0.8.20, opt 1) is a near-verbatim Uniswap-V2 pair whose `swap()` re-implements the `x·y ≥ k` check using the factory's fee parameters (`LinkdaoDexFactory` `0x717D0A192F4C5F9Bc8A2D45b01D696Dab2bD1b7A`: `getFeePercentage() = 25` (0.25%), `getBuyBackLkdPercentage() = 3000` (30%)) — but gets the **scaling** wrong (lines 243-256):

`balance0Adjusted = balance0 * totalFeePercentage - amount0In * feePercentage` (×10000), same for balance1, then `require(balance0Adjusted * balance1Adjusted >= _reserve0 * _reserve1 * 1e6, "LinkdaoDex: K")`. The LHS carries a `10000 × 10000 = 1e8` factor while the RHS multiplies by only `1e6` — off by **100×**. The check really enforces `balance0·balance1 ≥ reserve0·reserve1 / 100`: a swap may **destroy 99% of the pool's `k`**.

Attack (BSC, block **33,527,744**, **2023-11-15**, tx `0x4ed59e3013215c272536775a966f4365112997a6eec534d38325be014f2e15ee`; attacker EOA `0xdF6B0200B4e1Bc4a310F33DF95a9087cC2C79038`, contract `0x721a66c7767103e7dcacf8440e8dd074edff40a8`; LKD/USDT pair, token0 = USDT `0x55d3…7955`, token1 = LKD `0xaF02…275F`):
1. single flash `swap()` requesting **29,663.36 USDT** out;
2. repays only **1.00 USDT** in the callback — post-swap reserve product is 1.0033% of original, above the bug's 1% floor, so the rigged K check passes;
3. net theft **+29,662.357 USDT (~$29.7K)** (pool loss 29,662.356).

**Loss: ~$29.7K (29,662.36 USDT).** Bug class: **broken AMM constant-product invariant — dimensional/scaling mismatch in the `K` check**.

| Field | Value |
|---|---|
| Date | 2023-11-15 (block **33,527,744**) |
| Chain / block | BSC |
| Vulnerable contract | `LinkdaoDexPair` `0x6524a5Fd3FEc179Db3b3C1d21F700Da7aBE6B0de` (v0.8.20, opt 1) |
| Factory | `LinkdaoDexFactory` `0x717D0A19…1B7A` |
| Attacker | EOA `0xdF6B0200…9038` / contract `0x721a66c7…40a8` |
| Attack tx | `0x4ed59e3013215c272536775a966f4365112997a6eec534d38325be014f2e15ee` |
| Loss | **+29,662.357 USDT** |
| Bug class | K-check scaling off by 100× |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LinkDao_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LinkDao_exp" (rewrite)

`K` check compares ×1e8 vs ×1e6 → 1% floor → flash swap 29,663.36 USDT out, repay 1.00 USDT → **+29,662.36 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-LinkDao_exp` forks BSC at block **33,527,744**:

- PoC: pool loss **29,662.356**, attacker **+29,662.357** (tx `0x4ed59e30…15ee`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/logic/incorrect-order-of-operations`.
