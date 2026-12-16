# 2021-02 — Yearn v1 yDAI vault: "forced investment" into an imbalanced Curve 3pool

**Incident summary:** Yearn's v1 **yDAI** vault did not hold DAI itself; it pushed deposits through a Controller into **StrategyDAI3pool**, which deposited the DAI single-sided into Curve's 3pool (DAI/USDC/USDT) and staked the resulting 3Crv in the inner y3Crv vault. Two properties made the vault manipulable. First, `earn()` on a v1 vault was **public**: anyone could force the vault to invest its idle DAI into the strategy at any moment. Second, the vault's `balance()` — and therefore its share price — was derived from the strategy's reported position, which is denominated by the Curve 3pool. The attacker flash-borrowed large amounts, **debalanced** the 3pool (deposited 134M USDC + 36M DAI, withdrew 165M USDT), then repeatedly **deposited DAI into the vault and called `earn()`**, forcing the strategy to make a large single-sided DAI deposit into a pool that was short of USDT. Each forced deposit landed on the cheap side of Curve's imbalance fee and rebalanced the pool at the expense of the existing LPs/vault depositors; putting the USDT back and withdrawing from the vault returned the attacker's DAI principal, while the surplus stayed in the attacker's Curve LP position. The pattern was repeated across **11 transactions over 38 minutes**. Yearn's security team and multisig signers spotted the anomalous pattern at 21:45 UTC and neutralised the vault with `setMin(0)` 11 minutes later, saving **24M DAI of the vault's 35M DAI AUM**; **11M DAI was lost**, the exploiter's profit is estimated at **~2.7M DAI** (PeckShield: attacker ~$2.8M, Curve pool ~$3M). Three factors combined: the vault's slippage protection was loose (1%), the usual **0.5% withdrawal fee had been set to 0%** to encourage migration to v2, and the v1 `earn()` was permissionless.

| Field | Value |
|---|---|
| Date | 4 February 2021, first exploit tx at 21:49:07 UTC (pattern noticed at 21:45 UTC) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,792,183** |
| Vulnerable contract | yDAI v1 vault — `0xACd43E627e64355f1861cEC6d3a6688B31a6F952` |
| Strategy | `StrategyDAI3pool` — `0x9c211BFa6DC329C5E757A223Fb72F5481D676DC1` (inner y3Crv vault `0x9cA85572E6A3EbF24dEDd195623F188735A5179f`) |
| Manipulated pool | Curve 3pool (DAI/USDC/USDT) — `0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7` |
| Attacker EOA | `0x14EC0cD2aCee4Ce37260b925F74648127a889a28` |
| Attacker contract | `0x62494b3ed9663334E57f23532155eA0575C487C5` |
| Attack tx | `0x59faab5a1911618064f1ffa1e4649d85c99cfd9f0d64dcebbc1af7d7630da98b` (one of 11 txs; a step-by-step example tx is `0xf6022012b73770e7e2177129e648980a82aab555f9ac88b8a9cda3ec44b30779`) |
| Mitigation tx | `0x9875bec8588fe18facdb44bfa17a1fc396cd2f095f1426b8813e8cbc84302f72` (`setMin(0)` on the DAI vault) |
| Loss | ~$11M from the yDAI vault; 24M DAI saved of 35M DAI AUM; exploiter profit ~2.7M DAI (PeckShield: attacker ~$2.8M, Curve pool ~$3M) |
| Bug class | Forced investment into a strategy whose pricing/venue is manipulable; loose slippage + zero withdrawal fee |

## Sources (analysis articles)

1. **Yearn** — *Vulnerability disclosure 2021-02-04* (yearn-security) — <https://github.com/yearn/yearn-security/blob/master/disclosures/2021-02-04.md>
2. **PeckShield** — *The yDAI Incident Analysis: Forced Investment*, 5 February 2021 — <https://peckshield.medium.com/the-ydai-incident-analysis-forced-investment-2b8ac6058eb5>
3. **Halborn (Rob Behnke)** — *Explained: Inside the Yearn v1 yDAI Hack (Feb 2021)*, 5 February 2021 — <https://www.halborn.com/blog/post/explained-the-yearn-v1-ydai-hack-feb-2021>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Yearn — "Vulnerability disclosure 2021-02-04" (rewrite)

