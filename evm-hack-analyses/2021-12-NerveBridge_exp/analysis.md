# 2021-12 — Nerve Bridge (Saddle `MetaSwap` fork): `swap` and `swapUnderlying` disagree on how to value the LP token, so an fUSD → LP → BUSD → fUSD loop mints free money

**Incident summary:** Nerve Bridge is a cross-chain stablecoin protocol on BSC whose swaps run on a **Saddle Finance**-style `MetaSwap` (a Solidity rewrite of Curve's Metapool: a pool between one "meta" stablecoin and the LP token of a base StableSwap pool). Its `MetaSwap` contract `0xd0fBF0A224563D5fFc8A57e4fdA6Ae080EbCf3D3` (logic at `0xf642f2A626a8B732619606C493aBFc2433dd2D35`) exposes two functions — **`swap`** (pool coin ↔ base-pool LP token) and **`swapUnderlying`** (pool coin ↔ individual base-pool coins, implemented by adding/removing base liquidity). The bug is that **the two implementations are inconsistent in how they value the LP token**: `swapUnderlying` (via `_calculateSwapUnderlying`) scales the LP token by the base pool's **virtual price** (which rises above 1 as fees accrue), while **`swap` (via `_calculateSwap` / a cached `baseVirtualPrice`) ignores it** — so `swap` always **underestimates the LP token** and hands out too much LP for a given meta-token input. (The registry's source analysis frames the same divergence around a **stale `baseVirtualPrice` cache** refreshed only after `BASE_CACHE_EXPIRE_TIME = 10 minutes`, letting an atomic round trip exploit the cached vs. actual price.) The attacker exploited the discrepancy with a flash loan: borrow BUSD → mint fUSDT/fUSD → **`swap` fUSD for more nerve3LP than it was worth → `removeLiquidityOneCoin` on the base `nerve3pool` for BUSD → `swapUnderlying` BUSD back into fUSD at the corner price**; with the LP fee/slippage mismatched, each loop leaves more fUSD than it started with. BlockSec caught the exploit on **15 November 2021** and documented **~200+ transactions** draining the fUSDT and UST metas; the attacker **exhausted the liquidity of Nerve's fUSDT and UST staking pools and gained 900 BNB**. The buggy code was forked from Saddle, which had already led to the **$8.2M Synapse Bridge** incident on 6 November 2021, but Nerve took no action. The registry entry `2021-12-NerveBridge_exp` (filed under December) replays the BUSD/fUSD leg at BSC fork block **12,653,565** with a ForTube 50,000 BUSD flash loan for **+39,052.28 BUSD** net.

| Field | Value |
|---|---|
| Date | 15 November 2021 (BlockSec monitoring); registry folder `2021-12-NerveBridge_exp`, fork block **12,653,565** |
| Chain / block | BSC |
| Vulnerable contract | `MetaSwap` `0xd0FBF0A224563D5fFc8A57e4fdA6Ae080EbCf3D3` (logic at `0xf642f2A626a8B732619606C493aBFc2433dd2D35`); `SwapUtils` `0x02338Ee742ddCDe44488640F4edf1Aa947E670E7`; BSC MetaSwap/fUSD leg |
| Victim pool | `MetaSwap` fUSD/nerve3LP pool + base `nerve3pool` `0x1B3771a66ee31180906972580adE9b81AFc5fCDc` |
| Tokens | meta token0 = **fUSD** `0x049d68029688eAbF473097a2fC38ef61633A3C7A` (6 dec); token1 = **nerve3LP** `0xf2511b5E4FB0e5E2d123004b672BA14850478C14` (18 dec); base underlyings = BUSD `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56`, USDT, USDC |
| Flash-loan source | ForTube / BSC Vault `0x0cEA0832e9cdBb5D476040D58Ea07ecfbeBB7672` (50,000 BUSD, fee 40 BUSD); BUSD↔fUSD via Ellipsis fUSD pool `0x556ea0b4c06D043806859c9490072FaadC104b63` |
| Attack tx | `0xea95925eb0438e04d0d81dc270a99ca9fa18b94ca8c6e34272fc9e09266fcf1d` (one of 200+) |
| Loss | **900 BNB (~$537K)** profit per BlockSec (attacker drained fUSDT and UST metas); registry/DeFiHackLabs header cites ~**$8M** across affected pools; PoC net **+39,052.28 BUSD** per run |
| Bug class | Stale cached oracle/virtual-price (price-cache desync) → broken StableSwap invariant via asymmetric round-trip |

## Sources (analysis articles)

1. **BlockSec** — *The Analysis of Nerve Bridge Security Incident*, 18 November 2021 — <https://blocksec.com/blog/the-analysis-of-nerve-bridge-security-incident>
2. **Halborn (Rob Behnke)** — *Explained: The Synapse and Nerve Bridge Hacks (November 2021)*, 25 November 2021 — <https://www.halborn.com/blog/post/explained-the-synapse-and-nerve-bridge-hacks-november-2021>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. BlockSec — "The Analysis of Nerve Bridge Security Incident" (rewrite)

On **Nov 15th, 2021**, BlockSec's internal monitoring system caught suspicious flash-loan transactions on BSC. After investigation they found an attack targeting **Nerve Bridge**, including the MetaPools of **fUSDT** and **UST**. By the time of writing, the attacker had **exhausted the liquidity of fUSDT and UST of Nerve's staking pools** and gained **900 BNB**. Surprisingly, the vulnerable code is **forked from Saddle.Finance**, which had already led to an **$800M** (later reported ~$8.2M) loss on **Synapse Bridge** on Nov 6th, 2021. The root cause is the **inconsistent implementation of calculating the exchange amount of tokens in different libraries**. No public report existed for the Synapse incident, so BlockSec provided a comprehensive analysis.

**Background: what is a MetaPool?** Curve provides two kinds of stablecoin pools: a standard StableSwap pool and a MetaPool. Standard pools are fully AMMs for different stablecoins and cannot isolate risk between stablecoins, which can cause large losses for LPs. The MetaPool addresses this: "it allows a single coin to be pooled with all the coins in another (base) pool without diluting its liquidity." It is essentially a swap pool between a stablecoin and the LP token of a base StableSwap pool. In this incident, one victim is the MetaPool of **fUSDT** and the LP token of **Nerve.3pool** (including BUSD, USDC and USDT), so the pool is essentially `[fUSDT, LP token of (BUSD, USDC, USDT)]` — fUSDT is the *pool stablecoin*, BUSD/USDC/USDT are the *underlying stablecoins*.

**Source of the vulnerable code.** Curve's MetaPool is written in Vyper; Saddle's dev team rewrote it in Solidity, and that was forked by both **Synapse** and **Nerve**. Synapse was attacked on Nov 6th (~**$8.2M** drained from the MetaPool, though no funds were actually lost due to a "silly" mistake by the attacker). Saddle took emergency action, **pausing all its MetaPool contracts**; **Nerve did not take any action**, which inevitably led to this incident. Relevant contracts: `MetaSwap 0xd0fBF0A224563D5fFc8A57e4fdA6Ae080EbCf3D3`, `SwapUtils 0x02338Ee742ddCDe44488640F4edf1Aa947E670E7`.

**Vulnerability.** A MetaPool has two important functions: **`swap`** (LP token ↔ pool stablecoin, via `_calculateSwap`) and **`swapUnderlying`** (pool stablecoin ↔ underlying stablecoins, via `_calculateSwapUnderlying`). The two functions are **implemented inconsistently**. The code that adjusts the LP token by the **"virtual price"** (which increases from a baseline of 1 as fees come in) appears in one and **is ignored by `swap`**, so the LP token's value is **underestimated**. In other words, **more LP tokens can be swapped out**. It is therefore possible to harvest more pool stablecoins by first fetching out the underlying stablecoins with the LP tokens, and then swapping pool stablecoins via `swapUnderlying`.

**Attack, five steps** (sample tx `0xea95925eb0438e04d0d81dc270a99ca9fa18b94ca8c6e34272fc9e09266fcf1d`):
1. Borrow **50,000 BUSD** using a flash loan from ForTube.
2. Swap 50,000 BUSD for **50,351 fUSDT** from Ellipsis.
3. Invoke `swap` of `MetaSwap` to swap 50,351 fUSDT for **36,959 Nerve 3-LP** with a relatively big slippage.
4. Invoke `removeLiquidityOneCoin` of `Nerve.3pool` with the LP tokens to remove **37,071 BUSD** of liquidity.
5. Invoke `swapUnderlying` of `MetaSwap` to swap BUSD for fUSDT, receiving **51,494 fUSDT**.

The attacker repeatedly executed these five steps (**around 200+ transactions**) to drain the MetaPool's liquidity and finally harvested **900 BNB**. Interestingly, the attacker simply adopted the Synapse incident's approach, which is not an optimized way to achieve the goal; it is possible to launch the attack far more efficiently (e.g. with optimized parameters in a single transaction). The result suggests the attacker might **not** fully understand the root cause of the vulnerability.

---

## 2. Halborn — "Explained: The Synapse and Nerve Bridge Hacks (November 2021)" (rewrite)

In November 2021, two DeFi hacks exploited the same underlying code. While the hack on **Synapse Bridge** (which drained over **$8 million** in tokens) ultimately failed due to a mistake by the hacker, the **Nerve Bridge** attacker stole about **900 BNB** worth over **$537,000**.

**Inside the attack.** Both Synapse and Nerve use code **forked from Saddle.Finance**, which contained a vulnerability in how it implemented two related functions: **`swap` and `swapUnderlying`**. These relate to the structure of the bridges' liquidity pools — MetaPools that contain a few different types of tokens and support cross-chain stablecoin markets. A MetaPool allows swaps between a stablecoin and an LP token that is itself based on several other stablecoins in the pool. In the Nerve Bridge hack, one target was **Nerve.3pool**, allowing swaps between **fUSDT** and an LP token of **BUSD, USD and USDC**. Here `swap` allows swaps between fUSDT and the LP token, while `swapUnderlying` swaps fUSDT and the underlying stablecoins. Under the hood, `swapUnderlying` uses swapped tokens to **add liquidity to the pool to get LP tokens**, then implements the same logic as `swap`.

The issue arises in the **calculation of the value of the LP token**: `swapUnderlying` calculates the "virtual price" of the LP token, while `swap` **ignores the virtual price**. As a result, `swap` always **underestimates** the LP token's value compared to `swapUnderlying`. The attacker exploited this discrepancy with a **flash loan attack**: by using `swap`, the attacker obtained an **inflated number of LP tokens** for the fUSDT they added; then they **removed BUSD liquidity** from the base pool to get BUSD, after which they used `swapUnderlying` to **exchange for more fUSDT than they started with**. By repeating the series, the attacker could drain value from the pool due to the slippage caused by the mismatched calculations.

**Lessons learned.** This vulnerability was made possible by using **two different implementations of shared functionality**. If this functionality were broken out into a shared library or function, the slippage that made these hacks possible would not exist. Both projects relied on third-party code for core functionality; doing so without a proper security audit places DeFi projects and their investors at risk. (In the Synapse case, a transaction by the attacker to move the $8 million in stolen funds to another chain **was rejected by validators**; the Nerve attacker was successful.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-12-NerveBridge_exp` replays the BUSD/fUSD leg on a BSC fork at block **12,653,565**:

- PoC flow: ForTube flash loan of **50,000 BUSD** (fee 40 BUSD) → Ellipsis fUSD pool mints fUSD → `MetaSwap.swap()` for nerve3LP → base pool `removeLiquidityOneCoin` for BUSD → `MetaSwap.swapUnderlying()` back to fUSD — the loop leaves **+39,052.28 BUSD** net per run.
- Live incident (BlockSec): ~**200+** such transactions drained the fUSDT and UST meta pools, ending with **900 BNB** profit; the registry's headline cites ~**$8M** across the affected pools.
- Registry source-level notes: the PoC pins the divergence to the **`baseVirtualPrice` cache** in `contracts_meta_MetaSwapUtils.sol` (`_updateBaseVirtualPrice` only refreshes when `block.timestamp > baseCacheLastUpdated + BASE_CACHE_EXPIRE_TIME`, 10 minutes); on-chain at the fork, MetaSwap token0 (fUSD) reserve ≈ **316,500.53 fUSD**; `MetaSwap/Swap/LPToken` Solidity **0.6.12** (optimizer, 10000 runs), base curve pool Vyper 0.2.11; attack tx `0xea95925e…cf1d`.
- Registry note on dating: the folder is `2021-12-NerveBridge_exp`, while the live Nerve exploit documented by BlockSec/Halborn occurred **15 November 2021**.
