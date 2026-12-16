# 2020-06 — Balancer STA pool drain via deflationary token + `gulp()` balance resync

**Incident summary:** Balancer's `BPool` keeps an internal accounting balance per token in `_records[token].balance` and prices every swap from that *recorded* number, not from the pool's actual ERC20 balance. `swapExactAmountIn()` adds `tokenAmountIn` to `inRecord.balance` and only then calls `_pullUnderlying()`, which does `IERC20(erc20).transferFrom(from, address(this), amount)` — it never re-reads how much actually arrived. Statera (STA) is a **deflationary** token: every transfer burns 1% of the moved amount, so a `transferFrom` of X delivers less than X to the pool. The pool also exposes a **permissionless** `gulp(token)` that overwrites `_records[token].balance` with the real `balanceOf`. The attacker flash-borrowed 104,331 WETH from dYdX, traded WETH→STA repeatedly until the pool's STA reserve was down to `1e-18` STA (each hop burning 1%), and then repeatedly sold `1e-18` STA for tens of thousands of WETH: since the recorded STA balance had been pushed to ~1 wei, the weighted-pool pricing made 1 wei of STA worth a huge amount of the other assets. Each time the recorded STA balance grew by the tokenAmountIn (even though the pool received **zero** STA because the 1% fee consumed the 1-wei transfer), the attacker called `gulp(STA)` to reset `_records[STA]` back to the real, near-zero balance and repeated. Total loss: about **$523,616.52** across the affected pools.

| Field | Value |
|---|---|
| Date | 28 June 2020, 06:03:11 PM UTC |
| Chain / block | Ethereum mainnet; registry PoC forks at block **10,355,806** |
| Vulnerable contract | `BPool` (Balancer STA/WETH pool) — `0x0e511Aa1a137AaD267dfe3a6bFCa0b856C1a3682` |
| Trigger token | Statera (STA), deflationary ERC20 — `0xa7DE087329BFcda5639247F96140f9DAbe3DeED1` |
| Flash-loan source | dYdX `SoloMargin` — `0x1E0447b19BB6EcFdAe1e4AE1694b0C3659614e4e` |
| Registry PoC exploit contract | `BalancerExp` (harness address `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`) |
| Attack tx | `0x013be97768b702fe8eccef1a40544d5ecb3c1961ad5f87fee4d16fdc08c78106` |
| Loss | PeckShield: **$523,616.52** in total across the affected pools (STA, SNX, WBTC, LINK, WETH, COMP, REP); registry PoC drains the pool's ~455.87 WETH |
| Bug class | Deflationary (fee-on-transfer) token incompatibility → recorded-vs-actual balance desync → AMM price manipulation |

## Sources (analysis articles)

1. **PeckShield** — *Balancer Hacks: Root Cause and Loss Analysis*, 29 June 2020 — <https://peckshield.medium.com/balancer-hacks-root-cause-and-loss-analysis-4916f7f0fff5>
2. **SlowMist** — *SlowMist: Detailed Analysis of Balancer Hack (Released in 2020)* — <https://slowmist.medium.com/detailed-analysis-of-balancer-hack-de8bd86020de>
3. **Balancer (Mike McDonald)** — *Incident with non-standard ERC20 deflationary tokens*, 29 June 2020 — <https://medium.com/balancer-protocol/incident-with-non-standard-erc20-deflationary-tokens-95a0f6d46dea>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "Balancer Hacks: Root Cause and Loss Analysis" (rewrite)

### Overview

Starting at 06:03:11 PM UTC on 28 June 2020, the DeFi platform Balancer was attacked by exploiting its flawed handling of ERC20 deflationary tokens. The main logic behind the incident is the incompatibility between Balancer and deflationary tokens, which the attacker misused to create skewed STA/STONK pool states and profit from them.

The hack has four steps:

- **Flashloan Borrow**: the bad actor borrowed a flash loan of **104,331 WETH** from *dYdX*.
- **STA Depletion**: with the borrowed WETH the bad actor performed a flurry of swaps to deplete almost all STA tokens owned by a Balancer pool. STA is a deflationary token that charges **1%** on every token transfer. The result is that only **1e-18 STA** is left in the pool.
- **Exploitation for Profit**: the bad actor exploited the flawed handling of STA in Balancer and stole pool assets worth approximately **$523,616.52**.
- **Flashloan Repay**: the bad actor repaid the dYdX flash loan and walked away with the stolen assets.

The transaction analysed is `0x013be97768b702fe8eccef1a40544d5ecb3c1961ad5f87fee4d16fdc08c78106` (traced at oko.palkeo.com).

