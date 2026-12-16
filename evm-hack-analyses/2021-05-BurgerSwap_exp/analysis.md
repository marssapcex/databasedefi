# 2021-05 — BurgerSwap (Demax): re-entrant swap, the same reserves counted twice

**Incident summary:** BurgerSwap's `DemaxPlatform` router performs multi-hop swaps itself: for a path `token → token → token` it reads a quote for each hop, then executes the swaps one after another, and the second hop is priced from reserves that were calculated **before** the first hop updated them. The attacker exploited this with a **non-standard BEP-20 "fake coin"** whose `transfer` re-enters the router, calling `_update()` / the next swap while the earlier quote is still cached. Concretely: flash-borrow ~6,047 WBNB from a PancakeSwap WBNB/USDT pair, swap 6,029 WBNB for 92,677 BURGER on BurgerSwap, create a `BURGER/Fake` pair and add 100 fake tokens + 45,316.6 BURGER as liquidity, then route `100 FAKE → 45,316.6 WBNB` **while the fake token's transfer hook re-enters** and executes a `BURGER → WBNB` swap against the **same, not-yet-updated reserves**, netting 45,453 BURGER → 4,478.6 WBNB a second time. In total 8,800 WBNB came out of the two steps; 493 WBNB was swapped back to 108,700 BURGER to repay the flash loan. BurgerSwap reported **$7.2M stolen in 14 transactions** across BURGER, xBURGER, WBNB, USDT, BUSD, ETH and ROCKS; an independent observation (FrankResearcher) noted that the pair also appeared to lack the Uniswap `x·y ≥ k` check entirely, which would let any swap pass regardless of output size. The registry reproduction of the WBNB leg keeps **≈2,398.13 WBNB and 110,564.05 BURGER** net after repaying a 6,065 WBNB flash loan.

| Field | Value |
|---|---|
| Date | 28 May 2021 (attack around 3 am UTC+8 on the 28th; tx block 7,781,159) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,781,159** |
| Vulnerable contract | `DemaxPlatform` (BurgerSwap router) — `0xBf6527834dBB89cdC97A79FCD62E6c08B19F8ec0` (Solidity v0.6.6, optimizer 200 runs) |
| Victim pool | BURGER/WBNB Demax pair — `0x7ac55ac530f2C29659573Bde0700c6758D69e677` (token0 = BURGER, token1 = WBNB) |
| Flash-loan source | PancakeSwap USDT/WBNB pair — `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` |
| Attacker EOA | `0x6c9f2b95ca3432e5ec5bcd9c19de0636a23a4994` |
| Attacker contract | `0xae0f538409063e66ff0e382113cb1a051fc069cd` |
| Attack tx | `0xac8a739c1f668b13d065d56a03c37a686e0aa1c9339e79fcbc5a2d0a6311e333` |
| Loss | $7.2M in 14 transactions per BurgerSwap (432k BURGER, 142k xBURGER, 4.4k WBNB, 1.4M USDT, 22k BUSD, 2.5 ETH, 95k ROCKS); registry tx nets 110,564 BURGER + 2,398 WBNB (~$3.2M) |
| Bug class | Cross-function re-entrancy / stale cached quote in a multi-hop router; missing `K` check on the pair |

## Sources (analysis articles)

1. **PeckShield** — *Brief Analysis of BurgerSwap Lightning Loan Attack: The logic behind the DeFi protocol is more important than the code*, 29 May 2021 (reprint) — <https://blockcast.cc/peckshield-brief-analysis-of-burgerswap-lightning-loan-attack-the-logic-behind-the-defi-protocol-is-more-important-than-the-code/>
2. **BurgerSwap team** — *Go Forward Plan — $cBURGER* (attack recap and compensation plan) — <https://medium.com/burgerswapblog/go-forward-plan-cburger-d522219affae>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "Brief Analysis of BurgerSwap Lightning Loan Attack" (rewrite)

### Context

2021 pushed DeFi into another boom on BSC. Total value locked across DeFi hit $130 billion at one point, protocols sprouted everywhere, and then — with Bitcoin's price falling and security incidents piling up — TVL started to decline. BSC's early advantages (fixed, low fees and a developer-friendly environment) attracted a wave of "Uniswap challengers": AMMs that, in PeckShield's assessment, are mostly simple forks.

On 28 May the first autonomous-governance AMM on BSC, **BurgerSwap**, and the DEX **JulSwap** were hit by flash-loan attacks one after another. Both projects forked Uniswap, but in PeckShield's words they do not appear to fully understand the logic behind it. "If you do not fully understand the mathematics behind Uniswap, why imitate it?" The result was visible quickly: BurgerSwap lost **$7 million** and **$JULB fell by more than 95%** in a short time.

### How BurgerSwap was attacked

