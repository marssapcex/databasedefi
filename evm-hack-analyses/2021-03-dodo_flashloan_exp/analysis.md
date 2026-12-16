# 2021-03 — DODO v2 crowdpool `init()` re-initialisation: fake tokens repay a flash loan

**Incident summary:** DODO's v2 **Crowdpooling** pools are `DVM` (Vending Machine) contracts with a `init(...)` function that sets the base/quote tokens, the price `i`, the curve parameter `k` and the fee parameters. `init()` was `external` with **no access control and no "already initialised" guard**, and it did **not** reset the stored reserves `_BASE_RESERVE_`/`_QUOTE_RESERVE_`. An attacker flash-borrowed the whole USDT reserve out of the wCRES/USDT pool with `flashLoan`, then, **inside the callback**, called `init()` to swap the token roles and configure a flat price (`i = 1`, `k = 0`), and finally repaid the loan with **attacker-created tokens** (FDO/FUSDT) that the pool now believed were its base/quote tokens. Because settlement in `flashLoan` re-derives the repayment from current balances against the stale stored reserves rather than tracking the asset actually borrowed, the check passed and the attacker kept the real wCRES and USDT. The exploit hit several v2 Crowdpooling pools (WSZO, wCRES, ETHA, FUSI). DODO estimated **$3.8M** taken; **$3.1M was recovered within 24 hours** (including $1.89M returned by an entity DODO calls "Leopard", who had front-run the original attacker's withdrawal), a further $300k was paid as a bounty, and **$200k stayed frozen on an exchange** — reducing the net loss to about $200k. DODO stressed the bug was **not** in the audited code: after PeckShield's audit, the team had merged code changes before the February launch and "missed this critical permission management step".

