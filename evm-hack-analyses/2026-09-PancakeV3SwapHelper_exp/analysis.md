# 2026-09 — PancakeV3SwapHelper: Pancake V3 Swap Helper — Signed Swap Delta Misread as the WBNB Payout

**Incident summary:** 0x222C8580eaA32f6f5a728bda0129CFA485eCc52D is an unverified helper that pulls an ERC-20, swaps it for WBNB on Pancake V3, unwraps WBNB, and forwards BNB to a caller-chosen recipient. Pancake V3's swap reports signed deltas: a positive delta is what the pool must be paid, a negative delta is what the pool has already sent. On the USDT → WBNB 0.01% pool, USDT is token0 and WBNB is token1, so an exact-input swap returns (+usdtIn, -wbnbOut). The helper unwraps uint256(amount0) — the USDT input — instead of uint256(-amount1). Both tokens use 18 decimals, and this fill traded at 790.189995 USDT per WBNB (1651021225164017256 / 2089397784051482). Passing 1.651021225164017256 USDT therefore made the helper unwrap 1.651021225164017256 WBNB, almost the entire balance that was already sitting on the contract. The pool's real output, 0.002089397784051482 WBNB, is what the helper still holds at the end (output.txt:191). The caller does not need capital beyond a flash loan. Moolah lent 3.651021225164017256 USDT at zero fee (output.txt:42). 1.651021225164017256 USDT went into the helper. The BNB tha

**Loss: 1.648868884526157960 BNB after the live tx fee (1,132,330 gas × 0.05 gwei = 0.0000566165 BNB). The PoC logs the pre-gas profit 1.648925501026157960 BNB (output.txt:8). Alert figure ~1.6488688845 BNB (~$1.30K).** Bug class: **vuln/logic/missing-validation · vuln/logic/incorrect-state-transition · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / block 123,534,292 / 2026-09-23 08:37:28 UTC (block timestamp 1790152648, also the deadline word in the trace) |
| Chain / block | BSC (chainId 56) / block 123,534,292 / 2026-09-23 08:37:28 UTC (block timestamp 1790152648, also the deadline word in the trace) |
| Vulnerable contract | Unverified token-to-BNB helper — 0x222C8580eaA32f6f5a728bda0129CFA485eCc52D. Entry used on-chain: swapTokenForBNBWithRecipient selector 0x6c26c88a |
| Victim / pool | USDT/WBNB fee 100 (0.01%) — 0x172fcD41E0913e95784454622d1c3724f546f849. token0 = USDT, token1 = WBNB |
| Attacker | 0x804D75DB19Ef595FD7F540262FAFa2FdA3E7d101 |
| Attacker contract | Live deployment (the tx to is null; the exploit runs in the constructor) — 0x43492c467986eaE378A1f8F8afC0B6f2417C3A2f. PoC repro contract PancakeV3SwapHelperAttack at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f (output.txt:15) |
| Attack tx | 0x70bc4ff8439f74d26d454a53e9a135ac3659a958aa3462218d0db7ed55cf5104 |
| Loss | 1.648868884526157960 BNB after the live tx fee (1,132,330 gas × 0.05 gwei = 0.0000566165 BNB). The PoC logs the pre-gas profit 1.648925501026157960 BNB (output.txt:8). Alert figure ~1.6488688845 BNB (~$1.30K) |
| Bug class | vuln/logic/missing-validation · vuln/logic/incorrect-state-transition · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-PancakeV3SwapHelper_exp/PancakeV3SwapHelper_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-PancakeV3SwapHelper_exp" (rewrite)

0x222C8580eaA32f6f5a728bda0129CFA485eCc52D is an unverified helper that pulls an ERC-20, swaps it for WBNB on Pancake V3, unwraps WBNB, and forwards BNB to a caller-chosen recipient. Pancake V3's swap reports signed deltas: a positive delta is what the pool must be paid, a negative delta is what the pool has already sent. On the USDT → WBNB 0.01% pool, USDT is token0 and WBNB is token1, so an exact-input swap returns (+usdtIn, -wbnbOut). The helper unwraps uint256(amount0) — the USDT input — instead of uint256(-amount1). Both tokens use 18 decimals, and this fill traded at 790.189995 USDT per WBNB (1651021225164017256 / 2089397784051482). Passing 1.651021225164017256 USDT therefore made the helper unwrap 1.651021225164017256 WBNB, almost the entire balance that was already sitting on the contract. The pool's real output, 0.002089397784051482 WBNB, is what the helper still holds at the end (output.txt:191). The caller does not need capital beyond a flash loan. Moolah lent 3.651021225164017256 USDT at zero fee (output.txt:42). 1.651021225164017256 USDT went into the helper. The BNB tha

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-PancakeV3SwapHelper_exp`: loss 1.648868884526157960 BNB after the live tx fee (1,132,330 gas × 0.05 gwei = 0.0000566165 BNB). The PoC logs the pre-gas profit 1.648925501026157960 BNB (output.txt:8). Alert figure ~1.6488688845 BNB (~$1.30K); date BSC (chainId 56) / block 123,534,292 / 2026-09-23 08:37:28 UTC (block timestamp 1790152648, also the deadline word in the trace).
- Registry classes: `vuln/logic/missing-validation · vuln/logic/incorrect-state-transition · vuln/logic/price-calculation`.
