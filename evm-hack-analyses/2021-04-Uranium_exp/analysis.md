# 2021-04 — Uranium Finance: a single missing zero in the `K` check (100× slack in `swap()`)

**Incident summary:** Uranium Finance was a BSC AMM forked from Uniswap V2 / PancakeSwap. In its v2 migration it cut the swap fee from 0.20% to 0.16% and rescaled the fee terms in `UraniumPair.swap()` from the Uniswap magic number **1000** to **10000**: `balance0Adjusted = balance0.mul(10000).sub(amount0In.mul(16))` and the same for token 1. But the constant-product requirement on the right-hand side was left at `_reserve0.mul(_reserve1).mul(1000**2)`. The left side is therefore scaled by 10000² = 1e8 while the right side is scaled by 1000² = 1e6 — a **100× slack** in the invariant. Any swap that shrinks the pool's product by up to 100× passes the check. On **28 April 2021** an attacker sent a minimal amount of the input token to each pair and called `swap()` asking for ~98–99% of the output reserve, draining liquidity from **26 pairs** in one transaction: 34k WBNB (~$18M), 17.9M BUSD (~$17.9M), 1.8k ETH (~$4.7M), 80 BTC (~$4.3M), 5.7M USDT, 26.5k DOT, 638k ADA and 112k U92 — reported between **$50M and $57.2M** (SlowMist: $50M; Immunefi: "over $50m"; loss tallies put it at $57.2M). The v2 code had been live about ten days; the team had noticed a possible critical issue during a review of a low-level risk flagged by its auditor and had scheduled the v2.1 fix (and a liquidity migration) for that very day. Uranium's post-mortem says it had passed reviews by Defiyield, Hyperjump and BSC Gemz, none of which flagged it as critical.

| Field | Value |
|---|---|
| Date | 28 April 2021 |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **6,920,000** |
| Vulnerable contract | `UraniumPair` (e.g. WBNB/BUSD pair `0x9B9baD4c6513E0fF3fB77c739359D59601c7cAfF`) |
| Factory | `UraniumFactory` — `0xA943eA143cd7E79806d670f4a7cf08F8922a454F` |
| Attacker EOA | `0xc47bdd0a852a88a019385ea3ff57cf8de79f019d` |
| Attacker contract | `0x2b528a28451e9853f51616f3b0f6d82af8bea6ae` |
| Attack tx | `0x5a504fe72ef7fc76dfeb4d979e533af4e23fe37e90b5516186d5787893c37991` |
| Loss | ~$50M per SlowMist / "over $50m" across 26 pairs per Immunefi; loss tallies $57.2M. Registry PoC on one WBNB/BUSD pair: **8,593,840.91 BUSD + 16,217.78 WBNB** (≈$13.1M) |
| Bug class | Broken AMM invariant — mismatched scaling constants in the `K` check (100× slack) |

## Sources (analysis articles)

1. **SlowMist** — *SlowMist: Analysis of Uranium Finance's Hacked Event*, 28 April 2021 — <https://slowmist.medium.com/slowmist-analysis-of-uranium-finances-hacked-event-9c9d11af7b2b>
2. **Immunefi (Hephyrius.eth)** — *Hack Analysis: Uranium Finance, April 2021*, 16 September 2022 — <https://immunefi.com/blog/bug-fix-reviews/hack-analysis-uranium-finance-april-2021/>
3. **Uranium Finance** — *Exploit*, 28 April 2021 — <https://uraniumfinance.medium.com/exploit-d3a88921531c> (archived copy used for reading: <https://web.archive.org/web/20211021232317/https://uraniumfinance.medium.com/exploit-d3a88921531c>)

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "SlowMist: Analysis of Uranium Finance's Hacked Event" (rewrite)

According to the SlowMist Zone, the DeFi project Uranium on Binance Smart Chain was "hacked", with a loss of **50 million U.S. dollars**. The SlowMist security team intervened immediately and shared this newsletter.

### Attack analysis

The problem occurred on Uranium's **pair** contract. The `swap` function's logic follows PancakeSwap's, allowing users to borrow funds through flash loans. However, when this function checks the contract balance according to the constant-product formula, there is an **accuracy-processing error**: the balance calculated by the contract ends up **100 times larger** than the contract's actual balance. With that, if an attacker borrows via a flash loan, they need only return **1%** of the loan amount to pass the check and can steal the remaining **99%** of the balance, causing losses to the project.

### Summary

Uranium officially published a document confirming the theft and recommended users contact the project to calculate losses. SlowMist advises users to be careful with DeFi risks and to choose projects that have undergone security audits.

**Reference:** the attack transaction on BscScan — `0x5a504fe72ef7fc76dfeb4d979e533af4e23fe37e90b5516186d5787893c37991`.

---