### Summary

- An exploit against Yearn's v1 yDAI vault led to **11M DAI** of vault deposits being lost.
- Acting in roughly **11 minutes**, Yearn's security team and multi-sig wallet signers stopped the exploit while it was under way, saving **24M DAI** of the vault's total **35M DAI** deposits.
- By creating exchange-rate imbalances in Curve's 3pool, an exploiter caused the yDAI vault to deposit into and withdraw from 3pool at unfavourable rates across a series of transactions.
- The exploiter profited by holding a good portion of Curve 3pool during the attack and withdrawing to a combination of USDT, DAI and ETH. The profit is estimated at **2.7M DAI**.

### Background

At 21:45 UTC, Yearn's security team became aware of the complex transaction pattern of a contract interacting with Yearn vaults. What was eventually identified as an active exploit on the v1 yDAI vault was mitigated 11 minutes later. The fast response saved 24M DAI out of the vault's total 35M DAI AUM, with **11M DAI lost**. The exploiter's profit is estimated at 2.7M DAI.

### Details of the exploit

At a high level the exploiter profited through the following steps:

1. Debalance the exchange rate between stablecoins in Curve's 3CRV pool.
2. Make the yDAI vault deposit into the pool at an unfavourable exchange rate.
3. Reverse the imbalance created in step 1.

This pattern was repeated in a series of **11 transactions** executed over **38 minutes** before being mitigated.

**Step by step** (using one of the transactions as an example):

1. Mint 3crv shares by depositing **134M USDC** and **36M DAI** into Curve 3pool.
2. Withdraw **165M USDT** from Curve 3pool. The pool is now imbalanced, holding significantly less USDT in proportion to USDC and DAI.
3. Repeat the following, several times, with increasingly smaller amounts:
   1. Deposit DAI into the yDAI vault — this causes the vault to deposit DAI into the imbalanced 3pool at an unfavourable exchange rate.
   2. Deposit 165M USDT into the Curve 3pool again, partially restoring the balance.
   3. Withdraw DAI from the yDAI vault. The 3pool returns only 92.3M DAI; **0.7M DAI of the yVault's funds remain in the 3pool**.
   4. Withdraw 165M USDT from the 3pool to cause the imbalance again.
4. In the final repetition, instead of withdrawing USDT, redeem the initial 3crv shares and withdraw **134M USDC and 39.4M DAI** — i.e. **2.9M DAI more** than originally deposited.

**Contributing factors:**

1. The vault's slippage protection was set too loose, at **1%**.
2. The normal **0.5% withdrawal fee was set to 0%**, to encourage migrations to v2 vaults without incurring costs.
3. Being a v1 vault, the exploiter could call `earn()` and push deposits into the vault's strategy at will.

The combination of these factors made the attack profitable enough to perform.

### Details of mitigation

Applying `setMin(0)` to the yDAI vault effectively disabled deposits into the strategy, preventing further exploitation.

### Timeline of events

- **4 Feb 2021, 21:45 UTC:** security team becomes aware of an odd transaction mined roughly 30 minutes earlier.
- **21:48:** initial review suggests an issue with the DAI v1 vault; additional transactions are detected and the exploit is under way. Decision to `setMin(0)` on the DAI vault and, as a precaution, on USDC, USDT and TUSD.
- **21:56:** `setMin(0)` successfully set on the DAI vault (`0x9875bec8588fe18facdb44bfa17a1fc396cd2f095f1426b8813e8cbc84302f72`).
- **22:07:** `setMin(0)` successfully set on the USDC, USDT and TUSD vaults (`0x8035321e1cfceefea464121fe8ed41ee79fef2616f866ef9acc911b4584714d0`).
- **22:09:** initial public announcement via Twitter.
- **5 Feb 2021:** disclosure.

