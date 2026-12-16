# 2020-12 — Cover Protocol `Blacksmith`: stale memory snapshot turns a 1-wei pool into ~40 quintillion COVER

**Incident summary:** `Blacksmith` is COVER's "shield mining" rewards contract. Each pool tracks an ever-increasing `accRewardsPerToken` (`pool.accRewardsPerToken += coverRewards / lpTotal`), and each miner stores a `rewardWriteoff` so that on claim they receive `amount × accRewardsPerToken / CAL_MULTIPLIER − rewardWriteoff`. In `deposit()` the contract reads the pool struct into **memory** *before* calling `updatePool()` (line 118 vs 121): `Pool memory pool = pools[_lpToken];` captures the OLD `accRewardsPerToken`, `updatePool(_lpToken)` then bumps the **storage** value, and line 130 sets `miner.rewardWriteoff` from the **stale memory** value. On the next claim the contract reads the new, high storage `accRewardsPerToken` and mints the entire difference as fresh COVER. The effect is amplified because the pool held only **1 wei** of BPT, so `updatePool()`'s `coverRewards.div(lpTotal)` divided by 1 and inflated `accRewardsPerToken` by ~7.84e17× in one update. In the registry reproduction a deposit + claim of 15,255.55 BPT minted **40,316,176,729,922,452,045 COVER** (~4.03e19) against a real supply of ~84,891.59 COVER. In the real incident the exploiters minted quoted amounts of "40+ quintillion" COVER, sold into DEXes, and one returned 4,351 ETH (~34% of the ~$9.4M damage); total taken ~$9.4M, recovered ~$3.2M.

| Field | Value |
|---|---|
| Date | 28 December 2020, 08:08:12 AM UTC |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,542,309** |
| Vulnerable contract | `Blacksmith` (shield mining) — `0xE0B94a7BB45dD905c79bB1992C9879f40F1CAeD5` |
| Minted token | `COVER` — `0x5D8d9f5b96f4438195BE9b99eee6118Ed4304286` |
| Victim pool | Balancer 98/2 COVER-DAI BPT — `0x59686E01Aa841f622a43688153062C2f24F8fDed` (newly added) |
| PoC actor (registry) | `0x00007569643bc1709561ec2E86F385Df3759e5DD` (Grap Finance: Deployer) |
| Exploiter 1 address (post-mortem) | `0x85abf036ca922e56fed670f4d3ce53fc4ea52b95` (funds sent here) |
| Stable exploiter address (mudit.blog) | `0xf05Ca010D0Bd620cc7C8E96e00855ddE2C2943DF` |
| Example exploit txs | `0xd721b0ef2886f14b75548b70d2d1fd82bea085ca24f5de29b833a64cfd8f7a50` (first deposit); `0xadf27f5dd052482d46fdf69a5208a27cc7352522c7c19bbde5aee18f6ea4373b` (withdraw, ~703.64 COVER); `0xca135d1c4268d6354a019b66946d4fbe4de6f7ddf0ff56389a5cc2ba695b035f` (claim, 40,796,131,214,802,500,000.212114436030863813 COVER) |
| Loss | ~$9.4M damage, ~$3.2M recovered (4,351 ETH returned); total claimable supply inflated by quoted "40+ quintillion" COVER (1 quintillion = 10^18) |
| Bug class | Stale in-memory accounting snapshot → reward-writeoff desync → unbounded token mint (business logic) |

## Sources (analysis articles)

1. **Cover Protocol** — *12/28 Post-Mortem*, 29 December 2020 — <https://coverprotocol.medium.com/12-28-post-mortem-34c5f9f718d4>
2. **PeckShield** — *Cover Incident: The Unlimited Token-Minting Vulnerability*, 28 December 2020 — <https://peckshield.medium.com/cover-incident-the-unlimited-token-minting-vulnerability-f3afd9d2405c>
3. **Mudit Gupta** — *Cover protocol hack analysis: Infinite Cover tokens minted via an exploit*, 28 December 2020 — <https://mudit.blog/cover-protocol-hack-analysis-tokens-minted-exploit/>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text. Addenda summarise Cover's audit context (Secureum #5) and the registry reproduction.

