# 2021-10 — Indexed Finance: `updateMinimumBalance` values the whole pool from one token, so draining UNI in the same tx mints DEFI5 for pennies

**Incident summary:** On **14–15 October 2021** Indexed Finance's two index pools — **DEFI5** and **CC10** — were drained of **~$36M** of underlying assets (reported as ~$16M on the day). The pools are Balancer-style AMMs with index-token LP shares; when a token is added (e.g. SUSHI after a re-index), its virtual "minimum balance" is derived from `MarketCapSqrtController`'s function **`extrapolatePoolValueFromToken`**, which values the **entire pool** by looking at the **first initialized token with a non-zero target weight** — taking that token's *current pool balance* × the reciprocal of its weight. The public `updateMinimumBalance()` function resets the "virtual balance"/minimum balance of an uninitialized token to 1% of that estimated **poolValue** — and anyone may call it, in the same transaction as a re-index, because there is no time delay. The attacker took **~$156M of flash swaps** in UNI, AAVE, COMP, CRV, MKR and SNX from SushiSwap and Uniswap V2, then used dozens of chunked swaps to **buy nearly all the UNI out of the DEFI5 pool** (in the pool's own swap limits: no more than 1/2 of a token balance or 1/3 of a token balance per swap). The attacker then called **`updateMinimumBalance`**: because UNI — the first token — was now nearly empty, the controller valued the entire pool at **29,851 SUSHI (~$300k)** instead of the >$100M of assets it actually held, and set the SUSHI minimum balance to 1/100 of that. The attacker then minted DEFI5 using the UNI they had bought (chunked again) — inflating the pool supply by orders of magnitude — then used borrowed SUSHI to **mint more DEFI5** at the new, absurdly low SUSHI virtual price, and **burned the DEFI5** for the pool's full underlying basket; they repeated and paid back the flash loans, keeping ~$11M from DEFI5 (plus the CC10 leg). Indexed's post-mortem blamed the "approximate value" extrapolation; the fix removes `extrapolatePoolValueFromToken` in favour of summing the pool's actual token balances and adds a **minimum wait of 1–2 days** between a re-index and a minimum-balance update. The registry PoC reproduces the DEFI5 leg at fork block **13,417,948**: net profit ≈ **191,624 UNI + 721,927 CRV + 6,366 AAVE + 5,465 COMP + 16,724 SNX + 428 MKR**.