**Third party disclosure:** per Yearn's security process, the project had no bilateral disclosure agreements in place, so no third party was notified before publication.

**References given:** the first exploit tx `0x59faab5a1911618064f1ffa1e4649d85c99cfd9f0d64dcebbc1af7d7630da98b`; FrankResearcher's thread; the attacker contract `0x14ec0cd2acee4ce37260b925f74648127a889a28`; example tx `0xf6022012b73770e7e2177129e648980a82aab555f9ac88b8a9cda3ec44b30779`; a simulation gist forkable at block **11792183**; analyses by FrankResearcher and bkiepuszewski; tx2uml output by naddison36.

---

## 2. PeckShield — "The yDAI Incident Analysis: Forced Investment" (rewrite)

Started at 21:49:07 UTC on 4 February 2021, the yDAI vault contract was exploited to the tune of about **$11M**. The incident was due to a flaw that allowed a **forced investment** into a strategy — `StrategyDAI3pool` — which the attacker manipulated so that it was unprofitable at the moment of investment.

### Summary

The incident was due to flawed logic permitting forced investment into a non-profitable strategy. A flash loan was used to influence the targeted strategy so that it became unprofitable at the specific exploiting transaction. The nature of the flaw is the same as an earlier issue concerning the TUSD vault, though here the slippage control was still in place; the attack was profitable because the **withdraw fee had been turned off** for vault migration. The attack resulted in about $11M lost from the affected yDAI vault; the initial analysis shows the attacker grabbing **$2.8M** and the Curve pool **$3M**.

### The forced-investment vulnerability

Analysed on transaction `0x6dc2…e027`, the attack can be divided into five distinct steps:

1. Flash-loan from dYdX and Aave V2.
2. Perform unbalanced trades on 3pool so that the affected strategy (`StrategyDAI3pool`) becomes non-profitable.
3. Deposit DAI into the yDAI vault and trigger the investment (`earn()`) into the non-profitable strategy, which further deteriorates the unbalanced state of 3pool.
4. Profit from the unbalanced 3pool left by the previous two steps.
5. Repeat the above steps to comply with the imposed **0.5% slippage control** in the strategy, and finally repay the flash loans.

It is interesting to note that the affected strategy **enforced** slippage control (0.5%), but the withdraw fee (originally 0.5%) had been turned off for migration, which made the exploit profitable. To comply with the enforced slippage control the actor repeated steps 3 and 4 so the transaction would not revert. After the hack the team immediately took measures to disallow forced investment.

### The funds

The attack led to $11M lost from the affected yDAI vault. The attacker's initial grab is put at $2.8M and the Curve pool at $3M; the attacker's funds were held in the wallet `0x14ec0cd2acee4ce37260b925f74648127a889a28`, which PeckShield was monitoring.

---

## 3. Halborn (Rob Behnke) — "Explained: Inside the Yearn v1 yDAI Hack (Feb 2021)" (rewrite)

On 4 February 2021 banteg disclosed a hack of the Yearn DAI v1 vault. The attacker caused a **loss of $11 million** to the vault and made a profit of **$2.8 million**. The impact was limited by the quick response of the Yearn security team and multisig signers: responding within eleven minutes, they protected the remaining **$24 million** held in the vault.

### Exchange rates and decentralised exchanges

Before the details, the article explains the mechanics: a DEX is a smart-contract equivalent of a currency exchange. In a traditional exchange, the rate is set by the exchange; on a DEX, there is no central authority, and the rate is set by supply and demand. A deposit gets a better rate if the DEX currently holds a low quantity of that currency; a withdrawal is the opposite — a currency is "cheaper" if the exchange has a surplus of it.

### Inside the Yearn hack

The hacker exploited the exchange rates within Curve's 3pool. The attack began with deposits and withdrawals from the pool:

- deposit **123M USDC** (as reported by Halborn; Yearn's own disclosure cites 134M USDC);
- deposit **36M DAI**;
- withdraw **165M USDT**.

The effect is that the pool has a massive amount of USDC and DAI compared with its USDT. This imbalance significantly impacts the exchange rates. The two deposits also create 3crv shares for later use.

The attacker then exploited the imbalance in a series of steps — the example is taken from transaction `0xf6022012b73770e7e2177129e648980a82aab555f9ac88b8a9cda3ec44b30779`:

1. **Deposit 93M DAI into the yDAI vault.** The vault deposits DAI into 3pool. Because of the earlier actions, the DAI deposit rate is unfavourable, so the yDAI pool does not receive fair value.
2. **Return the 165M USDT to the pool** (Halborn's text words this step as a deposit of 165M USDT "into yDAI Vault"): this reverses the withdrawal made during the setup phase and removes the imbalance that causes the unfavourable rates.
3. **Withdraw DAI from the yDAI vault:** because the exchange rate shifted between the deposit in step 1 and this withdrawal, the vault receives only **92.3M DAI** back — **0.7M DAI remains with 3pool**.
4. **Withdraw 165M USDT again** — recreating the initial imbalance and its effect on the exchange rate before the next iteration.

The attacker repeats this over multiple iterations with decreasing amounts of DAI in steps 1 and 3. As a result, a significant amount of the vault's DAI remains in 3pool. That remaining DAI is useful because the attacker minted 3crv shares in the setup phase: redeeming those shares, the attacker withdraws the original 134M USDC and 36M DAI **plus an additional 2.9M DAI** due to the slippage — the source of the profit.

### The three factors that led to the hack

1. **Misconfigured slippage protection** — the vault's slippage protection was set to **1%**, large enough for the attack to remain possible.
2. **No withdraw fee** — the vault was v1, and to allow users to move to v2 without a fee the normal 0.5% withdrawal fee had been set to **0%**, reducing the cost of the attack.
3. **Access to `earn()`** — as a v2-style vault (Halborn's wording), `earn()` was freely accessible, letting the attacker put deposits into the strategy without restriction.

Halborn's conclusion: this combination shows how complex DeFi protocols can combine several individually-manageable factors into an exploitable system, and that audits must take such interactions into account.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-02-Yearn_ydai_exp` reproduces the interaction on a mainnet fork at block **11,792,183** with a simplified attacker contract:

- It pre-seeds the 3pool with an attacker LP: `add_liquidity([37.97M DAI, 0.133M USDC, 0], 0)` mints 169,420,130 3Crv; the pool is now skewed toward DAI/USDC and short of USDT.
- Each of 5 cycles: `remove_liquidity_imbalance` pulling **167,473 USDT** (burning 168,998,624 3Crv) to starve the pool; `yvdai.deposit(105,469,871 DAI)` against a strategy balance of 34,903,435 DAI (minting 95,008,606 yDAI shares); `yvdai.earn()`, which ships 104,473,603 DAI to the strategy and makes it call `add_liquidity([104,473,603 DAI,0,0])` (minting 102,600,122 3Crv on the favourable side of the imbalance fee); `add_liquidity([0,0,167,473 USDT])` to restore the pool; and `yvdai.withdrawAll()`.
- The strategy's reported balance at the start of successive cycles ticks down — **34,903,435 → 34,709,958 → 34,478,792 → 34,248,881 → 34,020,441 DAI** — showing the vault's existing depositors being bled while the attacker's 3Crv grows. `get_virtual_price()` stays almost flat (~1.0083e18) throughout: this is **not** a virtual-price spoof but a fee-asymmetry leak driven by forced rebalancing.
- The PoC neutralises the attacker's DAI and USDC back to their starting balances and prints the net result: **349,852 3Crv** and **185,137 USDT** of pure profit from one single-transaction pass (the live attack ran the cycle far harder for the full ~$11M).

**Source of the breakdown:** FrankResearcher's thread on the incident (cited by Yearn's disclosure) attributes the $11M as roughly $2.7M exploiter profit, $3.5M Curve LP fees, $3.5M to Curve stakers' fees and $1.4M to Aave v2 fees, while PeckShield's on-chain estimate is attacker ~$2.8M and Curve pool ~$3M.