---

## 1. Cover Protocol — "12/28 Post-Mortem" (rewrite)

### Summary

On 28 December 2020 at 08:08:12 AM UTC an exploit was abused on Cover Protocol's shield mining contract (`Blacksmith`, tx `0xd721b0ef2886f14b75548b70d2d1fd82bea085ca24f5de29b833a64cfd8f7a50`). The **core Cover Protocol product is not affected** and is functioning as intended. This exploit only affected the mining contract and the $COVER token.

### Root cause

**The bug.** This line of code caused the updating of the pool state to be ineffective on the miner's state when depositing. This misalignment causes Blacksmith to mint more rewards to the miner. The bug had been present (unknown to the devs) in the Blacksmith contract since the day it was deployed after being audited.

A community member informed the team on 27 December at 6pm UTC that they were able to gain a little rewards boost on their deposit. After investigating, Cover attempted to mitigate:

- Adding an update-pool transaction before the deposit so the pool was updated when a user deposits (mitigating for users of the UI).
- Starting a cron job to run every 20 minutes to update any pool that had not been updated recently.

The more frequently the pools are updated, the less extra reward miners get; the team believed these two measures made the problem not worth exploiting. To their regret they missed the **amplifier**.

**The amplifier.** The missed amplifier was the difference between the amount the miner deposits and the total lpTokens existing in the pool pre-deposit. The greater the difference (1 wei vs 1e18 wei, for example), the bigger the extra reward the bug causes. If the difference is big enough, the time passed does not matter: miners can still gain an approximately infinite amount of COVER. In Grap Finance's interactions, **1 wei** was left in the pool; that multiplied the rewards by **1e18+**, causing the mint of 40 quadrillion $COVER. This happened on all pools with less than 1e18 lpToken total deposited — mostly new pools — and the exploiter was the first to act.

### Timeline — Exploiter 1

- **Dec-28 04:09:27 AM UTC** — a new Balancer pool (`0x59686e01aa841f622a43688153062c2f24f8fded`) was added to the Blacksmith contract from the team's multisig via tx `0xe5173fffaed3342b53d41319dc538e7923e287e962df2d27f5e425c633db45d4` for the new coverage expirations.
- **08:08:12 AM UTC** — an attacker executes the first deposit to the contract, depositing **1,326,880 BPT tokens** (tx `0xd721b0ef…`).
- **08:11:16 AM UTC** — the same attacker calls `withdraw()`, exploiting the contract for ~**703.64 $COVER** and withdrawing **1,326,878.99 BPT** (tx `0xadf27f5dd052482d46fdf69a5208a27cc7352522c7c19bbde5aee18f6ea4373b`).
- **08:47:15 AM UTC** — the first sell of the exploited $COVER tokens (tx `0x66128a1685605b1798c852e14db0b0232a56e3bebf7f3f35b168642801754beb`). During this time multiple accounts were abusing the exploit and selling their $COVER on the market.
- **09:18:28 AM UTC** — the attacker continues minting while the attack vector is still present (tx `0xf81fb72ee096e0d7afe4b99a55b723110604fb26ec82846043cfc396e1fa79da`).

In total, Exploiter 1 stole around **$4.4 million** of user funds and transferred it to address `0x85abf036ca922e56fed670f4d3ce53fc4ea52b95`; the team actively tracked that address and others participating in the exploit.

### Timeline — Grap Finance

