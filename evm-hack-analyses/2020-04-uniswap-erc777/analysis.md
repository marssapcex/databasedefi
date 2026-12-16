# 2020-04 — Uniswap V1 imBTC exchange reentrancy via ERC777 `tokensToSend`

**Incident summary:** Uniswap V1's exchange contract for imBTC is a Vyper contract. In `tokenToEthInput()` it computes the ETH payout from the pool's current token and ETH reserves, **sends the ETH to the seller first** (`send(recipient, wei_bought)`), and only **afterwards** pulls the seller's tokens in with `assert self.token.transferFrom(buyer, self, tokens_sold)`. For a plain ERC20 this order is harmless, because `transferFrom` cannot call back into anyone. imBTC, however, is an **ERC777** token: its `transferFrom` invokes the sender's `tokensToSend` hook *before* moving any balance. By registering itself as its own `ERC777TokensSender` in the ERC1820 registry, the attacker-registered contract gets control back after the first sell has already paid out ETH but before the pool's imBTC reserve has grown — and re-enters `tokenToEthSwapInput()`, where the second sale is priced against the identical, stale reserve. The attacker therefore sold the same tokens twice at the price of a "first sale", draining the ETH side of the pool. This was the first half of the 18 April 2020 imBTC incident; the Lendf.Me hack followed ~24 hours later.

| Field | Value |
|---|---|
| Date | 18 April 2020 (campaign began 12:58:19 AM UTC per PeckShield); block 9,894,153 in the registry's fork |
| Chain / block | Ethereum mainnet; registry PoC forks at block **9,894,153** |
| Vulnerable contract | Uniswap V1 exchange for imBTC (Vyper) — `0xFFcf45b540e6C9F094Ae656D2e34aD11cdfdb187` |
| Enabling token | imBTC (ERC777) — `0x3212b29E33587A00FB1C83346f5dBFA69A458923` |
| ERC1820 registry | `0x1820a4B7618BdE71Dce8cdc73aAB6C95905faD24` |
| Reference attack tx | `0x32c83905db61047834f29385ff8ce8cb6f3d24f97e24e6101d8301619efee96e` |
| Another tx cited by PeckShield | `0x9cb1d93d6859883361e8c2f9941f13d6156a1e8daa0ebe801b5d0b5a612723c1` |
| Loss | PeckShield puts the Uniswap leg at about **1,278 ETH**; ConsenSys Diligence's checklist references "about $300k" |
| Bug class | Reentrancy through ERC777 transfer hook + check-effects-interactions violation (ETH paid before reserve update) |

## Sources (analysis articles)

1. **SlowMist** — *SlowMist: Detailed Explanation of Uniswap's ERC777 Re-entry Risk (Released in 2020)* — <https://slowmist.medium.com/detailed-explanation-of-uniswaps-erc777-re-entry-risk-8fa5b3738e08> (mirror used for reading: <https://blog.blockmagnates.com/detailed-explanation-of-uniswaps-erc777-re-entry-risk-8fa5b3738e08>)
2. **OpenZeppelin** — Martin Abbatemarco (tinchoabbate), *Exploiting Uniswap: from reentrancy to actual profit*, 28 July 2019 — <https://blog.openzeppelin.com/exploiting-uniswap-from-reentrancy-to-actual-profit/> (archived copy used for reading: <https://web.archive.org/web/20210129072412/https://blog.openzeppelin.com/exploiting-uniswap-from-reentrancy-to-actual-profit/>)
3. **Consensys Diligence** — Sergii Kravchenko, *Uniswap audit*, 19 April 2019 — <https://medium.com/consensys-diligence/uniswap-audit-b90335ac007> (full report: <https://github.com/ConsenSys/Uniswap-audit-report-2018-12>)

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text. A fourth reference used for context is Consensys Diligence's *Token Interaction Checklist* (Shayan Eskandari, 16 November 2020, <https://consensys.io/diligence/blog/2020/11/token-interaction-checklist>), summarised in the addendum.

