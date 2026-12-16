# 2026-03 — MovieToken: Movie Token (MT) double-count burn — BSC Mar 2026 ~$242K

**Incident summary:** 1. On sells, MT._transfer delivers net tokens to the pair for the swap and adds the same net amount to pendingBurnAmount (PendingBurnRecorded). 2. Anyone can call LP_MINING.distributeDailyRewards() → MT.extractFromPoolForLpMining → executes pending burn from the pair’s MT balance + pair.sync(). 3. Pair MT reserves collapse while WBNB stays → price inflates → attacker dumps remaining MT for nearly all pair WBNB. Open buys to arbitrary addresses revert: *“Buying not allowed: tokens can only be obtained through LP mining”*. Live attacker bypass (reproduced in PoC): 1. Tiny direct pair.swap buy to self + seed tiny LP. 2. Large swapExactTokensForTokensSupportingFeeOnTransferTokens with to = PancakeRouter (router is allowed). 3. removeLiquidityETHSupportingFeeOnTransferTokens flushes the router’s entire MT balance to the attacker. Then: pair flash-swap of WBNB repaid with MT (records huge pending burn) → second buy/flush → distributeDailyRewards → dump. - Profit WBNB wei: ~381746808261289395927 (~381.75 WBNB, matches live ~381.7) - CertiK: https://www.certik.com/blog/movie-token-incident-a

**Loss: ~$242K (~381.7 WBNB).** Bug class: **Sell path double-counts into pendingBurnAmount; public burn drains pair inventory**.

| Field | Value |
|---|---|
| Date | 2026-03-10 |
| Chain / block | BSC |
| Vulnerable contract | Movie Token (MT) 0xb32979f3A5b426a4A6Ae920f2B391D885Abf4C18 |
| Victim / pool | 0xb32979f3A5b426a4A6Ae920f2B391D885Abf4C18 (Movie Token / MT) |
| Attacker | 0xDB0901A3254f47c0CE57fFFCE2C730Bc33A1c0e1 |
| Attacker contract | 0xDf7eD22d1FA65eAc11A0806b7bb5F35d4A1e957D |
| Attack tx | 0xfb57c980286ea8755a7b69de5a74483c44b1f74af4ab34b7c52e733fc62dfca6 @ block 85677691 |
| Loss | ~$242K (~381.7 WBNB) |
| Bug class | Sell path double-counts into pendingBurnAmount; public burn drains pair inventory |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-MovieToken_exp/MovieToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-MovieToken_exp" (rewrite)

1. On sells, MT._transfer delivers net tokens to the pair for the swap and adds the same net amount to pendingBurnAmount (PendingBurnRecorded). 2. Anyone can call LP_MINING.distributeDailyRewards() → MT.extractFromPoolForLpMining → executes pending burn from the pair’s MT balance + pair.sync(). 3. Pair MT reserves collapse while WBNB stays → price inflates → attacker dumps remaining MT for nearly all pair WBNB. Open buys to arbitrary addresses revert: *“Buying not allowed: tokens can only be obtained through LP mining”*. Live attacker bypass (reproduced in PoC): 1. Tiny direct pair.swap buy to self + seed tiny LP. 2. Large swapExactTokensForTokensSupportingFeeOnTransferTokens with to = PancakeRouter (router is allowed). 3. removeLiquidityETHSupportingFeeOnTransferTokens flushes the router’s entire MT balance to the attacker. Then: pair flash-swap of WBNB repaid with MT (records huge pending burn) → second buy/flush → distributeDailyRewards → dump. - Profit WBNB wei: ~381746808261289395927 (~381.75 WBNB, matches live ~381.7) - CertiK: https://www.certik.com/blog/movie-token-incident-a

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-MovieToken_exp`: loss ~$242K (~381.7 WBNB); date 2026-03-10.
- Registry classes: `Sell path double-counts into pendingBurnAmount; public burn drains pair inventory`.