- **11:54:47 AM UTC** — Grap Finance: Deployer (`0x00007569643bc1709561ec2e86f385df3759e5dd`, an EOA) deposited **15,255.552810089260015362 BPT** (DAI/Basis pool) into the Blacksmith farming contract (tx `0x77490baee41a9b35a6e87d49453c7329c7517c10ce6ce26b4c142692a2877e65`).
- **11:58:04 AM UTC** — Grap Finance: Deployer withdraws its **15,255.552810089260015361 BPT** (DAI/Basis pool), leaving just **1 wei** in their balance in the Blacksmith contract (tx `0x88ce99fc1cb695db82d83ce5fe587396744841d3a123687f95b18df6a3106818`).
- **11:58:56 AM UTC** — another user (`0xdf1aefb979d180b4d67cca9abb4c5108c89dc8a4`) withdraws most of their full balance (**1,007.599009946121991627 BPT**) from Blacksmith. Now Grap Finance alone has all liquidity for the DAI/Basis pool on the shield mining contract: exactly **1 wei** (tx `0xa27fb73caddb1cf24aa7a5afe84eed13db2f0a889a6ee0f3d5e6226a76c0fd9c`).
- **12:00:21 PM UTC** — Grap Finance: Deployer deposits back **15,255.552810089260015361 BPT** (DAI/Basis pool) on the Blacksmith contract (tx `0xbd1fcda7006ddd58b18cb3bfbd01ef2d1a979be596e1c73be1d7d65fd7eb8215`).
- **12:02:04 PM UTC** — Grap Finance: Deployer claims the rewards; because of only **1 wei** of balance combined with the storage/memory issue, this led to the minting of **40,796,131,214,802,500,000.212114436030863813 $COVER** (tx `0xca135d1c4268d6354a019b66946d4fbe4de6f7ddf0ff56389a5cc2ba695b035f`).
- **12:29:03 PM UTC** — Grap Finance: Deployer starts to sell as many tokens as possible through 1inch.exchange in multiple transactions (tx `0xaf94d9b537a13819e873b37160594af2b1cc70b420d0b160a02e341566866a6b`; tx `0x01b3517845ed9c6b7b40d57bd71ac1a89fec080c5b8988f764d8226ac5caa959`).
- **12:59:27 PM UTC** — Grap Finance: Deployer burns minted tokens (tx `0xe6c068ca3605228b2435a414f2b372057340f77d3fe9f1d3967eb1ad128cb5d2`).
- **1:41:01 PM UTC** — Grap Finance: Deployer sends the **4351 (1 + 4350) ETH** extracted by selling $COVER to the deployer account, which accounts for **34%** of the total exploit damage (**$9.4 million**) — tx `0x23cb9bdf14eed955a84da3f3cfcf296356c0f897dec0b99e85151a7f084a3051` and tx `0xc2fd5094c1e108f83222a86bd46b35fc0da35616385d681964b22003643f982e`.

### Timeline of the Cover Protocol team

- **08:11:16 AM UTC** — the first major mint of ~703.64 $COVER was made by exploiter 1 (tx `0xadf27f…`).
- **10:54:00 AM UTC** — a non-dev team member is notified of the incident and rushes to notify the core team; unfortunately all the devs were asleep.
- **12:02:04 PM UTC** — Grap Finance: Deployer mints 40,796,131,214,802,500,000.212114436030863813 $COVER.
- **12:04:00 PM UTC** — 2 core team members wake up and are instantly notified; they begin working on mitigating the exploit.
- **12:22:19 PM UTC** — the core team successfully removes minting rights from the Blacksmith contract and moves minting permissions to a dummy contract (tx `0xaaa09c1246cf2ff111464d2947d764967c5c28c7cc353d5d906a320d4a6588fc`) to prevent further exploitation of the mint.
- **1:30:00 PM UTC** — the core team begins speaking with Yearn partners to study the exploit; later, at 11:51 PM UTC, after thorough observation and discussion, Emiliano Bonassi successfully replicates it in a test.

### Moving forward

