# 2020-04 — Lendf.Me `supply()`/`withdraw()` reentrancy via imBTC (ERC777) callback

**Incident summary:** Lendf.Me is the lending protocol of the dForce network — a fork of Compound v1 whose `MoneyMarket` contract tracks every supplier's balance in `supplyBalances[user][asset].principal`. Both `supply()` and `withdraw()` perform the external ERC20 transfer **before** writing the updated principal to storage: `supply()` calls `doTransferIn()` at line 1579 and only writes `balance.principal` at line 1595; `withdraw()` calls `doTransferOut()` at line 1735 and writes `supplyBalance.principal` at line 1751. That ordering is harmless with a plain ERC20, but imBTC (The Tokenized Bitcoin) is an **ERC777** token, and ERC777 calls the sender's `tokensToSend` hook *before* moving balances. By registering itself as its own `ERC777TokensSender` implementer in the ERC1820 registry, the attacker got a callback in the middle of `supply()`; from inside the hook it called `withdraw()`, and when the outer `supply()` resumed it overwrote the post-withdrawal principal with a stale, pre-withdrawal value — so the withdrawal was erased from the books while the tokens were already gone. Repeating this inflated the attacker's imBTC collateral record, which let them borrow every supported asset out of the protocol. Roughly **$25 million** — essentially the entire Lendf.Me TVL — was drained within hours.

