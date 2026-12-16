# 2022-04 — Zeed Finance: a reward-fee handler credits the full fee to every LP pair instead of splitting it three ways, so a `skim` loop drains ~$112K of USDT

**Incident summary:** **ZEED** is a decentralized finance ecosystem on BSC whose **YEED** token (`0xe7748FCe1D1e2f2Fd2dDdB5074bD074745dDa8Ea`) takes a **reward fee on transfers**, nominally split into three parts: **zeedreward**, **horward** and **usdtreward** — for the YEED/USDT, YEED/HO and YEED/ZEED pairs respectively. The bug (found by Beosin, BlockSec and ZEED itself; **21–22 April 2022**): the YEED contract **directly adds/subtracts the trading pair's `balanceOf` using the whole `rewardFee`**, instead of dividing it correctly among the three pairs. As BlockSec put it: "when a user swapped in the pair, the token will reward the pair, by dividing the reward into three different pairs. However, the project has a vulnerability that distributes the rewards without dividing into three pairs. Since these pairs get tokens, then the attacker can get the tokens by invoking the **`skim`** function of the pair." The attacker (`0xEc14207D56E10F72446576779d9b843e476e0fB0`, attack contract `0x05e55d051AC0a5fb744E71704a8fA4Ee3B103374`) flash-borrowed USDT, **bought and sold YEED in the same block**, collecting the tripled reward donations, and then **swept the surplus out of the pairs with repeated `skim` calls** — the registry PoC (`2022-04-Zeed_exp`, BSC fork block **17,132,514**) drains **112,446.89 USDT** from Zeed's YEED/USDT, YEED/HO and YEED/ZEED PancakeSwap pairs. Live reporting puts the loss at **~$1.04M** (Beosin: $1,043,070; ZEED's post: "more than $1 million"), with the hacker **self-destructing the attack contract 15 seconds after the attack — before moving the profit out — locking the funds forever**. Tx `0x0507476234193a9a5c7ae2c47e4c4b833a7c3923cefc6fd7667b72f3ca3fa83a`. Beosin's recommendations: never directly add/subtract the pair balances in dividend tokens; audit before launch.

| Field | Value |
|---|---|
| Date | 21 April 2022 (fork block **17,132,514**) |
| Chain / block | BSC |
| Vulnerable contract | `YEED` token — `0xe7748FCe1D1e2f2Fd2dDdB5074bD074745dDa8Ea` (Solidity v0.6.12, optimizer disabled) — reward-fee handler |
| Victim pools | YEED/USDT pair `0xA7741d6b60A64b2AaE8b52186adeA77b1ca05054`, YEED/HO `0xbC70FA7aea50B5AD54Df1edD7Ed31601C350A91a`, YEED/ZEED `0x8893610232C87f4a38DC9B5Ab67cbc331dC615d6`; flash source USDT/YEED pair `0x33d5e574…` |
| Attacker | `0xEc14207D56E10F72446576779d9b843e476e0fB0`; attack contract `0x05e55d051AC0a5fb744E71704a8fA4Ee3B103374` (self-destructed 15 s after, funds locked) |
| Attack tx | `0x0507476234193a9a5c7ae2c47e4c4b833a7c3923cefc6fd7667b72f3ca3fa83a` |
| Loss | **~$1.04M** live (Beosin $1,043,070; "> $1 million" per ZEED); registry PoC: **112,446.89 USDT** drained |
| Bug class | Deflationary / reward token whose transfer-fee handler credits the *full* reward fee to every registered AMM pair, desynchronizing each pair's `balanceOf` above its cached `reserve` — a classic `skim`-harvestable donation amplified 10× by a round-robin skim loop |

## Sources (analysis articles)

1. **Beosin** — *Beosin's Analysis of the ZEED Exploit*, 21 April 2022 — <https://beosin.com/resources/beosins-analysis-of-the-zeed-exploit->
2. **BlockSec** — *What if rewards can be tripled?* thread, 21 April 2022 — <https://x.com/BlockSecTeam/status/1517052623354232832>
3. **ZEED** — *The Solution for the YEED LP Pool Attack*, 23 April 2022 — <https://medium.com/@zeedcommunity/the-solution-for-the-yeed-lp-pool-attack-a120c53948cd>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Beosin — "Beosin's Analysis of the ZEED Exploit" (rewrite)

On **April 21th, 2022**, according to Beosin EagleEye, ZEED's contract on BNB Chain was exploited for about **$100M** (Beosin's alert headline; the analysis then estimates ~$1.04M) — security findings below. ZEED is a decentralized financial ecosystem deployed on BNB Chain. **Hacker address:** `0xec14207d56e10f72446576779d9b843e476e0fb0`; **hacker contract:** `0x05e55d051ac0a5fb744e71704a8fa4ee3b103374`; **victim contract:** `0xe7748FCe1D1e2f2Fd2dDdB5074bD074745dDa8Ea`.

