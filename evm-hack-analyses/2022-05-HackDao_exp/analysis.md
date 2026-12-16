# 2022-05 — HackDao: the fee-on-transfer token charges an extra fee when the recipient is its own USDT pair, so `skim()` from the WBNB pair burns its balance and dumps the WBNB reserve

**Incident summary:** **HackDao** (token **Hackerdao**, `0x94e06c77b02Ade8341489Ab9A23451F68c13eC1C`, Solidity v0.8.7, optimizer disabled) is a **fee-on-transfer/reflection token** listed in a vanilla PancakeSwap **HackDao/WBNB pair** (`0xcd4CDAa8e96ad88D82EABDdAe6b9857c010f4Ef2`, with a **HackDao/USDT pair** `0xbdB426A2FC2584c2D43dba5A7aB11763DFAe0225` as relay). Its token contract has special logic: when the **recipient** of a transfer is the **HackDao–USDT pair** (whitelisted in the constructor), it charges an **extra fee on the transfer**. On **24–26 May 2022** (registry block **18,073,756**) an attacker exploited this with a **DODO DVM flash loan**:
1. **Flash-borrowed 1,900 WBNB** from a DODO `DPPAdvanced` pool (`0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4`) (CertiK's incident write-up describes 2,500 WBNB in an analogous run and a second run with **24 BNB** profit after a first of **175 BNB**);
2. **swapped ~1,995 WBNB for ~10,315 Hackerdao** — the HackDao–WBNB pool now holds ~1,020 Hackerdao;
3. **transferred 9,007 Hackerdao to the HackDao–WBNB pool**, then called **`skim()`** to send the surplus into the **HackDao–USDT pair** as the recipient; because **Hackerdao charges an extra fee when the recipient is the USDT pair**, the **WBNB pool had to pay more than it received** — leaving it with only **~61 Hackerdao** instead of ~1,020;
4. `sync()` + the now-raised Hackerdao price let the attacker **swap 7,029 Hackerdao for 2,170 WBNB** (more than paid in step 2), swap the rest for USDT → WBNB, **repay the flash loan**, and keep the surplus: **163.673482526496579211 WBNB** in the registry PoC (≈$65K — the "~200 BNB / ~$65,000" CertiK figure for the live incident; CertiK's step breakdown: **175 BNB** first exploit + **24 BNB** second); funds to **Tornado Cash**.

The registry's "Bug class" summarises: **"Fee-on-transfer / reflection token listed in a vanilla Uniswap-V2 pair — the token's transfer logic mutates balances the pair cannot reconcile, so `skim()`/`sync()` desync reserves from balances and the `K` invariant is enforced against the wrong reference."** CertiK notes the same attacker had, the previous day (23 May 2022), exploited **Legend Coin (LDC)** via a similar "LP not excluded from transfer fee" bug (~$153). The registry PoC (`2022-05-HackDao_exp`, BSC fork block 18,073,756) forks the state and reproduces the 1,900 WBNB DODO flash loan and 163.67 WBNB surplus extraction. Live tx referenced by BlockSec: `0x04673c95054247588bb8380dbc7d361f08f8f0baa319366f48ad46e51d08422d` (Chinese PoC article) and a related `0x...` per BlockSec.

| Field | Value |
|---|---|
| Date | 24–26 May 2022 (fork block **18,073,756**) |
| Chain / block | BSC |
| Vulnerable contract | `Hackerdao` (HackDao) token — `0x94e06c77b02Ade8341489Ab9A23451F68c13eC1C` (Solidity v0.8.7, optimizer disabled) — extra fee when recipient is the HackDao–USDT pair |
| Victim pools | HackDao/WBNB pair `0xcd4CDAa8e96ad88D82EABDdAe6b9857c010f4Ef2`; HackDao/USDT pair `0xbdB426A2FC2584c2D43dba5A7aB11763DFAe0225` (relay) |
| Flash source | DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` — 1,900 WBNB |
| Attacker (PoC) | `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (fork reproduction; live was an EOA + contract pair) |
| Attack tx | live tx referenced by BlockSec (`0x04673c95…422d` cited in the community PoC write-up) |
| Loss | **163.67 WBNB** drained in the PoC (live: ~200 BNB ≈ **$65K** per CertiK — 175 BNB + 24 BNB in two exploits) |
| Bug class | Fee-on-transfer / reflection token listed in a vanilla Uniswap-V2 pair — the token's transfer logic mutates balances the pair cannot reconcile, so `skim()`/`sync()` desync reserves from balances and the `K` invariant is enforced against the wrong reference |

## Sources (analysis articles)

1. **CertiK** — *Hackerdao Incident Analysis*, 16 November 2022 — <https://www.certik.com/blog/hackerdao-incident-analysis>
2. **jusonalien** — *HackerDao 攻击分析+复现* (analysis + reproduction), 2022 — <https://jusonalien.github.io/post/analysis-hackerdao-attack/>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK — "Hackerdao Incident Analysis" (rewrite)

The attacker made use of the **extra-fee charge mechanism** of the Hackerdao token contract and the **`skim` mechanism** of the pairing pools to manipulate multiple Hackerdao-related pools and drain funds from them. As a result, the Hackerdao attacker gained approximately **~200 BNB, worth roughly $65,000 USD** at the time of the attack.

1. **Flashloan 2,500 WBNB** provided by DODO.
2. Swap **1,995 WBNB for 10,315 Hackerdao**. The Hackerdao–WBNB pool has 1,020 Hackerdao after the swap.
3. Transfer **9,007 Hackerdao** to the Hackerdao–WBNB pool.
4. Call the **`skim()`** method of the Hackerdao–WBNB pool to transfer the previously sent Hackerdao tokens to another pool (**Hackerdao–USDT**). Because Hackerdao charges an **extra fee if the recipient is the Hackerdao–USDT pool**, the Hackerdao–WBNB pool **has to pay more than it received**, which led to the result that the Hackerdao–WBNB pool has only **61 Hackerdao** after `skim`, while the number was 1,020 before `skim`.
5. Swap **7,029 Hackerdao for 2,170 WBNB**. Because the price of Hackerdao was raised, the attacker received more WBNB than he/she paid in step 2.
6. Swap the rest of the Hackerdao tokens for USDT and then for WBNB.
7. **Repay the flashloan and receive profits** (175 BNB in the first exploit and 24 BNB in the second one).

In the Hackerdao token contract there is a special logic when the recipient is the Hackerdao–USDT pool: the contract will **charge an extra fee in the transfer process**. Attackers can make use of the functionality and the `skim` mechanism of the `UniswapV2Pair` contract to drain funds from other pools. The funds were deposited to **Tornado Cash**.

---

## 2. jusonalien — "HackerDao 攻击分析+复现" (rewrite)

On **May 26, 2022**, the attacker exploited the transfer-fee loophole in the token contract itself combined with the DEX `skim` function to create a **price difference in the DEX LP**, generating an arbitrage space and taking the WBNB out of the LP, ultimately a profit of **170+ BNB**; tx `0x04673c95054247588bb8380dbc7d361f08f8f0baa319366f48ad46e51d08422d`.

1. The attacker borrowed **250 WBNB** from a DODO flash loan (the Chinese write-up's smaller illustrative number);
2. Used the borrowed WBNB to **swap out 90% of the HackerDao** from the HackerDao–WBNB LP;
3. **Sent the obtained HackerDao to the HackerDao–WBNB LP**;
4. Initiated **`skim`** on the HackerDao–WBNB LP, skimming the just-sent HackerDao into the **HackerDao–USDT** pool. HackerDao's token does a **whitelist check on the recipient** in the transfer process: if the whitelist contains the USDT–HackerDao LP address, it charges a **transfer fee**; and this LP whitelist is generated in the **constructor**, which is the direct cause of the vulnerability;
5. During `skim`, triggering that fee logic reduces the HackerDao inside the LP; then a **`sync`** raises the HackDao–WBNB price;
6. Skim the HackerDao inside the HackerDao–USDT pool to the attacker address;
7. Cashed out all the HackerDao on the attack address into WBNB, capturing the spread.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-05-HackDao_exp` forks BSC at block **18,073,756**:

- **Flow:** DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` flash-borrows **1,900 WBNB**; swaps WBNB → Hackerdao; transfers a large Hackerdao amount into the HackDao/WBNB pair `0xcd4CDAa8e96ad88D82EABDdAe6b9857c010f4Ef2`; **`skim()` to the HackDao/USDT pair `0xbdB426A2FC2584c2D43dba5A7aB11763DFAe0225`** triggers the recipient-specific extra fee, depleting the WBNB pair's Hackerdao balance; **`sync()`** re-prices; the attacker swaps back the acquired Hackerdao for WBNB, repays DODO and keeps **163.673482526496579211 WBNB**.
- Live: **~200 BNB (~$65,000)** total (175 BNB + 24 BNB); the same attacker hit **Legend Coin** the day before via the same LP-fee class; funds to Tornado Cash.
- Registry notes: HackDao `Token` Solidity v0.8.7, optimizer disabled, 200 runs; PancakePair v0.5.16; DPPAdvanced v0.6.9.