| Field | Value |
|---|---|
| Date | 19 April 2020, 12:58:43 AM UTC (the sibling Uniswap incident began 18 April 2020, 12:58:19 AM UTC) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **9,899,725** |
| Vulnerable contract | `MoneyMarket` (Lendf.Me, dForce's Compound v1 fork) — `0x0eEe3E3828A45f7601D5F54bF49bB01d1A9dF5ea` |
| Enabling token | imBTC (ERC777) — `0x3212b29E33587A00FB1C83346f5dBFA69A458923` |
| ERC1820 registry | `0x1820a4B7618BdE71Dce8cdc73aAB6C95905faD24` |
| Attacker EOA | `0xA9BF70A420d364e923C74448D9D817d3F2A77822` |
| Attacker contract | `0x538359785a8d5ab1a741a0ba94f26a800759d91d` |
| Example attack tx | `0xae7d664bdfcc54220df4f18d339005c6faf6e62c9ca79c56387bc0389274363b` |
| Loss | `$25,236,849.44` per PeckShield's tally; `$24,696,616` per SlowMist's AML figures |
| Bug class | Cross-function reentrancy (checks-effects-interactions violation) via ERC777 `tokensToSend` |

## Sources (analysis articles)

1. **PeckShield** — *Uniswap/Lendf.Me Hacks: Root Cause and Loss Analysis*, 19 April 2020 — <https://peckshield.medium.com/uniswap-lendf-me-hacks-root-cause-and-loss-analysis-50f3263dcc09>
2. **SlowMist** — *SlowMist: Details of Lendf.Me Reentrancy Attack*, 19 April 2020 — <https://slowmist.medium.com/slowmist-details-of-lendf-me-reentrancy-attack-3e168ab5f2b1>
3. **dForce — Mindao YANG** — *A Summary of the Attack on Lendf.Me on April 19, 2020*, 19 April 2020 — <https://medium.com/dforcenet/a-summary-of-the-attack-on-lendf-me-on-april-19-2020-e2f1c5d96640>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "Uniswap/Lendf.Me Hacks: Root Cause and Loss Analysis" (rewrite)

### Context

At 12:58:19 AM UTC on 18 April 2020 a hacker attacked the DeFi platform Uniswap using a reentrancy vulnerability. About 24 hours later, at 12:58:43 AM UTC on 19 April 2020, a similar hack hit Lendf.Me.

PeckShield's view is that the common logic behind both incidents is the incompatibility between ERC777 and these DeFi smart contracts, which the attacker misused to hijack an ordinary transaction and perform additional, illicit operations inside it. In the Uniswap case the attacker used the vulnerability to drain the ETH–imBTC liquidity pool of about **1,278 ETH**. In the Lendf.Me case the attacker used it to (arbitrarily) increase the internal record of their own imBTC collateral so that they could borrow — and did borrow — a range of 10+ assets from every available Lendf.Me liquidity pool, with a total asset value of **$25,236,849.44**.

PeckShield adds a nuance: ERC777 is a community-established token standard with advanced features for various scenarios, but those features may not be compatible with certain DeFi scenarios, and the incompatibility can lead to undesirable consequences such as reentrancy. Other token standards (e.g. ERC1155) are similarly designed with callback functions. In this case PeckShield's manual review of the imBTC ERC777 implementation confirmed that it does follow the ERC777 standard.

### Root cause analysis

The vulnerability lies in the ERC777 internal logic that calls the `tokensToSend()` function when the `from` address of a `transferFrom()` operation has registered itself as the `implementer` through the standard ERC1820 interface.

The `getInterfaceImplementer()` function of ERC1820 retrieves the registered implementer, if any. It takes two parameters: `from` — in practice the attacker, e.g. the address supplying imBTC into Lendf.Me — and the constant `TOKENS_SENDER_INTERFACE_HASH`, i.e. `keccak256("ERC777TokensSender")`. A few lines later the `tokensToSend()` function defined in that implementer is called, which allows the attacker to hijack the transaction by injecting additional malicious code for execution.

As described in OpenZeppelin's post of April 2019 and in the proof-of-concept exploit they published in July of that year, an attacker can call `setInterfaceImplementer()` to set up the hook with a smart contract that defines `tokensToSend()`. Inside `tokensToSend()` the attacker can basically perform additional logic — for example, selling the same batch of tokens multiple times.

### The Uniswap hack (as summarised in this article)

PeckShield refers to its earlier/companion post and to the specific malicious transaction `0x9cb1d93d6859883361e8c2f9941f13d6156a1e8daa0ebe801b5d0b5a612723c1`. In its trace there is an additional `tokenToEthSwapInput()` call embedded inside the outer trade, meaning the attacker could trade another batch of imBTC for ETH while the conversion rate had been manipulated to their advantage.

### The Lendf.Me hack

The Lendf.Me hack works slightly differently but is of the same nature. Examining the malicious transaction `0xae7d664bdfcc54220df4f18d339005c6faf6e62c9ca79c56387bc0389274363b`, the deposit function — `supply()` in Lendf.Me — is hooked with an additional `withdraw()` operation embedded inside it, which has the effect of increasing the internal record of the attacker's imBTC collateral without the attacker actually depositing the amount.

The logic: the attacker first supplied a certain amount of imBTC into Lendf.Me (e.g. **289.99999999 imBTC**). In the second `supply()`, the attacker supplied just **0.00000001 imBTC** but additionally `withdraw()`-ed **290 imBTC** inside the hook — triggered by hijacking the `IMBTC::transferFrom()` call inside `doTransferIn()` (line **1583**). As a result, 290 imBTC was subtracted from the attacker's balance within the embedded `withdraw()`. However, when execution returned to `supply()`, the balance was reset to **290 imBTC** (line **1599**). That is how the attacker manipulates the internal record of their imBTC collateral in Lendf.Me. With a sufficiently large collateral record, the attacker can then `borrow` all available 10+ assets from the various liquidity pools — total asset value **$25,236,849.44**.

### Mitigation

- **Checks-Effects-Interactions**: the classic mitigation for such reentrancy. For example, if Lendf.Me's `supply()` called `doTransferIn()` *after* saving the user's balance updates, the attacker would have no chance to "reset" the balance updates with the `withdraw()` call.
- **Mutual exclusion**: the nature of ERC777 inevitably enables the hooking mechanism, so reentrancy has to be prevented in all trading functions. If both `supply()` and `withdraw()` took a mutex lock at the start of the function, a bad actor could not perform a `withdraw()` inside the body of a `supply()`.
- **Revisit the token standard choice**: the team should weigh ERC20 vs ERC777 — the advantage of ERC777 being that it facilitates protection of user assets, since users do not need to approve all tokens to the platform for each operation.

### Aftermath

PeckShield describes the Lendf.Me hack as a huge blow to the DeFi community and publishes a table of the loss by asset in the incident (the totals reconcile to the $25,236,849.44 figure above).

---

## 2. SlowMist — "SlowMist: Details of Lendf.Me Reentrancy Attack" (rewrite)

### Introduction

According to information provided by SlowMist Zone, Lendf.Me suffered a reentrancy attack. The SlowMist security team analysed the incident quickly and established the cause.

Based on primary statistics from SlowMist's AML system, the total loss caused to Lendf.Me was about **$24,696,616**, consisting of:

- WETH: `55159.02134`
- WBTC: `9.01152`
- CHAI: `77930.93433`
- HBTC: `320.27714`
- HUSD: `432162.90569`
- BUSD: `480787.88767`
- PAX: `587014.60367`
- TUSD: `459794.38763`
- USDC: `698916.40348`
- USDT: `7180525.08156`
- USDx: `510868.16067`
- imBTC: `291.3471`

After the attack, the stolen assets were converted to ETH and other tokens by the attacker on DEX platforms such as 1inch.exchange, ParaSwap and Tokenlon.

### Attack details

The address that performed the attack on Lendf.Me is `0xa9bf70a420d364e923c74448d9d817d3f2a77822`, and the attacker hacked Lendf.Me by deploying contract `0x538359785a8d5ab1a741a0ba94f26a800759d91d`.

Looking at one of the attack transactions on Etherscan (`0xae7d664bdfcc54220df4f18d339005c6faf6e62c9ca79c56387bc0389274363b`), the attacker first deposited **0.00021593 imBTC**, but later successfully withdrew **0.00043188 imBTC** — nearly twice the deposit — from Lendf.Me. So how did the attacker double the balance in a single transaction?

Tracing the transaction through bloxy.info makes the whole flow visible: `supply()` was called twice for Lendf.Me, and the two calls were independent of one another rather than one nested inside the other. After the second `supply()` call, the attacker called `withdraw()` in their own contract and withdrew from Lendf.Me. The `withdraw()` call was made *inside* the `transferFrom()` call — in other words, it happened while Lendf.Me was calling `transferFrom`, which eventually invoked `tokensToSend()` in the attacker's contract. The attacker therefore performed a reentrancy attack while calling `supply()`.

### Code analysis

To deposit user coins into the contract, Lendf.Me's `supply()` calls a function named `doTransferIn` after a series of handling steps, and after those steps some of the keys of the `Market` variable were assigned values. In the second `supply()` call the attacker reentered to call `withdraw()` and withdraw coins; this means the lines with an index larger than **1590** were not executed until the `withdraw()` call finished. That is what produced the incorrect extra balance the attacker withdrew.

Looking at `supply()`: the balance of both the market and the user are updated at the end of the function's execution. Before that, the user's balance is obtained and stored in `localResults.userSupplyCurrent` when `supply()` begins:

```solidity
(err, localResults.userSupplyCurrent) = calculateBalance(balance.principal, balance.interestIndex, localResults.newSupplyIndex);
...
(err, localResults.userSupplyUpdated) = add(localResults.userSupplyCurrent, amount);
```

By assigning values to `localResults`, the user's transaction input data is temporarily kept in that local variable. `withdraw()` is then executed by the attacker. Two points matter:

1. At the start of `withdraw()`, the contract reads the storage variables `market` and `supplyBalance`.
2. At the end of `withdraw()`, the same logic updates the user's supply balance, with a value equal to the balance after deducting the withdrawal.

Under normal logic, a standalone `withdraw()` would deduct the user balance and update it correctly. But because the attacker embedded `withdraw()` inside `supply()`, the user balance was updated a second time when the remaining part of `supply()` (lines after 1590) executed. In that second update, the value written is the sum of the original user balance stored in `localResults` at the start of `supply()` plus the amount supplied in the first `supply()` call. Through this, the attacker can withdraw with exponential growth until they empty Lendf.Me.

### Defence advice

SlowMist's recommendations:

1. Import a lock mechanism in the key parts of the business — e.g. OpenZeppelin's `ReentrancyGuard`.
2. Change the contract's local variables (state) *before* calling an external contract.
3. Obtain thorough third-party security audits.
4. When multiple contracts are connected, check the code security and business security of all of them and consider combined scenarios.
5. Provide a pause switch to stop loss when a black swan occurs.
6. Treat security as dynamic: keep up with threat intelligence and re-check for potential risks.

---

## 3. dForce (Mindao YANG) — "A Summary of the Attack on Lendf.Me on April 19, 2020" (rewrite)

On 19 April 2020 Lendf.Me, the lending protocol in the dForce network, was attacked and approximately **$25 million** in assets were drained from the contract.

dForce learned of the attack at 9:15 am (UTC+8) via its internal monitoring system. Immediately after, it temporarily paused Lendf.Me and USDx and took the website down to investigate the attack and assess the situation. The situation was evolving at the time of writing, but it appeared that the hacker(s) had concluded their attack.

dForce states that the hackers used a vulnerability combining ERC777 tokens and DeFi smart contracts to execute a reentrancy attack. The callback mechanism enabled the hacker to supply and withdraw ERC777 tokens repeatedly before the balance was updated. For more analysis the post points to PeckShield's report.

The hacker(s) had attempted to contact dForce and the team intended to enter into discussions with them.

The response described in the post:

1. Contact top-ranking security companies for a more comprehensive security assessment of Lendf.Me.
2. Develop a solution with partners to recapitalise the system.
3. Collaborate with major exchanges, OTC desks and law-enforcement agencies to investigate, arrest the movement of stolen funds, and track down the hackers.

The post also records that the company had contacted law enforcement in several jurisdictions, and reached out to asset issuers and exchanges to track and blacklist the attacker's addresses. The author (Mindao Yang) writes that the attack harmed users, partners and co-founders and that his own assets were stolen in the attack as well; he takes responsibility for not having anticipated the risk and taken steps to prevent it, apologises to users, new investors and the team, and commits to a more detailed update by 11:59 PM (UTC+8) on Monday, 20 April 2020.

---

## Addendum — what the registry's reproduction adds

The `evm-hack-registry` entry for this incident (`2020-04-LendfMe_exp`) includes a Foundry PoC that reproduces the mechanism on a mainnet fork at block 9,899,725. Its trace confirms the ordering described above:

- `MoneyMarket.supply()` performs `doTransferIn(asset, msg.sender, amount)` at **line 1579** and only writes `localResults.startingBalance = balance.principal; balance.principal = localResults.userSupplyUpdated; balance.interestIndex = localResults.newSupplyIndex;` at **lines 1593–1596**.
- `MoneyMarket.withdraw()` performs `doTransferOut(asset, msg.sender, localResults.withdrawAmount)` at **line 1735** and writes `supplyBalance.principal = localResults.userSupplyUpdated;` at **line 1751**.
- Because `userSupplyUpdated` is computed *before* the transfer (`add(localResults.userSupplyCurrent, amount)`), the value written on line 1595 after the reentrant `withdraw()` returns is the pre-withdrawal principal plus the amount — silently restoring and thereby doubling the balance.

In the PoC the attacker's own dust balance of **21,595** imBTC units is turned into **43,189** imBTC units (an exact ≈2× less rounding) in one transaction, which is the same doubling the live attacker scaled up across 10+ markets to reach the ~$25M figure.
