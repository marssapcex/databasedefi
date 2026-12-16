# 2026-08 — BalancerV1BPool: Balancer V1 BPool — joinswapPoolAmountOut rounding drain (empirical reconstruction)

**Incident summary:** Balancer V1 joinswapPoolAmountOut lets the caller name the BPT out; the pool reverse-computes the single-token deposit via 18-decimal bmul/bdiv/bpow. MIN_BALANCE is only enforced in bind/rebind. Once public swaps drive the pool's WBTC (8 decimals) reserve to a couple of satoshi, that reverse formula rounds tokenAmountIn down to 1 sat, and the only lower bound is tokenAmountIn != 0. This PoC: 1. Compresses WBTC to ~2 sats with swapExactAmountIn(WETH → WBTC) (MAX_OUT_RATIO bounded). 2. Loops joinswapPoolAmountOut(WBTC, pao, maxIn=1) + exitswapPoolAmountIn(WBTC, pai, minOut=1) until it owns ~the entire BPT supply (~322 joins here vs ~100 in the live tx). 3. exitPools the BPT for a proportional cut of DPI / USDC / WETH / WBTC. Working capital is dealed (stand-in for nested Spark/Aave + Morpho + Uni V3 flash loans that net to zero). Asserts ≥99% of every original reserve and USD value ≈ $110,839. Verified BPool / BMath (same sources as the JoinswapRounding sibling): require(tokenAmountIn != 0) plus maxAmountIn = 1 is a 1-sat pass. Full poolAmountOut is minted. 18-decimal fixed-point power

**Loss: This pool ~$110,839 (99% of DPI/USDC/WETH/WBTC). SlowMist ~$234k is the five-pool aggregate. PoC: profit USD 110,975.05 output.txt.** Bug class: **vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,872,273 / 2026-08-31 |
| Chain / block | Ethereum / fork 25,872,273 / 2026-08-31 |
| Vulnerable contract | Balancer V1 BPool — 0x2257aaac34BcB27900291f7B84eE2565A6cbaC57 |
| Attacker | 0x338C7Ec9BefbB451d66Fd8A468c32184f5689a41 |
| Attacker contract | 0x9cAa8d0E44b22f50057d2F4ce0D1446529e11be3 |
| Attack tx | 0x72510b257cc09bde8435b83ac1636f9498ffc353583330600b5b8da43d0d1aff (block 25,872,274) |
| Loss | This pool ~$110,839 (99% of DPI/USDC/WETH/WBTC). SlowMist ~$234k is the five-pool aggregate. PoC: profit USD 110,975.05 output.txt |
| Bug class | vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-BalancerV1BPool_exp/BalancerV1BPool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-BalancerV1BPool_exp" (rewrite)

Balancer V1 joinswapPoolAmountOut lets the caller name the BPT out; the pool reverse-computes the single-token deposit via 18-decimal bmul/bdiv/bpow. MIN_BALANCE is only enforced in bind/rebind. Once public swaps drive the pool's WBTC (8 decimals) reserve to a couple of satoshi, that reverse formula rounds tokenAmountIn down to 1 sat, and the only lower bound is tokenAmountIn != 0. This PoC: 1. Compresses WBTC to ~2 sats with swapExactAmountIn(WETH → WBTC) (MAX_OUT_RATIO bounded). 2. Loops joinswapPoolAmountOut(WBTC, pao, maxIn=1) + exitswapPoolAmountIn(WBTC, pai, minOut=1) until it owns ~the entire BPT supply (~322 joins here vs ~100 in the live tx). 3. exitPools the BPT for a proportional cut of DPI / USDC / WETH / WBTC. Working capital is dealed (stand-in for nested Spark/Aave + Morpho + Uni V3 flash loans that net to zero). Asserts ≥99% of every original reserve and USD value ≈ $110,839. Verified BPool / BMath (same sources as the JoinswapRounding sibling): require(tokenAmountIn != 0) plus maxAmountIn = 1 is a 1-sat pass. Full poolAmountOut is minted. 18-decimal fixed-point power

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-BalancerV1BPool_exp`: loss This pool ~$110,839 (99% of DPI/USDC/WETH/WBTC). SlowMist ~$234k is the five-pool aggregate. PoC: profit USD 110,975.05 output.txt; date Ethereum / fork 25,872,273 / 2026-08-31.
- Registry classes: `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch · vuln/logic/price-calculation`.
