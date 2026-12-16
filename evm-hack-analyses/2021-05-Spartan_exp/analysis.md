# 2021-05 — Spartan Protocol: `calcLiquidityShare()` reads a spot balance, so a donation inflates LP shares

**Incident summary:** Spartan Protocol v1 is a liquidity-sensitive AMM on BSC. Its `Pool` computes the share of liquidity a user may withdraw with `calcLiquidityShare()`, which derives the user's share factor from the **current token balances of the pool** (`balanceOf(pool)`) rather than from the cached accounting (`baseAmountPooled` / `tokenAmountPooled`). On **1–2 May 2021** an attacker used a **100,000 WBNB** flash loan from PancakeSwap to: swap WBNB→SPARTA through the SPARTA/WBNB pool five times (each time 1,913.17 WBNB, receiving progressively less SPARTA: 621,865, 555,430, 499,085, 450,888, 409,342), then add SPARTA + 11,853 WBNB to the pool, minting **933,350.9599 SPT1-WBNB** LP tokens; swap WBNB→SPARTA ten more times (~1,674 WBNB each) for a further ~2.64M SPARTA; **donate** 21,632.15 WBNB and the 2,639,121.98 SPARTA straight into the pool — inflating the pool's "asset balance" without minting LP; and then **burn the 933,350.96 LP**: because the balance used in `calcLiquidityShare()` is now inflated, the burn pays out **2,538,199.15 SPARTA + 20,694.06 WBNB** against only 11,853.33 WBNB deposited (≈ +9k WBNB profit); adding and immediately burning the donated funds returns another **2,643,882.07 SPARTA + 21,555.70 WBNB**. The cycle was repeated. Spartan reported **$40M+** drained (most later estimates, including PeckShield's, put it at **~$30M**); the flash loan was repaid with 100,260 WBNB (260 WBNB fee). The registry reproduces one cycle for **+1,026.71 WBNB**.

| Field | Value |
|---|---|
| Date | 2 May 2021 (PeckShield: started 16:38:39 UTC on 1 May 2021; Spartan's statement 2 May) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,048,832** |
| Vulnerable contract | `Pool` (SpartanPoolV1) — `0x3de669c4F1f167a8aFBc9993E4753b84b576426f` (Solidity v0.6.8, optimizer 1 run) |
| Pool | SPARTA/WBNB Spartan pool — `0x3de669c4F1f167a8aFBc9993E4753b84b576426f` |
| Tokens | BASE = SPARTA `0xE4Ae305ebE1AbE663f261Bc00534067C80ad677C`; TOKEN = WBNB `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c` |
| Flash-loan source | PancakeSwap CAKE/WBNB pair `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0` — 100,000 WBNB |
| Attacker EOA | `0x3b6e77722e2bbe97c1cfa337b42c0939aeb83671` |
| Attacker contract | `0x288315639c1145f523af6d7a5e4ccf8238cd6a51` |
| Attack tx | `0xb64ae25b0d836c25d115a9368319902c972a0215bd108ae17b1b9617dfb93af8` |
| Loss | ~$30.5M (PeckShield: more than $30M; Spartan: $40M+; ≈ 29,604 WBNB drained over repeated cycles); registry single-cycle profit **+1,026.71 WBNB** |
| Bug class | AMM LP-share inflation — liquidity math reads spot `balanceOf` instead of synced reserves |

## Sources (analysis articles)

1. **PeckShield** — *The Spartan Incident: Root Cause Analysis*, 2 May 2021 — <https://peckshield.medium.com/the-spartan-incident-root-cause-analysis-b14135d3415f>
2. **SpartanProtocol** — *Today, Spartan Protocol was subject to an exploit targeting the liquidity pools*, 2 May 2021 — <https://spartanprotocol.medium.com/today-spartan-protocol-was-subject-to-an-exploit-targeting-the-liquidity-pools-8589b2069cef> (archived copy used for reading: <https://web.archive.org/web/20220822101117/https://spartanprotocol.medium.com/today-spartan-protocol-was-subject-to-an-exploit-targeting-the-liquidity-pools-8589b2069cef>)

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "The Spartan Incident: Root Cause Analysis" (rewrite)

### Summary

Started at **16:38:39 UTC on 1 May 2021**, the Spartan protocol contract was exploited for **more than $30M**. The incident was due to a flawed **liquidity share calculation**, exploited to drain assets from the pool. The attack inflates the asset balance of the pool before burning the same amount of pool tokens to claim an unnecessarily large amount of underlying assets.

### The improper liquidity share calculation vulnerability

PeckShield analyses the attack as demonstrated in the transaction `0xb64a…3af8`, which goes through a series of operations to prepare the vulnerable pool and then manipulates it to drain funds:

1. It borrows a flash loan from PancakeSwap of **100K WBNB**, to be returned at the last step with **260 WBNB** fee.
2. It swaps WBNB for SPARTA **five times** through the exploited Spartan pool, each time swapping in **1,913.172376149853767216 WBNB**, receiving **621,865.037751148871481851**, **555,430.671213257613862228**, **499,085.759047974016386321**, **450,888.746328171070956525** and **409,342.991760515634291439 SPARTA**. The resulting total **2,536,613.206101067206978364 SPARTA**, plus **11,853.332738790033677468 WBNB**, is added into the pool, minting **933,350.959891510782264802 pool tokens (SPT1-WBNB)**.
3. Similarly, it swaps WBNB for SPARTA **ten times** through the same pool, each time swapping in **1,674.025829131122046314 WBNB**, receiving 336,553.226646584413691711; 316,580.407937459884368081; 298,333.47575083824346321; 281,619.23694472865873995; 266,270.782888292437349121; 252,143.313661963544185874; 239,110.715943602161587616; 227,062.743086833745362627; 215,902.679301559370989883; and 205,545.395265586231012643 SPARTA — in total **2,639,121.977427448690750716 SPARTA**.
4. It inflates the asset balance in the pool by transferring into the pool **21,632.147355962694186481 WBNB** and all the SPARTA from step 3, i.e. **2,639,121.977427448690750716 SPARTA**.
5. It burns the **933,350.959891510782264802 pool tokens** from step 2 to withdraw liquidity. Since the pool's asset balance is inflated, the burn yields **2,538,199.153113548855179986 SPARTA** and **20,694.059368262615067224 WBNB**. Note step 2 deposited only **11,853.332738790033677468 WBNB** — a profit of about **9K WBNB**.
6. It adds liquidity into the pool with the assets added in step 4, receiving **1,414,010.159908048805295494 pool tokens**, immediately burned to obtain **2,643,882.074112804607308497 SPARTA** and **21,555.69728926154636986 WBNB**.
7. It repeats the above steps to continue draining funds from the pool.
8. It returns the flash loan with **100,260 WBNB**.

The vulnerability stems from the fact that the liquidity-share calculation **`calcLiquidityShare()` queries the current balance**, which can be inflated for manipulation. A correct calculation needs to make use of the cached balance in **`baseAmountPooled` / `tokenAmountPooled`**.

### The funds

The attack led to more than $30M lost from the pool. Most of the attacker's funds are held in wallet `0x3b6e…` (`0x3b6e77722e2bbe97c1cfa337b42c0939aeb83671`), which PeckShield was monitoring.

---

## 2. SpartanProtocol — project statement (rewrite)

Today, Spartan Protocol was subject to an exploit targeting the liquidity pools. Approximately **$40M+ USD** was drained in this exploit, based on token prices at the time.

The Spartan contracts were fully audited by **CertiK** prior to launch, along with the usual ongoing code reviews — "an unfortunate reminder that there are no 100% safeguards". More action will take place to ensure greater confidence as the protocol moves towards V2.

The attacker used **~$60M of BNB** to create a large imbalance in the Spartan pools through extremely large batches of transactions, creating unhealthy ratios of collateral tokens and SPARTA in each targeted pool. Similar attacks have been made on other DeFi protocols before. Once the imbalance was present, the attacker manipulated the addition of tokens to the pools to exploit a call that determines the **liquidity share of a wallet address**. With the inflated percentage, the attacker removed their share from each liquidity pool and began to dispose of the assets via CEX, DEX and by bridging tokens to other chains besides BSC. Early liquidity providers and Bond+Mint participants were the most heavily impacted. The team continues to investigate and is in communication with Binance about the source of the ~$60M BNB and whether there are links to a KYC account.

**Going forward:** the protocol says it remains determined to deliver its original whitepaper — a synthetic asset protocol with leverage on BSC. The BNB in the community bounty wallet will likely be used for a **CodeArena bounty** instead of community grants, so white-hats can review the code from different angles. Recommendations for v1 LPs and bonders: claim remaining bonded LP tokens (a claim now returns the entire remaining amount); unlock LP tokens from the DAO (lock+earn); remove liquidity from the pools and await next steps toward SpartanProtocolV2.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-Spartan_exp` replays one cycle on a BSC fork at block **7,048,832**:

- Flash loan of **100,000 WBNB** from the PancakeSwap CAKE/WBNB pair `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0`.
- Through the SPARTA/WBNB pool `0x3de669c4F1f167a8aFBc9993E4753b84b576426f`, the PoC performs the swap → add-liquidity → donate → burn sequence: the donation of SPARTA/WBNB directly to the pool raises `balanceOf(pool)` while `calcLiquidityShare()` uses that same spot balance, so burning the earlier LP tokens pays out far more than was put in.
- Net result logged by the test: **+1,026.71 WBNB** after the round-trip and pool fee; the live campaign repeated the cycle ~8 times (≈29,604 WBNB drained).
- Conditions from the registry: `Pool` is Solidity v0.6.8, optimizer 1 run; the attacker contract is `0x288315639c1145f523af6d7a5e4ccf8238cd6a51`.
