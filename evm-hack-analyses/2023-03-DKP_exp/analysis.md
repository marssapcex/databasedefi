# 2023-03 — DKP Exchange: `exchange(amount)` prices DKP from the PancakeSwap USDT/DKP spot reserves — flash-borrow 99.92% of the pair's USDT so 100 USDT buys 17,666.04 DKP (vs ~14 fair), restores the pool, and sells for ~81,312 USDT (+80,512.62)

**Incident summary:** **`DKPExchange`** (`0x89257A52Ad585Aacb1137fCc8abbD03a963B9683`, closed-source) exposes `exchange(amount)` to swap USDT → DKP at an internally computed rate derived from the **instantaneous reserve ratio** of the PancakeSwap **USDT/DKP pair** `0xBE654FA75bAD4Fd82D3611391fDa6628bB000CC7` (token0 = DKP, token1 = USDT; reserves 259,605.45 DKP / 36,873.98 USDT at fork). Spot reserve ratios are flash-loan-manipulable.

Attack (BSC, fork block **26,284,131**, 8 Mar 2023; txs `0x0c850f54c1b497c077109b3d2ef13c042bb70f7f697201bcf2a4d0cb95e74271` and `0x2d31e45dce58572a99c51357164dc5283ff0c02d609250df1e6f4248bd62ee01`):
1. **flash-borrows ~99.92% of the pair's USDT** out via PancakeSwap's `swap` callback, leaving almost no USDT and all the DKP — USDT becomes scarce, so 1 USDT is quoted as an enormous amount of DKP;
2. calls **`DKPExchange.exchange(100 USDT)`** while the oracle is corrupted — buys **17,666.04 DKP** at the manipulated price (fair: ~14 DKP);
3. repays the flash loan, restoring the pair;
4. **sells the 17,666 DKP back** at the fair price via the PancakeSwap router, receiving **~81,312 USDT**;
5. nets **+80,512.62 USDT** — paid out of `DKPExchange`'s own DKP inventory.

**Loss: +80,512.62 USDT attacker profit (DKPExchange's DKP inventory was the source).** Bug class: **price-oracle manipulation — using a manipulable AMM spot reserve ratio as a price feed (classic flash-loan oracle attack)**.

| Field | Value |
|---|---|
| Date | March 8, 2023 (fork block **26,284,131**) |
| Chain / block | BSC |
| Vulnerable contract | `DKPExchange` `0x89257A52Ad585Aacb1137fCc8abbD03a963B9683` (unverified) — `exchange(amount)` |
| Oracle pool | PancakeSwap USDT/DKP pair `0xBE654FA75bAD4Fd82D3611391fDa6628bB000CC7` |
| Attack txs | `0x0c850f54c1b497c077109b3d2ef13c042bb70f7f697201bcf2a4d0cb95e74271`, `0x2d31e45dce58572a99c51357164dc5283ff0c02d609250df1e6f4248bd62ee01` |
| Loss | **+80,512.62 USDT** |
| Bug class | Spot reserve ratio used as oracle → flash-loan price manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DKP_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DKP_exp" (rewrite)

`DKPExchange.exchange` reads the live USDT/DKP reserve ratio. Flash-borrow ~99.92% of the USDT out of the pair → 100 USDT buys 17,666.04 DKP → repay, restoring the pool → sell DKP at fair price for ~81,312 USDT → **+80,512.62 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-DKP_exp` forks BSC at block **26,284,131**:

- PoC: flash-swap ~36,800 USDT → `exchange(100 USDT)` → 17,666.04 DKP → repay → sell → **+80,512.62 USDT** (txs `0x0c850f54…4271`, `0x2d31e45d…ee01`).
- Registry notes: DKPExchange unverified; classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
