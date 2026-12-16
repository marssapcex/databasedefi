# 2021-08 — XSURGE (SurgeBNB): `sell()` sends BNB before updating supply, so a re-entrant `buy()` mints more SURGE at a falling price

**Incident summary:** SurgeBNB (XSURGE) is a "liquidity-less" bonding-curve token: the `SurgeToken` contract itself holds BNB and mints/burns SURGE against it — `buy()` takes BNB and computes how much SURGE to mint from the formula based on `_totalSupply` and the contract's BNB balance, while `sell()` burns the user's SURGE, sends BNB back via **`call.value`**, and **only afterwards updates `_totalSupply`** (a Checks-Effects-Interactions violation; the state write is at line ~595 of the contract). On **16–17 August 2021** — after the team publicly warned of an unpatched vulnerability in the immutable, renounced SurgeBNB contract and urged migration — an attacker flash-borrowed **10,000 BNB**, bought **1,896,594,328,449,690 SURGE** with it, then called `sell()` for the first tranche; when the contract's `call.value` delivered BNB to the attacker contract, the attacker's `fallback` **re-entered `buy()`** while `_totalSupply` still held the pre-sell value. Because each `buy()` in the callback spends the *entire* BNB balance (which the sell had just sent back), the attacker re-bought SURGE at a lower computed price, then sold again — repeating three times the buy/sell round within the transaction and accumulating a very large SURGE balance, which they finally sold for **10,327 BNB**, sending **297 BNB** profit in that transaction (Beosin's count; the incident across contracts totalled **13,111–13,112 BNB**, ~$5–5.6M). The registry entry `2021-08-XSURGE_exp` reproduces the loop on a BSC fork at block 10,087,723, draining **~4,210 BNB** from the contract and leaving the attacker with **+12,139.32 WBNB** net.

| Field | Value |
|---|---|
| Date | 16 August 2021 (20:16–21:16 UTC; Beosin/registry date 16 Aug; team's confirmation 17 Aug) |
| Chain / block | BNB Chain (BSC); registry PoC forks at **10,087,723** |
| Vulnerable contract | `SurgeToken` (SURGE / SurgeBNB) — `0xE1E1Aa58983F6b8eE8E4eCD206ceA6578F036c21` (Solidity v0.8.5, optimizer off) |
| Flash-loan source | PancakeSwap CAKE/WBNB pair — `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0` |
| Attacker contract (PoC) / EOA | `ContractTest` harness; original attacker EOA per Beosin `0x59c686272e6f11dC8701A162F938fb085D940ad3` (tx `0x8c93d6e5d6b3ec7478b4195123a696dbc82a3441be090e048fe4b33a242ef09d`) |
| Attack tx (family) | `0x8c93d6e5d6b3ec7478b4195123a696dbc82a3441be090e048fe4b33a242ef09d` (Beosin example); registry replays the PoC flow (`0x45c0ed…` family) |
| Loss | ~$5–5.6M (13,111–13,112 BNB across 5–6 attack contracts); registry read: **~4,210 BNB contract reserve drained**, attacker net **+12,139.32 WBNB**; Beosin single-tx: 297 BNB profit on a 10,000 BNB flash loan |
| Bug class | Reentrancy — external value call before balance/supply state update (CEI violation) in `sell()` |

## Sources (analysis articles)

1. **Beosin (Optimaginating / Beosin-Eagle Eye)** — *XSURGE on the BSC Chain was Attacked by Lightning Loans — A Full Analysis*, 17–18 August 2021 — <https://beosin.medium.com/a-sweet-blow-fb0a5e08657d>
2. **XSURGE team statement** (quoted in the Beosin article and the r/XSURGE post): SurgeBNB vulnerability notice and migration advisory — <https://www.reddit.com/r/XSURGE/comments/p6q0l9/my_perspective_of_the_hack_the_developer_the/>

> The sections below are full English rewrites of the articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Beosin — "XSURGE on the BSC Chain was Attacked by Lightning Loans — A Full Analysis" (rewrite)

On **August 17th**, Beosin-Eagle Eye's monitoring showed that the DeFi protocol **XSURGE** on BSC had been attacked with flash loans. The attacker made a profit of more than **13,111 BNB** by exploiting a contract reentrancy vulnerability.

XSURGE had issued a statement about a **SurgeBNB** vulnerability before the attack: on August 16 the team reported a potential security vulnerability in the SurgeBNB contract. Because the SurgeBNB contract is **immutable and renounced**, the token could not be patched retroactively. XSURGE did not disclose specifics but strongly recommended that users migrate out of SurgeBNB as soon as possible, since the vulnerability could be triggered at any time. XSURGE said it was attacked immediately after the announcement. The team claimed the attacker stole **$5 million** in SurgeBNB through the flaw, and that SurgeUSD and SurgeETH — which do not hold BNB — could not be attacked.

Attacker address: **`0x59c686272e6f11dC8701A162F938fb085D940ad3`**. Example transaction: **`0x8c93d6e5d6b3ec7478b4195123a696dbc82a3441be090e048fe4b33a242ef09d`**.

### How the attacker succeeded

1. First borrow **10,000 BNB** via flash loan.
2. Use all the BNB to buy SURGE. At the current price, the attacker can buy **1,896,594,328,449,690 SURGE**.
3. Call `sell()` to sell the obtained SURGE for **9,346 BNB**.
4. The `sell` function modifies the data **after** the transfer, so there is a reentrancy vulnerability in the transfer code. When the attack contract receives BNB — the period before the SURGE contract's state changes (line 595) — the attack contract can **purchase SURGE again through the reentrancy**.
5. Since the attack contract uses its entire BNB balance to buy SURGE each time, `bnbAmount` of the contract remains unchanged, and `_totalSupply` has **not been updated** (still the quantity before the sell). Therefore the price of SURGE decreases, letting the attacker buy more SURGE. Repeating Round 2 and Round 3 three times, the attacker accumulates a large amount of SURGE through reentrancy and then sells it all.
6. At the end of this transaction, the attack contract sold **1,864,120,345,279,610,000 SURGE** and obtained **10,327 BNB**; the profit of **297 BNB** was sent to the attacker's address.

### What to pay attention to

Beosin's technical team recommends: (1) to prevent reentrancy, any transfer operation should occur **after** state changes; (2) use `transfer`/`send` instead of `call.value`. In such attacks, the attacker usually "reaps without sowing": flash-loan a large amount as initial capital, use a series of methods to distort price data across mortgages, loans and trades, arbitrage, and return the principal. Beosin reminds users to take risk-control measures immediately after an official statement about a vulnerability — in this incident the team's warning preceded the attack, and the attacker still drained over 13,111 BNB.

---

## 2. XSURGE team (Blue / community post) — "My Perspective of the Hack, the Developer & the Future of this Project" (rewrite)

The hack was due to a **reentrancy flaw in the BNB contract**, specifically in the **`sell()`** function. The hacker compiled a malicious contract that took advantage of the flaw repeatedly until BNB was completely drained.

Under normal transactions, `sell()` would allocate the tokens sold, forward the BNB to the seller, and **update the total supply of SurgeBNB after the fact**. The hacker contract took advantage by selling tokens repetitively and stopping the transaction at the exact moment the BNB was received by the seller — **before the total supply was updated**. The hacker contract repurchased at a consistently dropping price, continuously minting new tokens and thereby adding more BNB to their wallet from the pool. This lowered the BNB ratio as the total supply rose, killing the token's value while all BNB was removed. This repeated until **~$5 million (all of the BNB)** was removed from the contract in a matter of minutes.

Mark had built a contingency in the contract to mitigate reentrancy, but it was bypassed by a hacker who found a loophole. No wallets were at risk, because no keys are shared with the contract. The flaw only affected SurgeBNB, because BNB must be the backing asset for it to work; SurgeETH and SurgeUSD were audited to ensure they could not be exploited this way. The post calls it "an oversight due to rushed release with no thorough peer check" and notes that using `.call()` in `sell()` — with just enough gas for the attack to be possible — was avoidable, since `.transfer()` has been recommended for years.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-08-XSURGE_exp` replays the reentrancy loop on a BSC fork at block **10,087,723**:

- Flash loan from the PancakeSwap CAKE/WBNB pair `0x0eD7e52944161450477ee417DE9Cd3a859b14fD0`; the harness buys SURGE from `SurgeToken` `0xE1E1Aa58983F6b8eE8E4eCD206ceA6578F036c21`, calls `sell()` and re-enters `buy()` from its `receive()` handler each time the contract's `call.value` pays out, before `_totalSupply` is updated.
- Registry numbers: **7 sells** pulled **115,662.53 BNB** out of the contract in total (cycled back in as reentrant buys except the last), the contract's **~4,210 BNB reserve fully drained**, and the attacker ends with **+12,139.32 WBNB** net profit.
- Registry notes: `SurgeToken` is Solidity **v0.8.5** with optimizer off; the state-update line is ~595; the original incident aggregated **13,111–13,112 BNB** across the attacker's contracts (Beosin), i.e. ~$5–5.6M.