PeckShield's team located the attack quickly. The reason for the flash-loan attack was that the attacker used a **re-entrancy attack to call the `_update()` function before the contract normally began its second deposit**, and first exchanged 45,453 BURGER.

PeckShield's summary of the attack flow:

- The attacker borrowed **6,047.13 WBNB** as a flash loan from the PancakeSwap WBNB–BUSDT pool.
- In BurgerSwap, called `DemaxPlatform.swapExactTokensForTokens()` to convert **6,029 WBNB into 92,677 BURGER**.
- Created a counterfeit **BURGER–Fake LP** on the BurgerSwap platform, issuing 100 counterfeit tokens and **45,316.6 BURGER**.
- Exchanged the **100 counterfeit tokens for 45,316.6 WBNB**.
- In this step the attacker attacked the contract through re-entrancy and made **another exchange: 45,453 BURGER for 4,478.6 WBNB**.
- The attacker obtained a total of **8,800 WBNB** from the two steps. Then the attacker exchanged **493 WBNB for 108,700 BURGER** on BurgerSwap and returned the flash loan to complete the attack.

### Closing

PeckShield closes with a jab — "the excellent imitate, the great plagiarize" — and a reminder: for BurgerSwap, JulSwap and other forks of Uniswap it is too early to talk about surpassing Uniswap. Fork-based protocols must self-check their code, eliminate similar vulnerabilities, or seek professional audit help, because "attacker is watching you".

---

## 2. BurgerSwap team — "Go Forward Plan — $cBURGER" (rewrite)

### The attack, in the team's words

BurgerCities/BurgerSwap's recap: at around 7 pm on 27 May (UTC) — reported elsewhere as ~3 am UTC+8 on 28 May — BurgerSwap on BSC was hit by a flash-loan attack; **$7.2M was stolen in 14 transactions**. The core of the attack: "Hackers created their own Fake Coin (non-standard BEP-20 tokens) and formed a new trading pair with $BURGER; by adjusting the routing, the attacker created $BURGER → Fake Coin → $WBNB routing; through the $BURGER → Fake Coin trading pair, the attacker re-entered BurgerSwap through Fake Coin & manipulated the number of reserve0 and reserve1 in the pair's contract, causing the price to change. Then they re-entered the transaction again and traded back the WBNB to obtain the extra amount of WBNB inputted."

Using WBNB as the example:

1. The attacker flash-swapped **6,000 WBNB ($2M)** from PancakeSwap.
2. Swapped almost all WBNB into **92,000 BURGER** on BurgerSwap.
3. Created a pair with a fake token on BurgerSwap and added **100 fake tokens and 45k BURGER** to the pool.
4. Swapped the **100 fake tokens for 4,400 WBNB** through the pool.
5. Because of re-entrancy during the transfer of the fake token, the attacker did **another swap of 45k BURGER for 4.4k WBNB**.
6. In total the attacker received **8,800 WBNB** in the two steps.
7. Swapped **493 WBNB for about 107,000–108,700 BURGER** on BurgerSwap.
8. Repaid the flash swap.

The assets taken across the campaign were listed as: **4.4k WBNB ($1.6M), 22k BUSD, 2.5 ETH, 1.4M USDT, 432k BURGER ($3.2M), 142k xBURGER ($1M) and 95k ROCKS**.

### Compensation

The team says compensations for affected users will be released over 90 days, linearly; holders stake `$cBURGER` into the `$cBURGER` Compensation Pool to claim. (An independent researcher, Igor Igamberdiev, summarised the exploit as: the attacker could re-enter and perform a second swap before the reserves used to calculate swap amounts were updated.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-BurgerSwap_exp` replays the WBNB leg on a fork at block **7,781,159**:

- The PoC takes a **6,065 WBNB** flash loan from the PancakeSwap USDT/WBNB pair, swaps it through `DemaxPlatform.swapExactTokensForTokens` into ~92k BURGER, creates a `FAKE` token and a `FAKE/BURGER` pair, adds 100 FAKE + ~45,452 BURGER, and routes a swap `1 FAKE → 45,452 BURGER → 4,478 WBNB` — because the router's multi-hop quote was computed **before** the inner swap, the second hop pays the same price again, with no slippage. After the loop, **110,564.05 BURGER** and **≈2,398.13 WBNB** remain in the attacker's hands net of the flash-loan repayment.
- Registry notes: the vulnerable `DemaxPlatform` is Solidity v0.6.6 (optimizer 200 runs); the pair involved is `0x7ac55ac530f2C29659573Bde0700c6758D69e677`; attacker EOA `0x6c9f2b95ca3432e5ec5bcd9c19de0636a23a4994`, exploit contract `0xae0f538409063e66ff0e382113cb1a051fc069cd`.
- BurgerSwap's own statement puts the whole campaign at $7.2M over 14 transactions; the figure $3.2M for the BURGER portion matches the PoC's ~110.5k BURGER at the time's prices.