1. The hacker transfers to the three trading pairs ZEED, HOR, USDT through YEED respectively;
2. Repeats this operation several times;
3. Since ZEED tokens are calculated by **adding or subtracting directly from the balance of the trading pair**, this vulnerability can be utilized to increase the balance and get excess rewards from the pair.

This attack mainly exploits the fact that the ZEED contract **directly calculates the balance using `rewardFee` passed in, but does not use a separate calculation of `zedreward`, `horward`, `usdtreward`**, so the hacker can exploit the calculation vulnerability to profit. As of writing, the stolen funds are estimated to be **$1,043,070**. The contract has been **self-destructed before the hacker transfers out the funds**. Beosin recommends: (1) do not directly add or subtract trading pair balances in tokens with dividends; (2) choose a professional security audit company before the project goes live.

---

## 2. BlockSec — alert thread (rewrite)

1/ What if rewards can be tripled? Our system detected an attack transaction (`0x05074…`) that exploited the **reward distribution vulnerability in ZEED** on BSC. 2/ Basically, when a user swapped in the pair, the token will **reward the pair**, by dividing the reward into **three different pairs**. However, the project has a vulnerability that **distributes the rewards without dividing into three pairs**. 3/ Since these pairs get tokens, the attacker can get the tokens by invoking the **`skim` function** of the pair. 4/ Interestingly, the attacker does **not transfer the obtained tokens out before self-destructing the attack contract**. Probably, he/she was too excited :)

---

## 3. ZEED — "The Solution for the YEED LP Pool Attack" (rewrite)

April 22, the DeFi lending agreement YEED of the ZEED ecosystem just launched on BSC was attacked, and the attacker made a profit of **more than $1 million**. It is reported that this attack is a flash-loan attack launched using YEED's basic smart contract vulnerability.

Dramatically, **15 seconds after the successful attack, the hacker directly called the self-destruct function of the contract before taking away the profit**, resulting in the funds being **locked in the attack contract forever**. Afterwards, a technical analysis report completely restored the whole process of the attack. The attacker created a contract for the hacking through wallet address `0xEc14207D56E10F72446576779d9b843e476e0fB0`; hacking contract `0x05e55d051AC0a5fb744E71704a8fA4Ee3B103374`; transaction hash `0x0507476234193a9a5c7ae2c47e4c4b833a7c3923cefc6fd7667b72f3ca3fa83a`. Through the trading loopholes on the swap, the attacker borrowed USDT to buy YEED in the same block while selling them. Initially, the 5% fee in a sell order was divided into three parts for rewarding liquidity providers. However, based on the token contract loopholes, **that part of tokens hadn't been divided by the system so the LP reward was two times greater than the previous one**, leading to extra token distribution.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Zeed_exp` reproduces the skim loop at **BSC block 17,132,514**:

- The PoC swaps YEED through the three pairs and harvests the inflated `balanceOf` via repeated **`skim`** — draining **112,446.885,258,969,301,193,152 wei USDT (112,446.89 USDT)** from the YEED/USDT `0xA7741d6b…5054`, YEED/HO `0xbC70FA7a…A91a` and YEED/ZEED `0x88936102…15d6` pairs; flash source USDT/YEED `0x33d5e574…`.
- Compilers: YEED Solidity v0.6.12 (optimizer disabled); PancakePair v0.5.16 (optimizer disabled).
- Live: attacker `0xEc14207D56E10F72446576779d9b843e476e0fB0`, contract `0x05e55d05…3374` self-destructed 15 s after the attack with the profit still inside ("probably he/she was too excited"); Beosin ~$1.04M; ZEED "> $1 million"; tx `0x05074762…3fa83a`.
