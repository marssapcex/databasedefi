# 2022-06 — Discover / ETHpledge: `getprice()` reads the pair's live USDT balance, so a flash loan that drains the pair makes `_swapprice` tiny and pays out 62,536 Discover for a 2,000 USD pledge

**Incident summary:** **Discover** is a BSC project whose **`ETHpledge`** staking/pledge contract — `0xe732a7bD6706CBD6834B300D7c56a8D2096723A7` (Solidity v0.8.14, optimizer 1 run) — accepts a **BUSD/USDT pledge** and pays out **Discover** (`0x5908E4650bA07a9cf9ef9FD55854D4e1b700A267`) using **`getprice()`**, a spot-price function that reads the reserves of the LP pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` to set `_swapprice`. On **6 June 2022** (registry fork block **18,446,845**) an attacker took **two nested PancakeSwap flash loans** — **2,100 USD** from one pair and **19,810 USD** from the **Discover/USDT pair** (`0x...`) — which **shrinks the pair's USDT balance** before `getprice()` runs:
1. The attacker called **`ETHpledge.pledgein`** with just **2,000 USD** — but because the flash loan had drained USDT from the pair, `usdt.balanceOf` was smaller, so `_price` fell, `_swapprice` fell, and the computed `curTamount` of Discover to pay out **grew**.
2. **ETHpledge returned 62,536 Discover** (~10.4% of the contract's Discover balance in one call) — for a nominal 2,000 USD pledge.
3. Repaid the 19,810 USD flash loan to the BSC-USD/Discover pair, **swapped 62,536 Discover for 16,336 USD** of stablecoin, repaid the 2,100 USD loan, converted the remainder to **BNB**, and left with **49 BNB (~$27,600)** sent to **Tornado Cash**.

SlowMist-tracked live loss: roughly **$20–55K** in BUSD-equivalent value; repeated loops drain the contract's Discover treasury. The registry's "Bug class" summarises it as **"reward accounting keyed off a spot-manipulable AMM price + self-referral / attacker-controlled bonus tier, compounding to an over-payment far exceeding the stake"** — the trace shows the price feeding the payout is computed from the live USDT balance of the pair (`_getStandardAmount`-style math inflating the Discover `curTamount` when `_swapprice` collapses). The attacker's reward beneficiary (`fatheraddr`/inviter) was `0xAb21300fA507Ab30D50c3A5D1Cad617cE19E83930`. The Chinese analysis (零时科技) calls it a classic **"flash loan controls the price input"** event: **never use an externally controllable balance to derive a price**.

| Field | Value |
|---|---|
| Date | 6 June 2022 (fork block **18,446,845**) |
| Chain / block | BSC |
| Vulnerable contract | `ETHpledge` `0xe732a7bD6706CBD6834B300D7c56a8D2096723A7` (Solidity v0.8.14, optimizer 1 run) — `pledgein` / `getprice` reading pair balance into `_swapprice` |
| Reward token drained | `Discover` `0x5908E4650bA07a9cf9ef9FD55854D4e1b700A267` |
| Stake token | BUSD (BSC-USD/USDT) `0x55d398326f99059fF775485246999027B3197955`; flash-swap pair `0x92f961B6bb19D35eedc1e174693aAbA85Ad2425d`; price-source LP `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` |
| Attacker | PoC test contract `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; live txs from `0x446247bb10B77D1BCa4D4A396E014526D1ABA277` and `0xAb21300fA507Ab30D50c3A5D1Cad617cE19E83930` (beneficiary) |
| Attack tx | live BSC txs on 2022-06-06 (flash loans 2,100 USD + 19,810 USD, per 零时科技) |
| Loss | **62,536 Discover** paid in the single PoC call (~10.4% of contract balance); live ~**$20–55K**; attacker's realized profit **49 BNB (~$27,600)** |
| Bug class | Reward accounting keyed off a spot-manipulable AMM price + self-referral / attacker-controlled bonus tier, compounding to an over-payment far exceeding the stake |

## Sources (analysis articles)

1. **零时科技 (LingShiKeJi / Security KER)** — *Discover 闪电贷攻击事件分析*, 9 June 2022 — <https://www.anquanke.com/post/id/274003>

> The section below is a full English rewrite of the article (facts, figures and addresses preserved; wording are our own).

---

## 1. 零时科技 — "Discover Flash Loan Attack Analysis" (rewrite)

The 零时科技 blockchain security intelligence platform monitored that, at **Beijing time on 6 June 2022**, the **Discover** smart contract on Binance Chain was attacked by a flash loan. Address: `0xe732a7bD6706CBD6834B300D7c56a8D2096723A7`.

1. Via PancakeSwap flash loans, borrow **2,100 USD** and **19,810 USD** respectively;
2. Transfer **2,000 USD** to the **ETHpledge** contract `0xe732a…`; the ETHpledge contract returns **62,536 Discover**;
3. Repay the **19,810 USD** flash loan to the **BSC-USD–Discover** pair;
4. Swap **62,536 Discover** for USD, obtaining **16,336 USD**;
5. Repay the **2,100** flash-loan loan, swap the remaining USD for BNB, and leave with the profit (**49 BNB ≈ $27,600**, per the follow-up tracker).

Before calling `ETHpledge.pledgein`, the attacker used the flash loan to borrow a large amount of USDT, **making `usdt.balanceOf` (the pair's USDT balance) smaller**; then called `ETHpledge.pledgein` transferring a small amount of USDT, and subsequently called **`ETHpledge.getprice`** to fetch the price. Because **`usdt.balanceOf` decreased, `_price` became smaller, `_swapprice` became smaller, and the `curTamount` variable — the amount to transfer — increased**, so the number of Discover tokens redeemed went up. After redeeming a large amount of Discover, the attacker quickly repaid the larger USDT flash loan, and then used the Discover tokens to swap out more USDT in the normal way. The hacker has moved the profit (**49 BNB**) to the **Tornado Cash** mixer.

This incident primarily used flash-loan funds to **control the price**, causing the redemption amount to fluctuate. For such security incidents, 零时科技 recommends **not using externally controllable fund quantities to obtain prices**, to avoid flash-loan attacks affecting the project's and users' assets, and conducting a comprehensive security audit before the contract goes live.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-Discover_exp` fork-pins BSC at block **18,446,845**:

- The PoC calls `ETHpledge` `0xe732a7bD6706CBD6834B300D7c56a8D2096723A7` with a nominal **2,000 BUSD** pledge while the `_lpaddr` pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` has been skewed, and the contract pays **62,536.76 Discover** in one call (~10.4% of its Discover balance). Repeated over the live incident this drains the contract's Discover treasury.
- Live: nested flash loans **2,100 USD + 19,810 USD**, 62,536 Discover → 16,336 USD, repay, **49 BNB (~$27,600)** to Tornado Cash; SlowMist-tracked live loss roughly **$20–55K**.
- Registry notes: ETHpledge Solidity v0.8.14, optimizer 1 run; contract deployed 2022-04-21; price-source LP reads `getprice()` → `_swapprice`.
