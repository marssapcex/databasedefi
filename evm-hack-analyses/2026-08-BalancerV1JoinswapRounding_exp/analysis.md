# 2026-08 — BalancerV1JoinswapRounding: Balancer V1 BPool joinswapPoolAmountOut rounding — mint BPT for 1 satoshi WBTC after dust compression

**Incident summary:** Balancer V1’s joinswapPoolAmountOut lets a caller choose how much BPT to mint and then reverse-computes the required single-token deposit via calcSingleInGivenPoolOut. That math is 18-decimal bmul/bdiv/bpow arithmetic. After the attacker compresses the pool’s 8-decimal WBTC balance to ~7 sats with public swaps, the reverse formula rounds tokenAmountIn down to 1 satoshi for multi-ether BPT outs. One hundred such joins (interleaved with 1-sat exitswapPoolAmountIn skims) mint ~6,687 BPT while paying ~100 sats total; ~4,408.8 BPT is kept and later exitPool’d. Held WBTC from the compression phase is then dumped back into the imbalanced pool (each sat extracts up to MAX_OUT_RATIO of USDC/WETH), and the final exit drains DPI/USDC/WETH/WBTC — about $234k on the primary pool. This is not the Nov-2025 Balancer V2 Composable Stable rounding campaign (2025-11-BalancerV2_exp). It is a V1 BPool join-path bug on dusty low-decimal reserves. Verified sources: sources/BPool_2257aa/BPool.sol, sources/BPool_2257aa/BMath.sol. 1. Direction of API: specifying output (BPT) and deriving input lets rounding f

**Loss: ~$234k USD across DPI / USDC / WETH / WBTC. PoC residual after flash stand-in repay: 546.26 DPI + 11.45 WETH + 27,710 USDC + 0.357 WBTC output.txt.** Bug class: **vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,872,273 (attack−1) / 2026-08-31 |
| Chain / block | Ethereum / fork 25,872,273 (attack−1) / 2026-08-31 |
| Vulnerable contract | Balancer V1 BPool — 0x2257aaac34BcB27900291f7B84eE2565A6cbaC57 (siblings: 0x1373E57F…, 0x9B208194…) |
| Victim / pool | PoC profit |
| Attacker | 0x338C7Ec9BefbB451d66Fd8A468c32184f5689a41 |
| Attacker contract | 0x9cAa8d0E44b22f50057d2F4ce0D1446529e11be3 |
| Attack tx | 0x72510b257cc09bde8435b83ac1636f9498ffc353583330600b5b8da43d0d1aff (block 25,872,274) |
| Loss | ~$234k USD across DPI / USDC / WETH / WBTC. PoC residual after flash stand-in repay: 546.26 DPI + 11.45 WETH + 27,710 USDC + 0.357 WBTC output.txt |
| Bug class | vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-BalancerV1JoinswapRounding_exp/BalancerV1JoinswapRounding_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-BalancerV1JoinswapRounding_exp" (rewrite)

Balancer V1’s joinswapPoolAmountOut lets a caller choose how much BPT to mint and then reverse-computes the required single-token deposit via calcSingleInGivenPoolOut. That math is 18-decimal bmul/bdiv/bpow arithmetic. After the attacker compresses the pool’s 8-decimal WBTC balance to ~7 sats with public swaps, the reverse formula rounds tokenAmountIn down to 1 satoshi for multi-ether BPT outs. One hundred such joins (interleaved with 1-sat exitswapPoolAmountIn skims) mint ~6,687 BPT while paying ~100 sats total; ~4,408.8 BPT is kept and later exitPool’d. Held WBTC from the compression phase is then dumped back into the imbalanced pool (each sat extracts up to MAX_OUT_RATIO of USDC/WETH), and the final exit drains DPI/USDC/WETH/WBTC — about $234k on the primary pool. This is not the Nov-2025 Balancer V2 Composable Stable rounding campaign (2025-11-BalancerV2_exp). It is a V1 BPool join-path bug on dusty low-decimal reserves. Verified sources: sources/BPool_2257aa/BPool.sol, sources/BPool_2257aa/BMath.sol. 1. Direction of API: specifying output (BPT) and deriving input lets rounding f

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-BalancerV1JoinswapRounding_exp`: loss ~$234k USD across DPI / USDC / WETH / WBTC. PoC residual after flash stand-in repay: 546.26 DPI + 11.45 WETH + 27,710 USDC + 0.357 WBTC output.txt; date Ethereum / fork 25,872,273 (attack−1) / 2026-08-31.
- Registry classes: `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation`.