---

## 1. SlowMist — "Detailed Explanation of Uniswap's ERC777 Re-entry Risk" (rewrite)

### Background

On 18 April 2020 Tokenlon announced the suspension of imBTC transfers after discovering that an attacker had used the ERC777 reentry vulnerability in a Uniswap liquidity contract to arbitrage the ETH–imBTC pool cyclically. The vulnerability was a known one in Uniswap V1: it was first found by Consensys in April 2019 — at the time Consensys only identified the risk, and had not found a token that could be used this way. After imBTC was listed on Uniswap, the fact that imBTC is implemented on top of ERC777 allowed an attacker to combine ERC777's features with the problems in Uniswap's code and arbitrage through reentrancy.

### Pre-knowledge: ERC777

ERC777 is an Ethereum token standard, an improved version of ERC20. Its main improvements:

1. Sending tokens uses the same concept as sending ether: `send(dest, value, data)`.
2. Both contracts and ordinary addresses can control and refuse which tokens they send by registering a `tokensToSend` hook function (refusing to send is done by reverting in the hook).
3. Both contracts and normal addresses can control and refuse which tokens they receive via the `tokensReceived` hook (again, by reverting).
4. `tokensReceived` can send tokens and notify the contract to accept them in one transaction, unlike ERC20 which requires two calls (approve/transferFrom).
5. Holders can "authorise" and "revoke" operators (operators can send tokens on behalf of the holder); operators are usually (decentralised) exchanges, check processors or automated payment systems.
6. Each token transaction carries `data` and `operatorData` fields, which can carry data from holders and operators respectively.
7. A proxy contract implementing `tokensReceived` can be deployed to be compatible with addresses that don't implement the function.

Point 2 is the crucial one. By the ERC777 definition, tokens following the standard will try to call the token sender's `tokensToSend` function on every transfer; token holders can register their own contracts in the ERC1820 registration contract and handle some steps of the transfer process by defining operations in that hook, e.g. rejecting the token send or other operations.

### Detailed analysis

SlowMist examined the attacker's transaction `0x32c83905db61047834f29385ff8ce8cb6f3d24f97e24e6101d8301619efee96e` on Etherscan. In it the attacker transferred imBTC to the Uniswap contract twice, for the same amount of **0.00823084** each time, and received two ETH payouts from Uniswap.

Tracing through bloxy.info: the attacker first exchanged some imBTC to Uniswap via `ethToTokenSwapInput`, then exchanged imBTC for ETH for the first time via `tokenToEthSwapInput`. Uniswap first transferred the ETH to the attacker and then called imBTC's `transferFrom`. Because imBTC is ERC777, calling `transferFrom` makes imBTC call the attacker's `tokensToSend` function; inside `tokensToSend` the attacker exchanged imBTC for ETH a second time, and then the process ended.

### The Uniswap code

`ethToTokenSwapInput()` calls `ethToTokenInput()`, which first obtains the amount of tokens exchanged via `getInputPrice`, then sends the ETH to the user via `send`, and finally transfers tokens into the contract via `transferFrom`. In `getInputPrice`:

```
input_amount_with_fee = input_amount * 997
numerator   = input_amount_with_fee * output_reserve
denominator = (input_reserve * 1000) + input_amount_with_fee
return numerator / denominator
```

In a normal imBTC→ETH exchange the imBTC reserve that acts as the denominator grows after the exchange, and the ETH reserve (which acts as the numerator) shrinks.

But with the attacker's method: on the first sell, Uniswap sends ETH to the attacker first, so the ETH reserve decreases — and then Uniswap calls `transferFrom`, at which point the attacker's imBTC has **not yet been deducted**. When the attacker calls `ethToTokenSwapInput` a second time inside `transferFrom`, the `getInputPrice` calculation sees only that the ETH reserve has decreased — the imBTC reserve has not increased. Compared with a normal exchange, the second reentrant trade has a changed numerator but an unchanged denominator, so it yields a small profit. Repeating this with the same amount of imBTC obtains more ETH than it should, and the Uniswap business operator loses out.