Cover says it is still on target to release V2 (Q1 2021). A **compensation plan** using a snapshot (taken at some point before block **#11541219**) to distribute a new token and the returned 4,351 ETH will be drafted in the next couple of days. The post acknowledges the Yearn ecosystem and contributors who gathered information (Leo Cheng; Sam122; x48; banteg; milkyklim; Emiliano Bonassi; Julien Bouteloup and the REKT team; Facu; dougETH; andy8052; dudesahn; Vasa; the PeckShield team; the Arcadia Group team; Binance). It ends with a disclaimer that COVER is a completely valueless governance token with 0 financial value.

---

## 2. PeckShield — "Cover Incident: The Unlimited Token-Minting Vulnerability" (rewrite)

PeckShield notes its analysis is based on the initial finding by @nomorebear.

Starting at 08:08:12 AM UTC on 28 December 2020, Cover's `Blacksmith` contract was exploited to mess up the total amount of COVER tokens in circulation, with at the time of writing **40+ quintillion COVERs** (1 quintillion = 10^18). The incident was due to a **business logic bug** in how COVER rewards for staking users are calculated. PeckShield notes it appears to be a white-hat operation and the gains from the exploit were already returned to the team.

### Summary

This incident was due to a business bug in the protocol that mis-calculates the reward amount for staking users. There is no flashloan or price manipulation involved. Normal staking and unstaking operations directly result in the wrong amount of COVER tokens being minted. The bug has been exploited to issue more than 40+ quintillion COVERs. The minted tokens were sold off at various DEX platforms, and the gains were returned to the team.

### The unlimited minting vulnerability

Analysis starts from the transaction behind one specific staking operation: `0xd721b0ef2886f14b75548b70d2d1fd82bea085ca24f5de29b833a64cfd8f7a50`. The staking operation can be divided into three steps:

1. Update the pool by computing the COVER rewards minted in the elapsed period with the latest `accRewardsPerToken` (via `updatePool()` at **line 121**);
2. Claim the miner's rewards (via `_claimCoverRewards()` and `_claimBonus()` at **lines 125–126**);
3. Record the miner's status with the staked amount and the associated `rewardWriteoff` and `bonusWriteoff` (**lines 128–131**).

The issue comes from the **`rewardWriteoff` mis-calculation** in the third step. The current calculation `miner.amount.mul(pool.accRewardsPerToken).div(CAL_MULTIPLIER)` (**line 130**) uses `pool.accRewardsPerToken`, which is defined as `memory` (**line 118**) and is thus outdated without being updated in `updatePool()`. Since it is outdated, the resulting `rewardWriteoff` is smaller than expected. When the same staking user next claims rewards, the `Blacksmith` contract mints extra COVER tokens. A crafted input with a staked amount can greatly amplify the minted amount. At the time, more than 40 quintillion COVERs had been minted into circulation.

### The funds

Though the incident led to unlimited minting of COVER, these minted tokens were dumped on various DEX platforms, dramatically lowering the token price. The white-hat behind the attack already returned the gains of **4,350 ETH** to the team in transaction `0xc2fd5094c1e108f83222a86bd46b35fc0da35616385d681964b22003643f982e`.

---

## 3. Mudit Gupta — "Cover protocol hack analysis: Infinite Cover tokens minted via an exploit" (rewrite)

Mudit Gupta writes that on 28 December 2020 "the year that keeps on giving", a bug was exploited in Cover protocol's liquidity mining/farming contract called `Blacksmith`. Multiple hackers used the bug to mint practically infinite tokens. The biggest hacker burned most of the hacked tokens and returned **4,350 ether**, but around **70 thousand Cover tokens** still remain in circulation that were created using the exploit and shouldn't exist. The original hacker (`0xf05Ca010D0Bd620cc7C8E96e00855ddE2C2943DF`) cashed out about **1,400 ether, 1 million DAI, 3k LINK and 90 WBTC** — about **$4.4 million** in total.

### The bug

The bug is present on **line 118** of the `Blacksmith.sol` smart contract. The contract caches the pool data in memory to save gas, updates the pool data in storage, but forgets to update the cached data. The outdated cached data is later used in calculations, enabling the hack.

### How it was executed

1. A new pool was approved for liquidity mining merely hours before the hack (tx `0xe5173fffaed3342b53d41319dc538e7923e287e962df2d27f5e425c633db45d4`). The pool is perfectly normal, but because it was new, the Blacksmith contract held no LP tokens of it.
2. The attacker deposited some tokens of this pool into the Blacksmith contract (tx `0x77490bae…`).
3. Blacksmith tracks rewards per token. If a lot of tokens are locked, the per-token reward is small; if very few tokens are locked, the per-token reward is large. The relevant variable is `accRewardsPerToken`, calculated as `totalPoolRewards / totalTokenBalance`.
4. The attacker then withdrew almost all LP tokens from Blacksmith (tx `0x88ce99fc…`), reducing `totalTokenBalance` to almost zero.
5. The attacker deposited tokens again (tx `0xbd1fcda7…`). Here the bug showed its true colours: since `totalTokenBalance` had been greatly reduced in the previous transaction, the newly calculated `accRewardsPerToken` shot up. The contract uses `rewardWriteoff` to keep the effect of `accRewardsPerToken` in check, but due to the bug the old (small) value of `accRewardsPerToken` was used when calculating `rewardWriteoff`, so the large value of `accRewardsPerToken` remained unchecked.
6. The attacker withdrew their rewards (tx `0xca135d1c…`). With a large, unchecked value in `accRewardsPerToken`, the total reward paid out was inflated and the contract minted **40,796,131,214,802,500,000 COVER** tokens.

These were the steps of the biggest hacker; others did very similar things.

### Final thoughts

The Cover protocol team was asleep while all of this was going on, but they removed minting access from the Blacksmith contract as soon as they woke up to stop the attacks. They were considering restoring a snapshot of the tokens from before the hack. Mudit says restoring snapshots is controversial but seems the best way forward (comparing it with the 2013 Bitcoin infinite-mint incident resolved by a fork), and advises Cover to fix the bug, get a fresh audit from a new team, and relaunch the new token. He credits banteg, Sorawit Suriyakarn (@nomorebear) and Valentin Mihov.

---

## Addendum — audit context (Secureum #5, "Making Cover SAFU", 7 February 2021)

Rajeev (Secureum) summarises the Hacken/PeckShield/Arcadia/MixBytes/Maxsam4 audits of Cover, noting that (per Cover's docs) there had been four audits: PeckShield, Arcadia Group, MixBytes and Maxsam4, and that a bug in `Blacksmith.sol` allowed infinite $COVER minting and was exploited multiple times resulting in a loss of over $4M. Secureum explains the mechanism as: the `pool` data cached in memory (to presumably save gas) is invalidated when the corresponding data is updated in storage, but the invalidated memory-cached `pool` data is then used later — the vulnerability, quoted from mudit.blog's code snippet. Secureum notes that detecting this depends on data-flow analysis specific to the contract logic and is unlikely to be caught by automated static analysis, while manual analysis should have detected the inconsistency. The post also notes that the Arcadia audit (1 December 2020, covering the Blacksmith contract) was among the audits whose report users were being walked through.

---

## Addendum — under the hood in the registry reproduction

The registry entry `2020-12-Cover_exp` reproduces the exploit on a mainnet fork at block 11,542,309 and its trace confirms the exact storage numbers:

- Before the attack: `accRewardsPerToken = 3,369,487,996`, `miner.amount = 0`, `miner.rewardWriteoff = 0`, BPT held by `Blacksmith` for this pool (`lpTotal`) = **1 wei**, COVER total supply = **84,891.59 COVER**; `weeklyTotal = 654e18` COVER/week, `CAL_MULTIPLIER = 1e12`.
- `deposit(BPT, 15255.552810089260015361e18)` triggers `updatePool()`, which computes `coverRewards / lpTotal` with `lpTotal = 1`, pushing `accRewardsPerToken` to **2,642,721,455,708,858,231,723,817,130** (a ~7.84e17× jump). The same call sets `miner.rewardWriteoff = 51,403,402,065,939,829,310` — computed from the stale memory `pool` (old acc ≈ 3.37e9), not from the value `updatePool` just wrote.
- `claimRewards(BPT)` runs `updatePool` once more (acc → `2,642,721,455,708,858,231,723,990,360`) and computes

  ```
  minted = miner.amount × acc_new / CAL_MULTIPLIER − rewardWriteoff
         = 15255552810089260015361 × 2642721455708858231723990360 / 1e12
           − 51403402065939829310
         = 40,316,176,729,922,452,045.196… COVER
  ```

  matching the mint figure cited in the registry write-up (and close to the 40,796,131,214,802,500,000.212114436030863813 minted by Grap Finance's claim in the live incident, which differed because the pool state at that block was slightly different).
- Had `deposit()` re-read the pool from storage after `updatePool`, the writeoff would have been `amount × acc_new / CAL ≈ 4.03e19`, exactly cancelling the claim and yielding zero pending rewards.
