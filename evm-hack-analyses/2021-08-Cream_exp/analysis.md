# 2021-08 — Cream Finance (AMP): an ERC-777 `tokensReceived` hook re-enters `borrow()` before the debt is booked

**Incident summary:** Cream Finance is a Compound-v2 fork on Ethereum and other chains. In `CToken.borrowFresh()`, the contract transfers the borrowed tokens to the borrower **before** updating the borrow accounting (a Checks-Effects-Interactions violation). Most tokens are inert on transfer, but **AMP is an ERC-777-style token** (ERC-1820 registry) that invokes `tokensReceived()` on the recipient after every transfer. On **30 August 2021** (≈ 12:00 UTC+8 on 31 August per Cream, i.e. late on the 30th UTC) an attacker supplied ETH as collateral in the crETH market, borrowed ~77.9M AMP from crAMP — and, inside the AMP transfer callback, **re-entered the crETH market to borrow ETH against the same collateral** that was still counted as un-encumbered because the first borrow had not been recorded yet. Because the attack leaves the attacking contract under-collateralised (bad debt), each attack contract can be used only once; the attacker deployed fresh contracts and ran **17 transactions** in two waves (a "nested borrow" wave, then a revised wave that borrowed AMP, nested-borrowed ETH, had a second contract liquidate the first and seize crETH, and withdrew the ETH). Loss: **462,079,976 AMP + 2,804.96 ETH** (Cream's post-mortem; commonly cited as ~$18.8M — 418.3M AMP + 1,308.09 ETH on-chain). Cream paused AMP supply/borrow, scanned all markets for ERC-777-like tokens, and committed 20% of protocol fees to repayment. The registry reproduces a single round on a fork at block 13,125,070: a 500 WETH flash loan → **109.17 WETH** net profit.

| Field | Value |
|---|---|
| Date | 30 August 2021 (registry fork block 13,125,070) |
| Chain / block | Ethereum mainnet; registry PoC forks at **13,125,070** |
| Vulnerable contract | Cream `CToken.borrowFresh` (Compound v2 fork): crETH `CEther` proxy `0xD06527D5e56A3495252A528C4987003b712860eE`, crAMP `CErc20Delegator` `0x2Db6c82CE72C8d7D770ba1b5F5Ed0b6E075066d6` (Solidity v0.5.17, optimizer 1 run) |
| Weaponised token | AMP (ERC-777-style, ERC-1820 `tokensReceived` hook) — `0xfF20817765cB7f73d4bde2e66e067E58D11095C2` (v0.6.10, optimizer 200) |
| Attacker EOA | `0x24354D31bC9D90F62FE5f2454709C32049cf866b` (per registry / press) |
| Attack tx (first) | `0x0016745693d68d734faa408b94cdf2d6c95f511b50f47b03909dc599c1dd9ff6`; copy-cat `0xc90468d698700757f33543039c7cb10d4ca49d57b5417789e7656e73019de674` |
| Loss | **462,079,976 AMP + 2,804.96 ETH** (Cream); ≈ $18.8M including ~418.3M AMP + 1,308.09 ETH on-chain; registry single-round PoC: **+109.17 WETH** (gross +611.17 on a 500 WETH flash loan) |
| Bug class | Cross-market reentrancy via ERC-777-style transfer hook — CEI violation plus per-contract reentrancy lock |

## Sources (analysis articles)

1. **C.R.E.A.M. Finance team** — *C.R.E.A.M. Finance Post Mortem: AMP Exploit*, 1 September 2021 — <https://medium.com/cream-finance/c-r-e-a-m-finance-post-mortem-amp-exploit-6ceb20a630c5>
2. **Rekt** — *Cream Finance — REKT*, 30 August 2021 (timeline/secondary corroboration: 17 transactions, ~6k ETH total) — <https://rekt.news/cream-rekt>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. C.R.E.A.M. Finance team — "C.R.E.A.M. Finance Post Mortem: AMP Exploit" (rewrite)

At approximately **12pm on 31st August (UTC+8)**, C.R.E.A.M. Finance was exploited for **462,079,976 AMP tokens and 2,804.96 ETH**. There was a main exploit along with a smaller copy-cat; the copy-cat exploit address had withdrawal history from Binance and Cream is working with Binance to identify the second perpetrator. The first transaction of the exploit is `0x0016745693d68d734faa408b94cdf2d6c95f511b50f47b03909dc599c1dd9ff6`; the copy-cat is `0xc90468d698700757f33543039c7cb10d4ca49d57b5417789e7656e73019de674`. This is the first time C.R.E.A.M. Finance has been exploited directly.

### How did it happen

The **AMP token contract implements ERC777**, which has the `_callPostTransferHooks` hook that triggers `tokensReceived()` implemented by the recipient. The reentrancy opportunity related to ERC-777-style transfer hooks allowed the exploiter to **nest a second `borrow()` function inside the token `transfer()` before the initial `borrow()` was updated**. This was used over **17 transactions**. Cream worked closely with the Flexa team and is confident their contracts worked exactly as designed: the exploit was not the result of a bug in AMP's code. With PeckShield's assistance, Cream determined the root cause was **an error in the way C.R.E.A.M. Finance integrated AMP into the protocol**.

### Aftermath

Cream paused the AMP supply and borrow functions and will re-enable the AMP market when a patch can be deployed. It will replace the stolen ETH and AMP so there are no liquidity issues for users, committing **20% of all protocol fees** toward repayment until the debt is fully paid, and posting CREAM collateral with the Flexa/AMP team to secure the debt. Bounties: if the main exploiter returns the funds, Cream will honour its normal **10% bug bounty**; anyone providing information leading to arrest and prosecution will share **50%** of funds returned.

### Appendix — diving into the exploit

The vulnerability resulted from listing AMP on C.R.E.A.M. Finance as a collateral asset on **Feb 10th 2021**. It had not been exploited until now because of the low amount of AMP supplied since crAMP's inception — but **5 days ago an influx of AMP supplied to the crAMP market** made the attack profitable.

Since executing this attack vector leaves the protocol holding bad debt against the attacking contract address, **each attacking contract could only be used once**. The attacker repeated the attack **7 times with duplicated attacking contracts before 10 revised versions of the attack were launched**.

In the first wave (example tx `0xba468e260588e659d308413bf14c5b466fb13ee6423a96587ad1eee4a81bb802`), the attacker started by supplying ETH as collateral in the crETH market and then borrowed AMP from the crAMP market. Within the transfer of AMP to the attacking contract, `_callPostTransferHooks` was called, which executed an external call that **re-entered the crETH market to borrow ETH against the very same collateral** that was supposed to be posted for borrowing AMP. In Cream's crToken contract, the loan is transferred before the storage update, and because AMP is ERC-777-like, `tokensReceived` fires. In the example:

1. Attacking contract A deposited 100 ETH for **4,834.46565933 crETH**.
2. Contract A borrowed **3,896,000 AMP**, and nested-borrowed **71 ETH**. By now the contract was undercollateralised and liquidatable.

Net effect of that transaction: Cream lost 38,960,000 AMP (in the run), and gained 100 − 71 = **29 ETH**. After the transaction, the attacking contract's debts were undercollateralised and liquidators (flashbots) would repay and seize 8% liquidation rewards.

In the **second wave**, the attacker revised the contracts and liquidated their own undercollateralised debts. Example tx `0x487364b6de9e00015c571017c00fd5078c795822a4387af4d95962e50112bc06`:

1. Attacking contract A deposited **2,000 ETH** for **96,689.19905008 crETH**.
2. Contract A borrowed **77,920,000 AMP**, and nested-borrowed **1,420 ETH** (now undercollateralised and liquidatable).
3. Contract A sent **38,960,000 AMP** to attacking contract B.
4. Contract B liquidated contract A by repaying 38,960,000 AMP to the crAMP market and seized **35,529.572 crETH** from A's collateral.
5. Contract B withdrew **734.923 ETH** with the seized crETH.

Net effect: Cream lost 2,000 − 1,420 − 734.923 = **154.923 ETH** and 77,920,000 − 38,960,000 = **38,960,000 AMP**.

### Results and improvements

Total funds lost: **462,079,976 AMP + 2,804.96 ETH**. Cream scanned all markets on C.R.E.A.M. and Iron Bank for ERC-777-like tokens. Going forward it will (a) apply stringent checks when listing new tokens — scanning for the `CALL` opcode in test transactions that execute core actions, and studying the impact of all non-vanilla `transfer`/`transferFrom` implementations; and (b) implement a **protocol-level non-reentrancy guard**, since the existing guard only protects at contract level.

---

## 2. Rekt — "Cream Finance — REKT" (rewrite)

Rekt notes Cream was audited by Trail of Bits on 28 January 2021; the proposal to add AMP came into effect on **10 February 2021**, opening the loophole. **418,311,571 AMP tokens and 1,308.09 ETH** were lost on the Cream Finance AMP token contract. AMP implements ERC-1820 (`_callPreTransferHooks`/`_callPostTransferHooks`), and the reentrancy allowed the exploiter to nest a second `borrow()` inside `transfer()` before the initial borrow was updated.

Example exploit (one of 17):

1. Contract A takes a flash loan of **500 WETH** as collateral on Cream, minting **24.17k crETH**.
2. Borrows **19.48M AMP** against crETH.
3. Exploits the reentrancy by inserting another `borrow()` inside the token transfer, taking a further **355 ETH** before the initial borrow is updated.
4. Creates contract B funded with half (9.74M) of A's borrowed AMP.
5. Contract B liquidates part of A's loan, redeeming **187 WETH** back to contract A.
6. Contract A uses the ETH borrowed via reentrancy to repay the remainder of the flash loan, leaving **41 ETH and 9.74M AMP** profit.

A similar process across **17 transactions** accumulated almost **6k ETH**. At the time of writing the stolen ETH (worth just over **$18M**) remained in exploiter address `0xce1f4b4f17224ec6df16eeb1e3e5321c54ff6ede`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-08-Cream_exp` reproduces the first-wave nested borrow on a mainnet fork at block **13,125,070**:

- A flash loan of **500 WETH** is used as collateral: the PoC mints crETH, borrows AMP from crAMP (`0x2Db6c82C…66d6`), and the ERC-777 `tokensReceived` hook re-enters `CEther` (`0xD06527D5…60eE`) to borrow ETH before the AMP debt is booked.
- Trace figures: gross inflow **+611.17 WETH**, and **+109.17 WETH** net profit for the single round once the flash loan is repaid.
- Registry notes: CToken/CEther are Solidity **v0.5.17** with optimizer 1 run; AMP is v0.6.10 (optimizer 200); the real attacker EOA is `0x24354D31bC9D90F62FE5f2454709C32049cf866b`, first tx `0x00167456…9ff6`, and the campaign comprised **17 transactions** in two waves, totalling 462,079,976 AMP + 2,804.96 ETH.
