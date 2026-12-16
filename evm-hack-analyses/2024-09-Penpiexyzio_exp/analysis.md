# 2024-09 — Penpie (ETH): `_harvestBatchMarketRewards` trusts the **market's own `getRewardTokens()`** and credits the `balanceOf(this)` delta of whatever it names as rewards — pool registration was **permissionless**, so a **fake market** (via the real PendleMarketFactoryV3, attacker's SY) names the two real valuable LP tokens as "rewards", and in `redeemRewards → claimRewards` **re-enters Pendle** to mint those LPs into `PendleStaking`'s own balance: 1,367.72 agETH + 901.79 rswETH (~$5.6M; ~$27.3M total)

**Incident summary:** Penpie is a Pendle boosting layer: users deposit Pendle LP market tokens into **`PendleStaking`** (impl `0xFF51c6b493c1E4Df4e491865352353EAdff0f9f8`, Solidity v0.8.19, behind proxy `0x6E…`), which stakes them in Pendle for boosted yield and harvests markets' reward tokens for depositors. The fatal design choice is in `PendleStakingBaseUpg._harvestBatchMarketRewards` (contracts_pendle_PendleStakingBaseUpg.sol:618-668): for each market being harvested it (1) asks the **market** which tokens are its reward tokens — `market.getRewardTokens()`; (2) snapshots `balanceOf(this)` of each **before**; (3) calls `market.redeemRewards(this)`; (4) credits `amountAfter − amountBefore` of each "reward token" to that market's rewarder as new rewards. And **`registerPenpiePool` was permissionless** — `registerPool` (307-343) is gated by `_onlyPoolRegisterHelper` (231-234), whose helper exposed a **permissionless `registerPenpiePool(market)`** so anyone could register any market the legitimate Pendle factory produced. The attacker created a *fake* Pendle market with the real `PendleMarketFactoryV3` but their own contract as SY, registered it, and staked into it to own ~100% of the pool's receipt supply.

Attack (Ethereum mainnet, fork at **20,671,877**, attack tx in **20,671,878**, **Sep 3, 2024**, txs `0x7e7f9548f301d3dd863eac94e6190cb742ab6aa9d7730549ff743bf84cbd21d1` (createMarket) and `0x42b2ec27c732100dd9037c76da415e10329ea41598de453bb0c0c9ea7ce0d8e5` (drain); attacker contract `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f`, flash source Balancer Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8`):
1. the fake market returns the **two real valuable Pendle LP markets** (agETH `0xe1B4d34E8754600962Cd944B535180Bd758E6c2e`-market and rswETH `0xFAe103DC9cf190eD7535…`-market) from `getRewardTokens()`, so `PendleStaking` snapshots *those LP tokens* as if they were rewards;
2. in its `redeemRewards → claimRewards` callback it **reenters Pendle**, depositing flash-loaned agETH/rswETH to mint genuine agETH/rswETH-market LP tokens directly **into `PendleStaking`'s own balance** — the delta is then credited as "rewards" to the attacker's fake pool's rewarder;
3. the attacker claims them: this PoC slice nets **1,367.72 agETH + 901.79 rswETH (~2,270 ETH, ≈$5.6M)**; full incident **~$27.3M** across multiple Pendle markets.

**Loss: ~$27.3M total ($5.6M in this PoC).** Bug class: **trusting an attacker-controlled contract's view methods inside accounting (`balanceOf` delta credited as reward); reentrancy/balance-inflation during harvest; permissionless pool registration**.

| Field | Value |
|---|---|
| Date | Sep 3, 2024 (block **20,671,878**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PendleStaking` impl `0xFF51c6b493c1E4Df4e491865352353EAdff0f9f8` (v0.8.19) |
| Victim funds | agETH `0xe1B4…6c2e` + rswETH `0xFAe1…a6c0` |
| Flash source | Balancer Vault `0xBA122222…2C8` |
| Attacker contract | `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f` |
| Attack tx | `0x42b2ec27…d8e5` (drain), `0x7e7f9548…1d1` (createMarket) |
| Loss | **1,367.72 agETH + 901.79 rswETH (~$5.6M); ~$27.3M total** |
| Bug class | Fake market + reward-delta reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Penpiexyzio_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Penpiexyzio_exp" (rewrite)

Fake SY market returns real LP tokens as rewards; `redeemRewards` reenters to mint those LPs into PendleStaking; delta credited and claimed.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Penpiexyzio_exp` forks Ethereum at block **20,671,877**:

- PoC: **1,367.72 agETH + 901.79 rswETH** (~2,270 ETH, ≈$5.6M) (tx `0x42b2ec27…d8e5`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/logic/reward-calculation`.