### Defence

1. Add OpenZeppelin's `ReentrancyGuard` to Uniswap's `tokenToEthSwapInput` to prevent reentrancy.
2. When performing token exchanges, deduct the user's tokens first and send ETH to the user afterwards.

SlowMist's general recommendations: add a lock mechanism to key business methods (e.g. OpenZeppelin's `ReentrancyGuard`), and change state/local variables before calling outside.

---

## 2. OpenZeppelin — "Exploiting Uniswap: from reentrancy to actual profit" (rewrite)

### Preamble

OpenZeppelin's security researchers (Martin Abbatemarco) set out looking for free Unisocks — a token whose price was governed by Uniswap, "a set of smart contracts coded in Vyper". They never got the socks, but they learned *how to exploit and profit from any Uniswap exchange that uses an ERC777 token*, and published a working proof-of-concept.

They add a disclaimer: the attack is a proof-of-concept against an already **public, disclosed** and **acknowledged** vulnerability in Uniswap related to reentrancy attacks. The first-ever attack vector on Uniswap using an ERC777 was discovered and reported by ConsenSys Diligence, to whom they give credit.

### Quick intro to Uniswap

Uniswap is an open-source protocol to exchange tokens on Ethereum with a separate exchange contract per token. It was designed for ERC20 tokens, but token listing is open and free, so nothing prevents registering an exchange for an ERC20-compliant token with extended functionality.

Liquidity plays a fundamental role: the price at which assets are exchanged depends on the relative size of the Ether and token reserves, and on how an incoming trade shifts their ratio. Selling tokens increases the token reserve and decreases the Ether reserve; as the ratio changes, the next token sale pays less ETH for the same amount of tokens.

### Exchanging tokens for ETH in Uniswap

Alice has tokens she wants to sell for Ether and calls `tokenToEthSwapInput` (having previously approved the tokens), stating the amount she is willing to sell. This calls the private `tokenToEthInput` which:

1. **Calculates** the exact exchange rate (via `getInputPrice`),
2. **Sends** Alice the corresponding Ether,
3. **Transfers** Alice's tokens to the exchange.

**The steps are in that order.** That order matters.

### Uniswap + ERC777

Assume the token traded is an ERC20-compliant ERC777, and Alice acts through a malicious contract rather than an EOA. The one fundamental ERC777 feature to know is the **ERC777 hooks**: in any token transfer, an ERC777 contract will (1) call the sender of the tokens (Alice), (2) execute the transfer (swap balances and reduce allowances where appropriate), and (3) call the recipient of tokens. (For `transferFrom`, the recipient is not called if not registered in the ERC1820 registry.)

