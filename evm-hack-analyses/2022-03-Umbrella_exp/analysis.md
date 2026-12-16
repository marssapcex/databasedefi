# 2022-03 — Umbrella Network Polar Stream: an unchecked subtraction underflows `_totalSupply`/`_balances`, so `withdraw(amount > stake)` pays out the pool's LP tokens

**Incident summary:** **Umbrella Network** is a cross-chain oracle/data protocol. Its **Polar Stream 2.0** staking contracts on **Ethereum and BSC** (registry: `StakingRewards` at `0xB3FB1D01B07A706736Ca175f827e4F56021b85dE`) ran a classic **Synthetix-style `StakingRewards`** contract that, on 20–21 March 2022, was exploited via an **integer underflow in `withdraw`**. In `_withdraw`, the contract computes **`_totalSupply - amount`** and **`_balances[user] - amount`** **without SafeMath / without an overflow check** (pre-0.8 unchecked math). By calling `withdraw` with an **`amount` larger than their stake** (i.e. larger than `_balances[user]`), the subtraction **underflows to a huge number**: `_balances[user]` becomes astronomically large and the contract's balance bookkeeping (`_totalSupply`) is corrupted, so the contract then transfers out LP tokens to the attacker. Umbrella Network's post-mortem: "On Sunday, March 20th, 2022, bad actors managed to exploit issues with the smart contract code in our Polar Stream 2.0 staking contract on both ETH and BSC. As a result, they managed to **drain both pools of all of the LP tokens** that were staked in those vaults. A total of **9,011 LP tokens** were taken from Polar ETH 2.0 and another **8,727 LP tokens** from Polar BSC 2.0." The hackers then **removed all liquidity** from the **Uniswap UMB-ETH** and **PancakeSwap UMB-BNB** pools and **sold ~2.2 million UMB** on the market. Total damage: **~$700K**; Knownsec's BSC trace (`0x784b68dc7d06ee181f3127d5eb5331850b5e690cc63dd099cd7b8dc863204bf6`) shows the attacker obtained **156 Pancake-LP tokens** on BSC and **8,792 UNI-V2 tokens** on Ethereum, converting to ETH/UMB/BNB. The team noted the Polar 2.0 staking contract was the one that **missed re-audit** (SlowMist audited the 1.0 contracts, CertiK the 2.0 contracts except this one), and committed to buying back **2.2M UMB** from the market. Umbrella was insured with Uno Re, which paid **$500K** of the claim to 91% of affected wallets. Overshadowed the same week by Ronin's $625M hack, the registry PoC (fork block **14,421,983**) reproduces the underflow.

| Field | Value |
|---|---|
| Date | 20–21 March 2022 (fork block **14,421,983**) |
| Chain / block | Ethereum mainnet + BSC |
| Vulnerable contract | Umbrella `StakingRewards` (Polar Stream 2.0) — `0xB3FB1D01B07A706736Ca175f827e4F56021b85dE` |
| Attacker | `0x1751e3e1aaf1a3e7b973c889b7531f43fc59f7d0` (contract `0x89767960…`) |
| Attack tx | `0x33479bcfbc792aa0f8103ab0d7a3784788b5b0e1467c81ffbed1b7682660b4fa`; BSC `0x784b68dc7d06ee181f3127d5eb5331850b5e690cc63dd099cd7b8dc863204bf6` |
| Loss | **~$700K** — 9,011 LP tokens from Polar ETH 2.0 and 8,727 LP tokens from Polar BSC 2.0 drained, ~2.2M UMB sold; Knownsec trace: 156 Pancake-LP (BSC) + 8,792 UNI-V2 (ETH) |
| Bug class | Integer underflow — `_withdraw` computes `_totalSupply - amount` and `_balances[user] - amount` without SafeMath (pre-0.8 / using unchecked math), so withdrawing more than your stake underflows to a huge number and the contract sends you the LP tokens |

## Sources (analysis articles)