## 2. Immunefi (Hephyrius.eth) — "Hack Analysis: Uranium Finance, April 2021" (rewrite)

### Introduction

On 28 April 2021 Uranium Finance, an AMM deployed on BNB Chain, was the victim of a "not-so-sophisticated heist": **over $50m** of tokens lost across **26 different market pairs** — one of the most devastating attacks in DeFi at the time and one of the most devastating on BNB Chain. The article identifies the root cause and builds a PoC against a fork before the fix.

### Background

Uranium is a fork of the Uniswap V2 AMM, which operates on the constant-product algorithm `K = X·Y`. Each pair keeps track of the balances of its two tokens; the algorithm guarantees that `K` does not decrease during a swap. Theoretically, a pair's two balances should be equivalent in dollar terms; when they are not, arbitrageurs trade through the imbalanced pair to restore equilibrium. In practice, pairs charge a fee (0.3% in Uniswap V2), so the practical form is `Fee = 0.997`, `K_before = X_before · Y_before`, `K_after = (Fee·X_after)(Fee·Y_after)` and `K_after >= K_before` — ensuring liquidity providers earn trading fees.

### Root cause

The deployed Uniswap V2 code is one of the most battle-tested contracts in Ethereum's history; the changes Uranium introduced therefore directly caused the attack.

Uniswap V2's check (Snippet 1):

```solidity
uint balance0Adjusted = balance0.mul(1000).sub(amount0In.mul(3));
uint balance1Adjusted = balance1.mul(1000).sub(amount1In.mul(3));
require(balance0Adjusted.mul(balance1Adjusted) >= uint(_reserve0).mul(_reserve1).mul(1000**2), 'UniswapV2: K');
```

Uranium's check (Snippet 2):

```solidity
uint balance0Adjusted = balance0.mul(10000).sub(amount0In.mul(16));
uint balance1Adjusted = balance1.mul(10000).sub(amount1In.mul(16));
require(balance0Adjusted.mul(balance1Adjusted) >= uint(_reserve0).mul(_reserve1).mul(1000**2), 'UraniumSwap: K');
```

In the original code a magic value of **1000** scales both the fee-adjusted balances and the enforcement of `K`, so every term in the check is scaled by the same factor. In Uranium's implementation the magic value for the fee calculation is **10000** instead of 1000 — which by itself is not an issue — but the `require` that follows **did not adopt the new value and still uses 1000**. Consequently the `K` after a swap is guaranteed to be **100 times larger** than the `K` before the swap even when no token balances change. A bad actor can therefore swap a minimal amount of one token for more of the other than the algorithm would have allowed under a correct implementation — in this case draining the pair's liquidity.

### Proof of concept heist

The PoC forks BNB Chain at block **6,920,000** (before the attack) using a QuickNode archive node, and targets a single Uranium pool — the **WBNB–BUSD** pair, which held over **$10m** at the forked block — rather than all 26 pairs. A repository with the complete working PoC is at `github.com/Hephyrius/Immuni-Uranium-POC`.

The stages: 1) send BNB to the attack contract; 2) wrap BNB; 3) send some WBNB to the pair contract; 4) trigger `swap()` to drain BUSD; 5) send some BUSD to the pair contract; 6) trigger `swap()` to drain WBNB.

The core helper:

```solidity
function takeFunds(address token0, address token1, uint amount) internal {
    IUniswapV2Factory factory = IUniswapV2Factory(uraniumFactory); // 0xA943eA143cd7E79806d670f4a7cf08F8922a454F
    IUniswapV2Pair pair = IUniswapV2Pair(factory.getPair(address(token1), address(token0)));
    IERC20(token0).transfer(address(pair), amount);
    uint amountOut = (IERC20(token1).balanceOf(address(pair)) * 99) / 100;
    pair.swap(
        pair.token0() == address(token1) ? amountOut : 0,
        pair.token0() == address(token1) ? 0 : amountOut,
        address(this),
        new bytes(0)
    );
}
```

The function takes a deposit token, a token to steal and an amount; it looks up the pair via the factory, transfers the input, computes **99% of the pair's balance of the output token**, and calls `swap()`. Because the input has already been sent, the `X` balance is amplified, letting the call pass the broken `K` invariant; without sending anything the call may fail. `startAttack()` then runs `wrap(); takeFunds(wbnb, busd, 1 ether); takeFunds(busd, wbnb, 1 ether);` — from the article: after the first call the contract has **$8m in BUSD**, and after the second another **$8m in BNB**, "over $16m in illicit profit" from that pair, in under 50 lines of Solidity. The conclusion: the exploit shows how valuable a single check is, and how devastating a single line is if implemented incorrectly; the reader is invited to extend the PoC to all pairs.

---

## 3. Uranium Finance — "Exploit" (rewrite)