### Step 1: Flashloan borrow

This step takes advantage of the dYdX flashloan feature to borrow 104,331 ETH (PeckShield's figures show 104,331 WETH).

### Step 2: STA depletion

The bad actor performed multiple `swapExactAmountIn()` calls within the same transaction to drain the STA balance of the attacked pool. Note that `swapExactAmountIn()` limits the swap amount to `inRecord.balance * MAX_IN_RATIO`; the hacker calculated that limit and swapped the maximum allowed amount of WETH for STA in a flurry of operations. The result was to intentionally leave **1e-18** STA in the pool.

At that point `_records[STA]` and `STA._balance[BPool]` are as follows (both essentially zero). Because the amount of STA in the BPool is close to zero, its price relative to other assets is extremely high: anyone can swap 1 STA for a huge amount of the other assets at this moment.

### Step 3: Exploitation for profit

By sending in **1e-18 STA** into the BPool via `swapExactAmountIn()`, the bad actor swapped out **30,347 WETH** in the first run. In the internal bookkeeping, `_records[STA]` is increased by `tokenAmountIn` (i.e. 1) before the BPool actually collects the corresponding STA from `msg.sender`.

At the bottom of `swapExactAmountIn()`, `_pullUnderlying()` collects the STA tokens. Because STA charges 1% on every transfer, the Balancer pool actually received **zero** STA tokens. There is therefore a mismatch between the pool's actual STA balance and its internal record `_records[STA]`.

To remedy the mismatch, the interesting part: **`gulp()` is exploited to reset the `_records[STA]`** — `gulp()` sets `_records[token].balance = IERC20(token).balanceOf(address(this))` — which helps the bad actor maintain the state that the BPool has only **1e-18 STA**. The bad actor can therefore continue to swap all pool assets out with the extremely valuable 1e-18 STA.

### Step 4: Flashloan repay

The final step repaid the flashloan to dYdX.

### Mitigation

PeckShield notes that this incident emphasises the challenge of DeFi composability, which can create less obvious incompatibilities from deflationary tokens — and recalls earlier incidents showing incompatibilities from ERC777 tokens. They expect such incompatibilities to keep existing with no easy solutions.

For this incident specifically:

- deflationary tokens (such as STA/STONK) should revert or return `false` when the `_value` for `transfer()` or `transferFrom()` is less than the charged fee;
- Balancer may need to always check the balance of the BPool after each `transferFrom()` call.

In general, there is a need to enumerate all corner cases with better coding practices and improved test coverage, without making unnecessary assumptions about the expected behaviour of ERC20s, ERC777s and other DeFi components.

### Aftermath

PeckShield notes the Balancer hack will likely not be the last such incident, and publishes the loss table for the incident. The assets noted there: **SNX 61,799.96 ($111,901.18)**, **STA 2,400,464 ($103,219.95)**, **WBTC 11.30 ($102,458.61)**, **LINK 22,593.47 ($102,239.97)**, **WETH 455.92 ($101,516.07)**, **COMP 6.55 ($1,578.69)**, **REP 43.57 ($702.05)** — total **$523,616.52**.

---

## 2. SlowMist — "Detailed Analysis of Balancer Hack" (rewrite)

### Background

On 28 June 2020, the automated market maker (AMM) service provider Balancer was attacked. The AMM determines the price between tokens by the ratio of the numbers of the various tokens in a token pool.

**Deflationary tokens**: a deflationary token model removes tokens from the market over time — e.g. via buybacks or burns by the token creator. The protagonist here, the **STA** token, is deflationary and implements the deflation by burning part of the balance of the transferring user during a transfer.

### Detailed analysis

The attack transaction is `0x013be97768b702fe8eccef1a40544d5ecb3c1961ad5f87fee4d16fdc08c78106`. In it the attacker (address starting `0x81d`) sends WETH to the Balancer contract (address starting `0x0e5`) multiple times to exchange for STA tokens. Using the OKO contract browsing tool, the trace shows the attacker frequently calling `swapExactAmountIn`.

Reading `swapExactAmountIn`, the main flow is:

1. Obtain the balances of the two tokens for exchange.
2. Calculate the price from those balances and check whether the price before the transaction is reasonable.
3. Calculate the transfer-out quantity of the target token.
4. Update the balances of the two tokens for exchange.
5. Calculate the exchanged price and check whether it is reasonable.
6. Pull the token the user uses for exchange, and transfer the target token to the user.

Nothing here is abnormal — except that the balance of each token is **not** obtained via `balanceOf`, but read from the `_records` storage variable. That matters below.

When Balancer pays STA to users, part of the tokens is burned, so the STA received by the user is less than expected. The Balancer contract's STA balance is reduced normally, but what the user receives is the post-burn amount — so the user loses out on each exchange. For example, if the attacker exchanges 1 WETH for STA, and the swap computes 30,000 STA owed but only 27,000 STA arrive after burning, the attacker lost money on the trade; for the pool, the WETH did go up by 1 and the pool's STA dropped by 30,000, so its own swap algorithm is unaffected. Every time the attacker swaps for STA they lose out — so what is the profit route?

After calling `swapExactAmountIn` 24 times, the attacker has driven the pool's STA balance to a very low point. At this moment the price of STA against WETH is already very high, and the attacker starts using `swapExactAmountIn` to exchange STA for WETH.

Normally, even with the STA price very high, WETH→STA trades would not profit due to the burn; and swapping all the STA back for WETH would increase the STA balance in the pool, lowering the STA price, so the attacker would lose. What allows the attacker to profit when exchanging STA for WETH is the **`gulp`** function called in the transaction chain.

`gulp` modifies the balance in `_records` — it updates the stored balance to the token's actual `balanceOf`. So calling `gulp` after each 1-wei STA sale resets `_records[STA]` back to the real near-zero value, restoring the very high STA price each time and allowing the attacker to repeat the swap and drain the pool's other assets.

---

## 3. Balancer (Mike McDonald) — "Incident with non-standard ERC20 deflationary tokens" (rewrite)

An incident occurred on Balancer which allowed an attacker to drain funds from **2 pools** that contained tokens with transfer fees (sometimes called deflationary tokens). **STA and STONK** were the tokens in each pool. This only affects pools where a token has such transfer fees. The transaction is `0x013be97768b702fe8eccef1a40544d5ecb3c1961ad5f87fee4d16fdc08c78106`.

High-level description:

- Flash lend ETH from dYdX and convert to WETH.
- Continuously trade WETH & STA in increasing quantities.
- On each trade, STA has a transfer fee and the pool expects to receive a balance without the fee.
- After enough calls, the attacker calls `gulp()`, which syncs the internal pool accounting of a token balance to the actual balance stored in the token contract.
- Because the balance of STA is close to zero, its price relative to the other tokens is extremely high, and the attacker can now use STA to swap for other assets in the pool extremely cheaply.

Balancer says it was not aware this specific type of attack was possible, but it had consistently warned — in its docs, Discord and other channels — about the unintended effects ERC20s with transfer fees could have in the protocol. This is explicitly why **STA was not included in the BAL mining whitelist** recently put together. The system is designed for compliant ERC20s; when tokens behave in unintended ways, bad things can happen. Balancer is a permissionless protocol, and broken or malicious tokens will always be able to be added at the contract level.

### Next steps (as stated by Balancer)

- Begin adding transfer-fee tokens to the UI blacklist, similarly to the earlier handling of no-bool-return tokens. These lists will be non-exhaustive; new tokens can be added to Balancer at any time.
- Add more documentation around the risks of how these pools work and how broken or maliciously designed tokens can potentially drain assets from a pool.
- Balancer had undergone 2 full audits, with a 3rd already planned before the incident (starting shortly), and continues to audit and review the protocol.

---

## Addendum — the registry reproduction in numbers

The registry entry `2020-06-Balancer_20200628_exp` reproduces the attack on a mainnet fork at block 10,355,806 against the pool `0x0e511Aa1a137AaD267dfe3a6bFCa0b856C1a3682`:

- Flash loan of **104,331.30 WETH** from dYdX `SoloMargin`.
- Twenty rounds of `swapExactAmountIn` sells of **1 wei of STA**, each followed by `gulp(STA)`. Because the recorded STA balance is reset to 1 wei after each gulp, each sale drains roughly half of the WETH accumulated in the pool: the first sale takes the WETH reserve from 30,264 to 15,132, the next to about 7,566, and so on down to 0.0577 — **60,528 WETH** in total out. The attacker cannot keep all of it (the loan structure and the pool's other assets account for the rest); the pool ends up drained of its **455.87 WETH** of original liquidity, leaving **2,342,412 STA** (the dust that was left after depletion plus the tiny inflow from the 1-wei transfers).
- Statera's transfer code confirms the burn: `transfer`/`transferFrom` compute `tokensToBurn = cut(value)` (1% rounded up), subtract the whole `value` from the sender and credit only `value - tokensToBurn` to the recipient.