Because the sender hook runs *before* the actual transfer of tokens, the sender (Alice's contract) gets called and can execute code. So Uniswap's `tokenToEthInput` actually:

1. **Calculates** the exchange rate,
2. **Sends** Alice's contract the corresponding Ether, reducing the exchange's ETH reserves,
3. **Calls** Alice's contract (the ERC777 sender hook),
4. **Transfers** Alice's tokens to the exchange, increasing the exchange's token reserves.

At step (3) Alice has total control, and at that moment the exchange's **ETH reserves have already decreased** while the **token reserves have not yet increased**.

### Reentrant microtrading

Alice can use the callback to **reenter** the exchange by calling `tokenToEthSwapInput` again. In the second sale the ETH reserves are lower but the token reserves are the same, so the second batch of tokens is exchanged for a little more ETH than it should be. Under normal operation the reserve of tokens would go up and the reserve of Ether down after each sale, so the ETH paid must fall after every round — but by reentering, Alice effectively prevents the token reserve from increasing, turning the denominator of the pricing formula into a constant while the numerator (ETH reserve) shrinks. The more iterations, the better. OpenZeppelin dubbed this the **"reentrant microtrading" attack**.

They modelled three scenarios, all starting with a pool of 30 ETH and 5,000 tokens. With a fixed number of sales of 350 tokens each:

- 20 reentrant sales: the microtrading strategy (red) makes ~**22.192 ETH**, versus ~**17.44 ETH** for selling the 7,000 tokens in 20 external `tokenToEthSwapInput` calls (blue).
- 35 calls: legitimate trading makes ~**17.418 ETH**, while microtrading yields ~**22.324 ETH**.
- Across the scenarios, the attacker is able to **increase profits by more than 27%**.

The dotted blue curve for multiple external sales is not constant — it has a slight negative slope, i.e. repeated external sales are less and less profitable — while the reentrant strategy shows a substantial profit difference as the number of calls grows.

The full working exploit is published at `github.com/openzeppelin/exploit-uniswap` (`contracts/Attacker.sol`, `test/uniswap.exploit.js`, and CSV results in `results/`).

---

## 3. Consensys Diligence — "Uniswap audit" (rewrite)

### Summary

Consensys Diligence announced completion of an audit of Uniswap — to their knowledge the first audit of a major smart-contract system written in Vyper (they note later in an update that they no longer recommend Vyper at that time). They found the code base high quality, thoroughly commented, and Vyper highly auditable. The complete audit report is at `github.com/ConsenSys/Uniswap-audit-report-2018-12`.

The post describes an important, previously undocumented **"trust issue"**: certain apparently benign token implementations, created without malicious intent, could enable a reentrancy attack resulting in theft of all the ETH and token liquidity **in the Uniswap exchange contract associated with that specific token**. There is no known risk to liquidity in other token exchanges.

### Description of the issue

The condition to enable the attack is simple: **the token makes an external call inside `transferFrom` to an attacker-controlled address**. This is uncommon but completely compatible with the ERC20 standard. In practice it is most likely in a Security Token that calls a "controller" or similar 3rd party. The greatest danger is a call made to the sender (i.e. `_from` in `transferFrom(_from, _to, _value)`).

Their example token calls `TokenSender(_from).tokensSent(_to, _value)` inside `transferFrom`. That lets an attacker reenter the Uniswap exchange and do another trade before `transferFrom` returns. Diligence notes the case where reentrancy is made **after** the token balances are updated — and adds that if reentrancy is made **before** the balances are updated (e.g. an ERC-777 token), the stealing algorithm is even easier and requires less funds to steal the pool.

### Description of the attack

In Uniswap's `tokenToTokenInput`, an attacker can reenter on `assert self.token.transferFrom(buyer, self, tokens_sold)` and make an additional trade before the first trade finishes (the ETH from the initial trade is still to be sent on the next line).

Their worked example (ignoring fees and gas):

1. Take an exchange with a token of equal value to ETH and equally large pools (100 tokens, 100 ETH).
2. The attacker creates an Exchange for their own token (the second exchange in `tokenToToken()` transfers) that will receive ETH from the first exchange.
3. Using `tokenToTokenInput()`, the attacker can buy 50 ETH for 100 tokens.
4. The new pool should be (200 tokens, 50 ETH), but because the attacker reenters on the `transferFrom` before the ETH is transferred, it is still (200 tokens, 100 ETH); 50 ETH is to be transferred to the second exchange later.
5. While reentering, the attacker buys 49.9999 ETH for about 200 tokens using `tokenToEthSwapInput`.
6. The pool should then look like (400 tokens, 0.0001 ETH).
7. Now the attacker buys almost all the tokens for a very small amount of ETH — e.g. 399.6 tokens for less than 0.1 ETH — leaving the pool at (0.4 tokens, 0.1 ETH).

### How did this happen?

The `X * Y = invariant` principle must hold before and after every trade and must only change when adding/removing liquidity. Because within the reentrancy transaction the last 50 ETH will be transferred only afterwards, draining ETH to almost 0 does not cost an infinite amount of tokens: the attacker can drain to 50.0001 and then the 50 ETH arrives as part of the initial transaction; with the ETH near zero, the attacker makes a trade and receives almost all tokens in the pool.

### What types of tokens enable this attack?

Two reentrancy scenarios:

1. If the external call is made in `transfer` to the **recipient** (or an attacker-controlled account) **before** balances are updated.
2. If the external call is made in `transferFrom` to the token **spender** (or an attacker-controlled account) **before or after** the balances are updated. (`transferFrom` is always called with the exchange as recipient, so a callback to a recipient — common in ERC20 extensions — is not dangerous.)

The second is observable in several places:

- **Every ERC-777 token** should have a callback to the **spender before** balances change and to the recipient after. That allows anyone to make a malicious reentrancy into an exchange contract holding an ERC-777 token.
- **Regulated/controlled tokens** typically call a controller for additional validation before (or rarely after) every transaction (KYC, regulatory requirements). A malicious controller contract could be used; and this also gives an attacker an extra incentive to obtain the owner's private keys.

### Investigation

Diligence ran automated analysis with the eveem.org API to identify all tokens exchangeable in Uniswap whose `transferFrom` function contains a CALL opcode (CSV list: `gist.github.com/maurelian/5e8fa37f29978aaaa7b3ff955de29665`), then manually reviewed them. They found no token with a worthy liquidity pool that would allow the attack (as with ERC-777), but did find multiple exchanges with regulated/controllable tokens. Note that Uniswap also allows users to specify their own exchange contracts generated outside the Uniswap factory, which were not investigated.

### Remediation

**Add a mutex to all trading functions to prevent reentrancy.** That slightly increases gas cost but makes the system more secure toward tokens with more complex structure.

---

## Addendum — Consensys Diligence, "Token Interaction Checklist" (16 November 2020)

Shayan Eskandari's checklist (published after the April 2020 incidents) uses two of the 2020 hacks as case studies for "non-standard token" risk:

- **June 2020 — Balancer**: two pools were drained because the contained tokens were *deflationary* — the affected pools held **STA** and **STONK**, which burn a portion of tokens on every transfer. The attacker traded until the deflationary balance was small enough that the pricing formula set an enormously high price per token, then traded cheaply for other assets. Balancer kept internal accounting for balances, assuming tokens behaved as expected.
- **Earlier in 2020 — Uniswap ERC-777**: "a vulnerability was exploited on an ERC-777 Uniswap pool. This attack leveraged the ability of ERC-777 tokens to execute arbitrary code to perform a reentrancy attack. As a result, the liquidity pool was drained of about **$300k**."

The checklist notes that both exploits occurred in liquidity pools because composability is correlated with attack surface, and that outside liquidity pools these standards are relatively safe if developers think about token behaviours. It also tabulates ERC20 gotchas (approve double-withdrawal front-running, `decimals()` above 18, unprotected `transferFrom` — citing the Bancor Network 2020 hack, unchecked return values, etc.) and recommends that anyone handling user-supplied tokens check each feature against known vulnerabilities.

---

## Addendum — the registry reproduction in numbers

The registry entry `2020-04-uniswap-erc777` reproduces the attack on a mainnet fork at block **9,894,153**:

- The exchange holds about **2,789,464 imBTC** and **2.6894 ETH** in reserves at the fork block.
- The PoC begins with **1 ETH** of working capital; it buys imBTC via `ethToTokenSwapInput`, then executes two `tokenToEthSwapInput` sells of **823,084** imBTC units each (the second from inside the ERC777 `tokensToSend` hook). The two sells return **0.61134 ETH** and **0.47238 ETH** respectively, both priced against the pre-first-sale imBTC reserve.
- The transaction ends with **+0.0837168576630010 ETH** of profit on the 1 ETH capital — the same per-loop rate that, repeated across the 18 April 2020 campaign, took ~**1,278 ETH** out of the pool.