The team begins by accepting responsibility — the post-mortem "may sound like excuses but they are not, responsibility lies with us" — and says it is sharing as much detail as it can publicly and with Binance representatives, prioritising fund recovery. In relaunching after an earlier exploit (of the reward system, unrelated to the LP exploit), Uranium had implemented a multi-tier audit system and testnet trials: private peer review by **Defiyield.info**, code review by **Hyperjump**, and a full audit by **BSC Gemz**. None of these audits picked the flaw up as a critical vulnerability, though BSC Gemz did highlight an associated low-level risk. The code base was available to all of them and on GitHub and BscScan.

While reviewing the low-level risks identified by BSC Gemz, the dev team became concerned that a potential critical exploit existed, although the code had run unattacked for about **10 days** and accumulated over **80m in TVL**.

The exploit was made possible because, during the update of the code base for **V2**, swap fees were changed from **0.20% to 0.16%**, producing an unintended calculation affecting permitted swap fees. The change adapted the sanity checks of the balances, but **one line wrongly stayed unchanged**, opening the possibility of an attacker draining reserves: "Literally a single 0 on a single line."

What followed happened over a **5–6 hour period**. The options were: bring in more help; attempt a white-hat attack to secure the funds; or try to mitigate. Bringing in more help was attempted — secure contact with BSC was tried without success in a very short window, and every additional party introduced would be less trusted and would expand the universe of people who might exploit an, as yet, unidentified bug. A **white-hat attack** (draining the funds themselves and returning them after the fix) was given serious consideration, but the team did not have confidence it could execute the exploit simultaneously across all pools without being front-run; any failed attempt would lead to a certain successful exploit by an experienced hacker minutes later. They chose to **mitigate**: an announced set of actions to push and force as much liquidity out of the LPs as possible (a forced migration) without identifying the problem — the largest challenge being the unavoidable **24-hour timelock**. They wrapped these circumstances within larger project plans to misdirect, in the hope that the exploit had not been identified.

It turned out to be irrelevant: hours before the new v2.1 code was pushed or any announcements were made, the exploiter had already set the groundwork, including initialising a wallet and deploying contracts. The team is not sure whether this resulted from a leak by someone on the team, by an authorised third party that reviewed the code base, or from a developer randomly finding the flaw; it mentions suspiciously timed "whale" sell-offs, calling them suspicions and saying they were transmitted to Binance.

Afterwards, the team ran a public campaign to get the attention of Binance and **AnySwap**. The BSC "walled garden" makes moving funds out difficult, but AnySwap's prior policy of not automatically transferring amounts above 1m seems to have changed — providing an off-ramp for roughly **15m** of funds. A Telegram group was formed to coordinate with authorities in all jurisdictions. The team concludes by saying two wallets holding **$41m** of BNB, BUSD and USDT are still on BSC under surveillance, and that there will be **no v3**: "that is where Uranium ends."

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-04-Uranium_exp` reproduces the attack on a BSC fork at block **6,920,000** (the vulnerable source is `UraniumPair.sol`, Solidity v0.5.16, optimizer 999999 runs) against the **WBNB/BUSD pair** `0x9B9baD4c6513E0fF3fB77c739359D59601c7cAfF`:

| Step | WBNB reserve | BUSD reserve | Effect |
|---|---:|---:|---|
| Initial | 16,380.6 | 8,680,647.4 | honest pool |
| Wrap 1 BNB → 1 WBNB, transfer 1 WBNB to the pair | 16,380.6 | 8,680,647.4 | input deposited |
| `swap(0, 8,593,840.91 BUSD)` | 16,381.6 | 86,806.47 | `K` check passes despite the product collapsing ~99× |
| Transfer 1 BUSD to the pair, `swap(16,217.78 WBNB)` | 163.82 | 86,807.47 | pool drained of ~99% of both reserves |

Why the check passes: after the first swap `balance0 = 16,381.6` WBNB, `balance1 = 86,806.47` BUSD; the LHS `balance0·10000 · balance1·10000 ≈ 1.422e18`, while the RHS `_reserve0·_reserve1·1e6 ≈ 1.422e17`. LHS ≥ RHS holds with a **full order of magnitude** to spare because the LHS is scaled 100× more than the RHS. A correct check (`·10000**2` = 1e8 on the RHS) would have demanded LHS ≥ 1.42e19 and reverted with `UraniumSwap: K`.

Final balances logged by the test: **BUSD `8,593,839,914,617,657,945,464,294` wei = 8,593,839.91 BUSD** and **WBNB `16,217,779,701,592,608,421,862` wei = 16,217.78 WBNB**, net of a 1 WBNB + 1 BUSD input — roughly **$13.1M** from this single pair at April 2021 prices, against a protocol-wide total reported between $50M and $57.2M.
