# 2022-12 — AES (AEST): public `distributeFee()` pays 6 × `swapFeeTotal` with `super._transfer(pair, …)` — bypassing the AMM — and a `skim(pair)` self-loop grows the accumulator to ~287,942 AES, gutting the pool

**Incident summary:** **`AEST`** (`0xdDc0CFF76bcC0ee14c3e73aF630C029fe020F907`, Solidity v0.8.4+commit.c7e474f2, optimizer off, 200 runs) is a deflationary token that, on every buy/sell, silently burns 3% of the moved amount and credits **1% of the moved amount into a public accumulator `swapFeeTotal`**. Anyone can then call **`distributeFee()`**, which uses `super._transfer(uniswapV2Pair, wallet, …)` to pay out **6 × swapFeeTotal** straight from the liquidity pool's own balance to five team wallets. Those `super._transfer` calls **bypass the AMM** — no `swap()`, no `k` check, no `sync()` — they simply subtract AES from the pair while its USDT reserve sits untouched.

Attack (BSC, block **23,695,904**, 7 December 2022, tx `0xca4d0d24aa448329b7d4eb81be653224a59e7b081fc7a1c9aad59c5a38d0ae19`; DODO DPPOracle flash loan `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` 100,000 USDT):
1. **buys AES**, inflating `swapFeeTotal` by ~24,217 AES from a single swap;
2. **donates half its AES to the pair, then loops `pair.skim(pair)` 37 times** — each `skim` re-sends AES from the pair to itself, and each pair→pair transfer routes through `buyTokenAndFees`, which **adds another 1% slice to `swapFeeTotal`** while burning 13% along the way; after 37 loops the accumulator grows from ~24,217 to **~287,942 AES**;
3. skims the last AES to itself, then calls **`distributeFee()`** — the contract pulls **6 × 287,942 ≈ 1,727,650 AES** out of the pair's balance, collapsing the AES reserve ~2,066,416 → ~20,246 while USDT stays at 164,027;
4. calls **`pair.sync()`** so the pair accepts the gutted AES balance as its new reserve, then **sells its remaining ~1.4M AES** into the now USDT-rich / AES-poor pool for **161,608 USDT**;
5. repays the 100,000 USDT flash loan, keeping **61,608 USDT** profit.

The pool's constant product `k` is never checked during step 3, because `distributeFee` does not go through `swap()` — that is the whole bug. Victim pool: AES/USDT pair `0x40eD17221b3B2D8455F4F1a05CAc6b77c5f707e3`. **Loss: ~61,608 USDT (~$61.6K) drained from the AES/USDT PancakeSwap pair.** Bug class: **public price-manipulable `distributeFee()` that pulls tokens directly out of the AMM pair via `super._transfer(pair, …)`; combined with an on-chain, swap-driven fee accumulator `swapFeeTotal`**.

| Field | Value |
|---|---|
| Date | 7 December 2022 (block **23,695,904**) |
| Chain / block | BSC |
| Vulnerable contract | `AEST` token `0xdDc0CFF76bcC0ee14c3e73aF630C029fe020F907` (v0.8.4, optimizer off) — `distributeFee()` + `swapFeeTotal` |
| Victim pool | AES/USDT pair `0x40eD17221b3B2D8455F4F1a05CAc6b77c5f707e3` |
| Flash-loan source | DODO DPPOracle `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` (100,000 USDT) |
| Attacker | PoC `ContractTest`; live attacker contract funded via flash loan |
| Attack tx | `0xca4d0d24aa448329b7d4eb81be653224a59e7b081fc7a1c9aad59c5a38d0ae19` |
| Loss | **~61,608 USDT (~$61.6K)** |
| Bug class | Public `distributeFee()` pulling tokens from the pair via `super._transfer` + swap-driven fee accumulator |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AES_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AES_exp" (rewrite)

`AEST` is a deflationary token that, on every buy/sell, burns 3% of the moved amount and credits **1%** into a public accumulator `swapFeeTotal`. Anyone can call `distributeFee()`, which uses `super._transfer(uniswapV2Pair, wallet, …)` to pay out **6 × swapFeeTotal** straight from the pair's own balance to five team wallets — bypassing the AMM entirely (no `swap()`, no `k` check, no `sync()`).

1. Flash-borrow 100,000 USDT from DODO.
2. Buy AES, inflating `swapFeeTotal` by ~24,217 AES.
3. Donate half the AES to the pair and loop `pair.skim(pair)` **37 times** — each pair→pair transfer adds 1% to `swapFeeTotal`, growing it to **~287,942 AES**.
4. Call `distributeFee()`: **1,727,650 AES** pulled from the pair — AES reserve ~2,066,416 → ~20,246, USDT stays 164,027.
5. `pair.sync()`, then sell ~1.4M AES for **161,608 USDT**; repay the loan; keep **61,608 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-AES_exp` forks BSC at block **23,695,904**:

- PoC: DODO 100,000 USDT → buy AES → 37× `skim(pair)` grows `swapFeeTotal` to 287,942 → `distributeFee()` pulls 1,727,650 AES from the pair → `sync()` → sell 1.4M AES → 161,608 USDT → **+61,608 USDT** (tx `0xca4d0d24…ae19`).
- Registry notes: Solidity v0.8.4 optimizer off, 200 runs; bug class "public price-manipulable `distributeFee()` that pulls tokens directly out of the AMM pair via `super._transfer(pair, …)`".