| Field | Value |
|---|---|
| Date | 14–15 October 2021 (BlockSec monitoring caught it 02:38 UTC+8, 15 Oct; fork block **13,417,948**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MarketCapSqrtController` impl `0x120C6956D292B800A835cB935c9dd326bDB4e011` via proxy `0xF00A38376C8668fC1f3Cd3dAeef42E0E44A7Fcdb` (Solidity v0.6.12, optimizer 200 runs); `updateMinimumBalance` / `extrapolatePoolValueFromToken` |
| Victim pools | **DEFI5** `0xfa6de2697D59E88Ed7Fc4dFE5A33daC43565ea41` (IndexPool impl `0x48923bEF…`); **CC10** `0x17ac188e09a7890a1844e5e65471fe8b0ccfadf3` |
| Attacker | Live: `0xba5ed1488be60ba2facc6b66c6d6f0befba22ebe` (per Indexed's post-mortem); PoC harness `IndexedAttack` at `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack txs | DEFI5 `0x44aad3b853866468161735496a5d9cc961ce5aa872924c5d78673076b1cd95aa`; CC10 `0xbde4521c5ac08d0033019993b0e7e1d29b1457e80e7743d318a3c27649ca4417` |
| Loss | **~$36M** total across DEFI5 + CC10 (Indexed's post-mortem cites **~$16M**); PoC DEFI5 leg ≈ **191,624 UNI + 721,927 CRV + 6,366 AAVE + 5,465 COMP + 16,724 SNX + 428 MKR** net |
| Bug class | Manipulable index-token valuation — controller re-weights a pool using *current* (attacker-drained) reserves, letting the attacker mint index tokens cheaply and redeem them for the full underlying basket |

## Sources (analysis articles)

1. **Indexed Finance** — *Indexed Attack Post-Mortem*, 15 October 2021 — <https://ndxfi.medium.com/indexed-attack-post-mortem-b006094f0bdc>
2. **BlockSec** — *The analysis of Indexed Finance Security Incident*, 22 October 2021 — <https://blocksecteam.medium.com/the-analysis-of-indexed-finance-security-incident-8a62b9799836>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Indexed Finance — "Indexed Attack Post-Mortem" (rewrite)

Indexed's first hack since deployment in December: about **$16m** worth of assets stolen from the indices **DEFI5 and CC10** by `0xba5ed1488be60ba2facc6b66c6d6f0befba22ebe`. The team apologised to those drained and to those in unaffected pools, and explained what happened.

**How index pools handle new assets.** When a token is added to an index pool, the protocol uses approximate values with a Uniswap oracle to decide how to price it inside the Balancer pool — removing any need for the pool to interact with external markets to rebalance, and letting tokens be traded into the AMM before the pool holds any. The function **`extrapolatePoolValueFromToken`** finds the **first token in the pool with a target weight over 0 that is fully initialized**, then multiplies the pool's balance of it by the reciprocal of its weight — so if the pool has 10 UNI at a 10% weight, it says the pool is worth 100 UNI. The controller uses this with a Uniswap oracle to determine the amount of a new token X worth 1% of the pool, which is used to price swaps. Until the pool reaches that balance for the token, it buys it at a slight premium; once the balance is hit the token is "initialized" and can be both bought and sold. Occasionally prices move so quickly that the minimum balance is far from 1% of the pool and no one will swap in; to prevent delay, the controller has **`updateMinimumBalance`**, which **resets the virtual balance for an uninitialized token**.

**DEFI5 attack.** When the attack started, DEFI5 was ready for a re-index (anyone can trigger one after 3 re-weighs, weekly). The first call in the transaction triggered the re-index of DEFI5. At that time, **UNI** was the first asset in the list that was fully initialized with a desired weight over zero, so **UNI's price was used to approximate the pool value** and set the minimum balance for **SUSHI**. That set a reasonable minimum balance for SUSHI of **11,926 (~$126k)**. Next, the exploit contract took **~$156m of flash swaps** in UNI, AAVE, COMP, CRV, MKR and SNX (the initialized DEFI5 assets) from SushiSwap and Uniswap V2. The contract then used all the borrowed assets to **buy UNI from the pool in chunks** (the pool does not allow swaps to send more than 1/2 of its balance of a token, or to purchase more than 1/3, so it took dozens of swaps). The attacker then executed a **minimum balance update** on the controller. Because they had purchased nearly all the UNI in the pool, UNI's balance was very low when the controller queried it, so the approximated value of the entire pool was calculated as **29,851 SUSHI (~$300k)** — despite the pool having received over a hundred million dollars of other assets. The previously purchased UNI was then used to **mint new DEFI5**, again in chunks due to per-mint limits, inflating the pool supply by orders of magnitude. Next, the attacker used the borrowed SUSHI to mint additional DEFI5 at the extremely inflated valuation caused by the minimum-balance exploit, then **burned the DEFI5 for all the underlying assets**, and repeated this a number of times. Finally they repaid the flash loans and made out with about **$11m** worth of assets. **The CC10 exploit was essentially the same**, except the initial re-index step had already been done.

**Moving forward.** The fix seems straightforward: modify the controller to remove the approximate-value function and replace it with one that takes the **combined value of the balances held by a pool in every token it owns**. Also, the fact that a re-index and a minimum-balance update could both happen in the same transaction "was — in retrospect — unsafe": there should be a **minimum wait time of at least a day or two**. Compensation was, so soon after the event, still up in the air.

---

## 2. BlockSec — "The analysis of Indexed Finance Security Incident" (rewrite)

At 02:38 (UTC+8) on **Oct 15, 2021** BlockSec's monitoring system caught suspicious flash-loan transactions; after investigation they found a **price manipulation attack** on Indexed Finance, exploiting a flawed pricing formula, for **$16 million** profit. Because existing public discussions did not fully explain the incident, BlockSec provided a comprehensive analysis.

**Addresses:** MarketCapSqrtController `0x120c6956d292b800a835cb935c9dd326bdb4e011`; DEFI5 `0xfa6de2697d59e88ed7fc4dfe5a33dac43565ea41`; CC10 `0x17ac188e09a7890a1844e5e65471fe8b0ccfadf3`. **Attack txs:** TX-I `0x44aad3b853866468161735496a5d9cc961ce5aa872924c5d78673076b1cd95aa`; TX-II `0xbde4521c5ac08d0033019993b0e7e1d29b1457e80e7743d318a3c27649ca4417`.

**Mechanism.** DEFI5 tracks the top-5 DeFi tokens by market cap (with `MarketCapSqrtController`), so it can hold more than five tokens as rankings change. To bind a new token, DEFI5's `_bind` must be called by `reindexTokens`, which only the controller's `reindexPools` can call. After binding, the pool must set a `_ready` flag — normally only set inside **`_gulp`** when the token balance is ≥ the `_minimumBalances` for that token; the initial token weight (`denorm`) is computed from that. The controller fetches token info (total supply and price) from markets and ranks by market cap, passing the top token addresses into `reindexTokens` on the pool; newly added tokens are bound **without replacing** the existing ones.

**Vulnerability.** The vulnerable code is the **`updateMinimumBalance`** function of `MarketCapSqrtController`: it sets the `minimumBalance` of a token whose `ready` is false to **1/100 of `poolValue`**, whose calculation is the key. `poolValue` is estimated from **the liquidity of a single token** (`firstToken`): using one token's liquidity to estimate the whole pool's value, while the pool's total weight and the token's `denorm` are not affected by liquidity changes — they follow market-cap data and change by at most 1% per hour. So a flash loan can instantly move one token's balance and manipulate `poolValue`, while the weights stay the same, letting the attacker manipulate `minimumBalance` of a not-yet-ready token and launch the price manipulation.

**Attack, 9 steps:**
1. Invoke `reindexPool` to bind **SUSHI** (DEFI5 previously held UNI, AAVE, COMP, SNX, CRV, MKR; SUSHI's market cap entered the top 5).
2. Flash-borrow all six tokens (UNI, AAVE, COMP, SNX, CRV, MKR) supported by `IndexPool`, via SushiSwap.
3. Swap the borrowed tokens into **UNI** via repeated `swapExactAmountIn` calls (necessary because of the `MAX_IN_RATIO` limit — at most half a token balance per swap). In this step `poolValue` becomes greatly **underestimated**, because the balance of UNI (the `firstToken`) in the pool drops a lot.
4. Modify SUSHI's `minimumBalance` by calling **`updateMinimumBalance`** — now far below its normal value, since `poolValue` was abnormal.
5. Prepare LP tokens via `joinswapExternAmountIn` (again multiple times because of `MAX_IN_RATIO`).
6. Manipulate SUSHI's weight in the DEFI5 pool by borrowing a huge amount of SUSHI, transferring it to the pool, and calling **`gulp`** to set SUSHI's `ready` to true. This sets SUSHI's initial `denorm` weight to a very high value.
7. Swap LP tokens back to underlying tokens via `exitPool` — note `exitPool` does **not** consider weights, so the underlying tokens come back in equal proportion.
8. Swap SUSHI into the pool via `joinswapExternAmountIn` to receive LP tokens; because SUSHI's weight is abnormally high, more LP tokens are received (the pool mints LP tokens based on the weight of the received token).
9. Drain the pool by calling `exitPool` with the LP tokens harvested in step 8.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-10-IndexedFinance_exp` replays the **DEFI5** leg on a mainnet fork at block **13,417,948**:

- The PoC calls the controller proxy `0xF00A38…Fcdb` → impl `0x120C6956…e011`'s re-index + `updateMinimumBalance` flow, drains the pool's UNI balance to misprice the pool, then mints/burns DEFI5 in chunks.
- Net profit logged: ≈ **191,624 UNI + 721,927 CRV + 6,366 AAVE + 5,465 COMP + 16,724 SNX + 428 MKR**; the two live attack transactions are `0x44aad3…95aa` (DEFI5) and `0xbde452…4417` (CC10), with total reported losses ranging from ~$16M (Indexed's own figure) to ~$36M across both pools.
- Registry notes: controller Solidity v0.6.12, optimizer 200 runs; live attacker `0xba5ed1488be60ba2facc6b66c6d6f0befba22ebe`; PoC harness at Foundry test address `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`.
