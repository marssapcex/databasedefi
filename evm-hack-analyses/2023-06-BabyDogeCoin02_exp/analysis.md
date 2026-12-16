# 2023-06 — BabyDogeCoin (variant 2): `swapAndLiquify()` sells 105,000 BABYDOGE with `amountOutMin = 0` synchronously inside any transfer — crash the pair with a dump, push the contract's balance to 210,000 BABYDOGE and 1-wei transfer to fire it, then unwind: +441.91 WBNB (~$100K)

**Incident summary:** **`BabyDogeCoin`** (`CoinToken`, `0xc748673057861a797275CD8A068AbB95A902e8de`, Solidity v0.6.12) is a "reflection + auto-liquify" token: once its accumulated liquidity fee reaches `numTokensSellToAddToLiquidity` (210,000 BABYDOGE), `swapAndLiquify()` runs **synchronously inside an ordinary `transfer()` that anyone can trigger** and sells half on PancakeSwap via `swapExactTokensForETHSupportingFeeOnTransferTokens(half, 0, …)` — **`amountOutMin = 0`**, no slippage protection.

Attack (BSC, block **29,295,010**, 21 June 2023, tx `0xbaf3e4841614eca5480c63662b41cd058ee5c85dc69198b29e7ab63b84bc866c`; attacker EOA `0xee6764ac7aa45ed52482e4320906fd75615ba1d1`, contract `0x9a6b926281b0c7bc4f775e81f42b13eda9c1c98e`; BabyDoge/WBNB pair `0xc736cA3d9b1E90Af4230BD8F9626528B3D4e0Ee0`; BabyDogeRouter with 0% fee for callers holding enough BABYDOGE):
1. **flash-borrows ~$30M USDT+BUSD** from a PancakeSwap V3 pool, deposits into Venus and **borrows 99,463 WBNB** against it — working capital;
2. **crashes the BABYDOGE price** on the PancakeSwap V2 pair by dumping millions of BABYDOGE;
3. **pushes the token contract's balance to 210,000 BABYDOGE** and does a 1-wei transfer, **triggering `swapAndLiquify`** — the contract sells 105,000 BABYDOGE into the crashed pool for a pitiful **184.06 WBNB**;
4. **unwinds** its own dump, recovering its injected WBNB *plus* the value the token contract handed over;
5. net **+441.91 WBNB** retained after repaying all loans (~$100K).

**Loss: ~$100K (+441.91 WBNB).** Bug class: **slippage-free internal AMM swap (`amountOutMin = 0`) sandwiched by a flash-funded price manipulation**.

| Field | Value |
|---|---|
| Date | June 21, 2023 (block **29,295,010**) |
| Chain / block | BSC |
| Vulnerable contract | `BabyDogeCoin` `0xc748673057861a797275CD8A068AbB95A902e8de` (CoinToken v0.6.12; router v0.6.6) |
| Victim pool | BabyDoge/WBNB pair `0xc736cA3d9b1E90Af4230BD8F9626528B3D4e0Ee0` |
| Attacker EOA / contract | `0xee6764ac…a1d1` / `0x9a6b9262…c98e` |
| Attack tx | `0xbaf3e4841614eca5480c63662b41cd058ee5c85dc69198b29e7ab63b84bc866c` |
| Loss | **+441.91 WBNB (~$100K)** |
| Bug class | Sandwich of `swapAndLiquify` (`amountOutMin = 0`) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BabyDogeCoin02_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BabyDogeCoin02_exp" (rewrite)

`swapAndLiquify` sells half the accumulated fee with `amountOutMin = 0` on any `transfer`. Flash ~$30M → Venus → borrow 99,463 WBNB → dump BABYDOGE → trigger `swapAndLiquify` (sells 105,000 BABYDOGE for 184.06 WBNB) → unwind → **+441.91 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-BabyDogeCoin02_exp` forks BSC at block **29,295,010**:

- PoC: Venus-borrowed 99,463 WBNB → crash price → trigger sell → unwind → **+441.91 WBNB** (tx `0xbaf3e484…866c`).
- Registry notes: classes `vuln/defi/slippage · vuln/defi/sandwich-attack · vuln/oracle/price-manipulation`.