1. **Umbrella Network (John Chen)** — *Update On Polar Stream Exploit*, 22 March 2022 — <https://medium.com/umbrella-network/update-on-polar-stream-exploit-b2f4526327f2>
2. **Knownsec Blockchain Lab** — *UmbNetwork Attack Event Analysis*, 21 March 2022 — <https://www.reddit.com/user/KS_Blockchain/comments/tj8kz2/knownsec_blockchain_lab_umbnetwork_attack_event/>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Umbrella Network — "Update On Polar Stream Exploit" (rewrite)

On **Sunday, March 20th, 2022**, bad actors managed to exploit issues with the smart contract code in Umbrella Network's **Polar Stream 2.0 staking contract on both ETH and BSC**. As a result, they managed to **drain both pools of all of the LP tokens** that were staked in those vaults. A total of **9,011 LP tokens** were taken from **Polar ETH 2.0** and another **8,727 LP tokens** from **Polar BSC 2.0**. The hackers subsequently **removed all the liquidity associated with those LP tokens** from both the **Uniswap UMB-ETH pool** and the **PancakeSwap UMB-BNB pool**, then **sold around 2.2 million UMB tokens** in the open market.

The draining of both Polar Stream staking pools has also led to another issue: the **over-emission of rUMB2** as rewards to all stakers in the Polar Stream, particularly on BSC — overall, a total of **493,885 rUMB2 on ETH** and **12,281,892 rUMB2 on BSC** had been distributed since the rewards program started just days earlier.

"As a general rule, all of our smart contracts and code is audited. However, the **Polar Stream staking contract which was the one that was exploited, was missed and not re-audited**. All of the 1.0 staking contracts were audited by **SlowMist**, including Polar 1.0. All of the 2.0 staking contracts including Hadley-Astro were audited by **CertiK**. Unfortunately, the Polar 2.0 staking contract was not."

**Response:** Umbrella Network would **buy back 2.2 million UMB tokens** from the open market to counteract the excess tokens dumped by the hackers, starting immediately and completing within 24 hours.

---

## 2. Knownsec Blockchain Lab — "UmbNetwork Attack Event Analysis" (rewrite)

On **March 21, 2022 (Beijing time)**, Knownsec Blockchain Lab monitored a hack of the UmbNetwork rewards pool on BSC and Ethereum with a loss of about **$700,000**. Knownsec was the first to track and analyse this incident.

**BSC transaction hash:** `0x784b68dc7d06ee181f3127d5eb5331850b5e690cc63dd099cd7b8dc863204bf6`.

In this incident, the key to the vulnerability is an **overflow/underflow vulnerability in the `_balance` function in the `StakingRewards` contract** of the UmbNetwork rewards pool. The contract **does not check the value of `balance`**, and the attacker launches an underflow attack via **`amount`**, emptying the pool of tokens. As the contract code shows, the contract **does not use the SafeMath library correctly and does not check for overflow**, leading to this attack. The attacker launched the attack from the BSC chain to obtain **156 Pancake-LP tokens**, and from Ethereum to obtain **8,792 UNI-V2 tokens**; the attackers then converted the tokens into ETH, UMB and BNB, for a profit of approximately **$700,000**. Knownsec recommends projects pay greater attention to whether contracts use security libraries correctly, and stresses contract audits, risk controls and contingency plans.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Umbrella_exp` reproduces the underflow at block **14,421,983**:

- The PoC calls `withdraw` on `StakingRewards` `0xB3FB1D01B07A706736Ca175f827e4F56021b85dE` with an `amount` greater than the caller's balance; the unchecked `_totalSupply - amount` / `_balances[user] - amount` underflows to a huge value, and the contract transfers the staked LP tokens out.
- Live: **9,011 LP tokens** (UNI-V2) from Polar ETH 2.0 and **8,727 LP tokens** (Pancake-LP) from Polar BSC 2.0 drained; ≈2.2M UMB sold; total ~**$700K**; attacker `0x1751e3e1aaf1a3e7b973c889b7531f43fc59f7d0`, contract `0x89767960…`; ETH tx `0x33479bcf…b4fa`, BSC tx `0x784b68dc…4bf6`; Uno Re paid $500K of the claim.