| Field | Value |
|---|---|
| Date | 8–9 March 2021 (team alerted 08:00 UTC+8 on 9 March; pools attacked on 8 March per DODO's tweet) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **12,000,000** |
| Vulnerable contract | DVM (wCRES/USDT crowdpool) — `0x051EBD717311350f1684f89335bed4ABd083a2b6` |
| Pool tokens | base = wCRES `0xa0afAA285Ce85974c3C881256cB7F225e3A1178a`; quote = USDT `0xdAC17F958D2ee523a2206206994597C13D831ec7` |
| Attacker EOA (registry) | `0x368A6558211E0A833B30C7c46c63733Cab251Fc2` ("Hippo" in DODO's post-mortem, 0x368…) |
| Attack tx | registry lists `0xde4c34c4ed6f5f8f7af0eb35e7d7eb6b6c8ab92d…` (truncated in the registry note); SlowMist's reference tx for the wCRES/USDT pool is `0x395675b56370a9f5fe8b32badfa80043f5291443bd6c8273900476880fb5221e` |
| Affected pools | v2 Crowdpooling pools: WSZO, wCRES, ETHA, FUSI (trading module unaffected; only project teams that created pools and provided liquidity lost funds) |
| Loss | ~$3.8M gross; $3.1M recovered in 24h + $300k bounty + $200k frozen → **net loss ~$200k**. Registry PoC drains **1,140,965.863028 USDT** from the wCRES/USDT pool |
| Bug class | Missing access control / re-initialisation; stale reserves reinterpreted after token-role swap |

## Sources (analysis articles)

1. **DODO (Radar Bear, CEO)** — *DODO Pool Incident Postmortem: With a Little Help from Our Friends*, 14 March 2021 — <https://blog.dodoex.io/dodo-pool-incident-postmortem-with-a-little-help-from-our-friends-327e66872d42>
2. **SlowMist** — *An Analysis of the Attack on DODO* — <https://slowmist.medium.com/an-analysis-of-the-attack-on-dodo-628128ee6f5f>
3. **DODO** — *DODO Recovers Funds, Reduces Total Loss to $200K*, 12 March 2021 — <https://medium.com/dodoex/dodo-recovers-funds-reduces-total-loss-to-200k-304aba695134>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. DODO (Radar Bear) — "DODO Pool Incident Postmortem: With a Little Help from Our Friends" (rewrite)

### Preamble

Two days after the 12 March "DODO Recovers Funds" statement (which described the March 9 incident affecting DODO's Crowdpooling contracts), DODO CEO Radar Bear tells the story of how the funds were recovered — a "mystery novel with a villain, selfless heroes, plot twists and a happy ending" set in what the article calls the Dark Forest of Ethereum. DODO promises updated security practices and reinforced auditing, with Crowdpooling to resume the following week.

### Ethereum is a Dark Forest

The article recalls danrobinson's August piece about **generalised front-running bots**: bots constantly watch the mempool for broadcast-but-not-yet-mined transactions, and when a pending transaction is profitable they send the same transaction with their own addresses at higher gas to get ahead of it. DODO compares these bots to Kakashi in *Naruto*, copying and pre-empting an opponent's technique. With such bots around, the ecosystem is a Dark Forest where every intention, good or evil, is exposed once it is a pending transaction. DODO's investigation, however, found a Dark Forest "full of warmth and chivalry".

### We made a mistake

**8:00 AM, 9 March, UTC+8.** Operations called about a vulnerability in the smart contracts being exploited. After a quick probe the root cause was found: **the `init()` function in the pool creation contract could be called multiple times**, leading to repeated initialisation. Attackers borrowed the tokens in the pools using flash loans, re-initialised the pool, and returned **counterfeit tokens** created by the attackers in place of the original tokens — bypassing the flash-loan repayment check.

DODO is explicit: this had **nothing to do with PeckShield**, who audited the contracts. After the audit the team merged several code changes to simplify the logic before going live in February, and missed this critical permission-management step: "We made a huge mistake." The issue affected only part of the v2 pool functionality; the trading module was unaffected, and only project teams that worked with DODO on pool creation and provided liquidity saw losses — DODO users' assets were untouched.

Within 15 minutes the dev team identified every pool still exposed, rescued the remaining funds at risk (~$80,000), disabled the pool-creation portal on the front end, and the team announced the incident and contacted project teams. Tracking on-chain movements, the estimated loss was **$3.8M** of USDT, ETH and various project tokens.

### Good news from samczsun

**8:30 AM.** samczsun messaged Radar Bear: an entity had "accidentally obtained" some stolen assets and was willing to return them anonymously — the post-mortem names this entity **Leopard**.

### On-chain evidence led to an unexpected turn

**10:00 AM.** Analysis showed **two addresses** executed the attack: **Hippo** (`0x368…`, "Individual A" in the preliminary report) and **Gazelle** (`0x355…`, "Individual B"). Hippo executed two attacks; one, worth **$200,000**, went to a centralised exchange and was frozen after DODO contacted exchange support; the other, worth **$1.89 million**, matched exactly the amount **Leopard** would return via samczsun — so DODO speculated Hippo and Leopard were the same person and assumed a white hat. Gazelle, on the other hand, attacked with an arbitrage bot, using gas prices up to **90,000 gwei** — one transaction cost an astonishing **8 ETH**. It seems Gazelle's bot simply snapped up Hippo's transaction, front-running it, likely without Gazelle even knowing.

### A puzzling series of events

**9:00 PM.** DODO recovered **$1.89M** from Leopard — but Leopard admitted it was **not** Hippo. So there were at least three entities. The only contact was Leopard, who was in communication through samczsun and other white-hat friends.

### It's a small world

**1:30 AM, 10 March.** Leopard turned out to be someone Radar Bear knew from 2018 (from DDEX days). Leopard explained that **Hippo was the original hacker** and had moved assets into a contract that had a **loophole: anyone could withdraw from it**. When Hippo sent a transaction to withdraw, Leopard front-ran it, "accidentally obtaining" the funds. Meanwhile, while DODO was wondering how to contact Gazelle, Gazelle reached out first.

### The whole story

**3:00 AM, 10 March.** Gazelle emailed anonymously offering to return the **$1.2 million** drained. Gazelle gave a detailed account of everything monitored, revealing the whole picture (tx hashes omitted at Gazelle's request):

- The only **real attacker was Hippo**.
- Hippo executed two attacks — **both front-run by Gazelle**.
- Hippo grew frustrated and wrote a contract to bypass Gazelle's bot; this time it worked and the funds went into Hippo's contract.
- Hippo's withdrawals from that contract were again front-run by bots; Gazelle and Leopard had a **gas battle**, which Leopard eventually won. By then Hippo had executed 3 attacks and gained nothing, because all were front-run by Dark Forest bots.
- Hippo eventually landed **two successful attacks** with relatively small amounts, netting about **$200,000** in total — recovery still being explored.
- Before Gazelle returned the drained **vETH** tokens, its bot was trapped by a **honeypot contract** deployed specifically for it: 0.05 ETH as bait stole **324 vETH** (about **$500,000**) from the bot. Whoever set the trap is unknown — possibly Hippo, possibly someone else; DODO calls the trap-setter **Skunk**.
- Gazelle generously decided to share the loss with DODO.

**Within 24 hours of the attacks, $3.1 million of the $3.8 million was recovered**, a further **$200,000 frozen on an exchange** at DODO's request, and **$300,000 given as a special bounty**.

### P.S. — The honeypot and portals in the Dark Forest

The article closes by expressing hope that Flashbots' MEV-Geth can democratise extraction and create a more efficient channel between miners and traders, mentioning portals such as **MEV-Geth** (connecting to mining pools) and **Taichi Network** (connecting users to Sparkpool), which let transactions reach mining pools privately and quickly and avoid front-running.

**Acknowledgements:** PeckShield, SlowMist, Binance Smart Chain security team, samczsun, @tzhen, 1inch, TokenLon, Binance, Huobi, Etherscan.

---

## 2. SlowMist — "An Analysis of the Attack on DODO" (rewrite)

According to reports, DODO's **wCRES/USDT v2 liquidity pool** was attacked: nearly **$980,000** of wCRES and nearly **$1.14 million** of USDT were transferred out. DODO stated it had taken down the affected pool's entry point and that only the v2 crowd pool was affected; all other pools remain secure. SlowMist analysed the attack.

### Attack details analysis

Looking at the attack transaction, the whole process is quite simple: the attacker first transferred **FDO and FUSDT** tokens into the wCRES/USDT pool, then used the pool's `flashLoan` function to borrow wCRES and USDT, and **initialized the pool contract**.

Why could the attacker borrow wCRES and USDT after depositing FDO/FUSDT, and also initialise the pool? Analysing `flashLoan`: during the flash loan, funds are sent out through `_transferBaseOut` and `_transferQuoteOut`; then `DVMFlashLoanCall` is used for the external logic call; finally the contract's funds are checked. That is a normal flash-loan implementation, so the problem must lie in the external logic executed during the loan.

Analysing that external call: the attacker called the **`init` function** of the wCRES/USDT pool contract, passing the FDO address and the FUSDT address to initialise the pool. So the pool contract can be **re-initialised**. Inspecting `init`, the pool contract's initialisation function has **no authentication and no logic to prevent repeated calls**: anyone can call it on a live contract and re-initialise it.

### Attack process

1. The attacker first creates the **FDO and FUSDT** token contracts and deposits FDO and FUSDT into the wCRES/USDT pool.
2. Next, the attacker calls `flashLoan` on the pool to borrow wCRES and USDT.
3. Because `init` lacks authentication and any repeated-initialisation guard, the attacker uses the flash loan's external-logic execution to call `init` and **replace the token pair** from wCRES/USDT to FDO/FUSDT.
4. With the pair now FDO/FUSDT and the attacker having pre-deposited FDO/FUSDT, the attacker passes the balance check for returning the flash-loan funds and makes a profit.

### Summary

The main reason for the attack is that the pool's initialisation function lacked authentication and restrictions preventing repeated initialisation. This let the attacker borrow real tokens through a flash loan, re-initialise the contract to swap the pair to fake tokens they created, bypass the flash-loan repayment check and pocket the real tokens.

**Reference attack transaction (SlowMist):** `0x395675b56370a9f5fe8b32badfa80043f5291443bd6c8273900476880fb5221e`.

---

## 3. DODO — "DODO Recovers Funds, Reduces Total Loss to $200K" (rewrite)

On March 9, DODO discovered funds had been taken from pools because of an oversight in how the Crowdpooling contract's `init()` function was set up. About 30 minutes after being alerted, the team was aware of crucial movements in the exploit that allowed it to recover almost all the funds. In the end, the total loss was reduced to **$200,000**.

The incident affected only the liquidity providers of Crowdpools for a limited number of tokens. Trading on the DODO platform was unaffected, as were wallet addresses that had given DODO approvals.

Of the initial **$3.8 million** exploited, **$3.1 million** was returned, a further **$300,000** was paid out as a special bounty, and **$200,000** is frozen on an exchange. DODO has returned all recovered assets to the affected parties. Going forward it says it is reinforcing auditing processes and security posture, with a series of new audits before Crowdpooling resumes.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-03-dodo_flashloan_exp` reproduces the attack on a mainnet fork at block **12,000,000** against the live wCRES/USDT `DVM` pool (`0x051EBD717311350f1684f89335bed4ABd083a2b6`, Solidity v0.6.9):

- At the fork block the pool holds **134,897.92 wCRES** (base) and **1,150,965.86 USDT** (quote); `_BASE_RESERVE_` and `_QUOTE_RESERVE_` match those balances.
- The PoC calls `dvm.flashLoan(0, 1,150,965,863,028, attacker, "x")`, borrowing the **entire 1,150,965.86 USDT reserve**. In `DVMFlashLoanCall` it calls `init(maintainer, USDT, wCRES, lpFeeRate=0, mtFeeRateModel, i=1, k=0, false)`: the token roles swap (base = USDT, quote = wCRES) while the stored reserves stay frozen at the old numbers.
- It then spends **10,000 USDT** on Uniswap to buy **~1.53 wCRES** and sends it to the pool, making `quoteBalance` (wCRES) strictly larger than the stale `_QUOTE_RESERVE_` (1,150,965,863,028 in wCRES units) so the settlement branch fires.
- The settlement arithmetic from the trace: `baseBalance = 0`, `quoteBalance = 134,899,448,310,314,856,073,562`; `quoteInput = quoteBalance − _QUOTE_RESERVE_ = 134,899,448,309,163,890,210,534`; with `i = 1, k = 0` the PMM credits `receiveBaseAmount ≈ quoteInput = 134,897,917,762,348,532,103,754`, which is ≥ the base deficit `_BASE_RESERVE_ − baseBalance = 134,897,917,762,348,532,103,754` — so `require(... <= receiveBaseAmount, "FLASH_LOAN_FAILED")` passes and `_sync()` finally rewrites the reserves.
- Net result asserted by the PoC: **1,140,965.86 USDT** profit (borrowed 1,150,965.86 minus the 10,000 USDT spent on wCRES, which is donated to the pool).
- The vulnerable code is `DVM.init(...)` at `sources/DVM_051EBD/DVM.sol` lines 1415–1465 (`external`, no `onlyOwner`, never consumes the contract's own `notInitialized` modifier, and assigns `_I_`, `_K_`, fee rates and token addresses but never `_BASE_RESERVE_`/`_QUOTE_RESERVE_`), together with the settlement in `flashLoan` (lines 1217–1275) that reads stored reserves against current balances.
