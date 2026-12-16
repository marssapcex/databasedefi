# 2021-05 — bEarn (bVaults BUSD-Alpaca): `withdraw()` mistakes ibBUSD for BUSD and inflates `wantLockedTotal`

**Incident summary:** bEarn's `BvaultsStrategy` for BUSD deposited into Alpaca's **ibBUSD** vault. In `withdraw(address, uint256 wantAmount)`, the strategy called Alpaca FairLaunch's `withdraw` with **`wantAmount` (a BUSD amount) where it should have used an ibBUSD amount**. Because `1 ibBUSD` was worth more than `1 BUSD`, the strategy pulled *more* underlying out than the caller asked for, burned it, and sent only `wantAmount` BUSD back to the vault — **leaving the surplus BUSD sitting in the strategy**. On the next deposit, the strategy's `_farm()` swept the *whole* BUSD balance (including that leftover) into FairLaunch, so **`wantLockedTotal` was inflated** although no new money had come in. Deposits and withdrawals are priced off `wantLockedTotal`, so from then on every withdrawal paid more than was deposited. On **16 May 2021** an attacker flash-borrowed **7,814,952.39 BUSD from Cream Finance**, deposited it plus own funds into the bVault, withdrew, and repeated the cycle hundreds of times across **24 transactions (26 attack txs total)**, taking **11,769,184.44 BUSD** per Inspex; bEarn's own post-mortem puts it at **10,859,319 BUSD** from the strategy and reports ~7,079,929 BUSD additionally lost to 65 wallets withdrawing during the brief window — **~$18M total**. Only the single-stake BUSD bVault with Alpaca strategy was affected. The team paused all bVaults, snapshotted balances, and announced a compensation plan: 87.5% in BUSD immediately + 7.5% in BDOv2 + 10% in BDEX (80-week vesting) — an extra 5% over deposits.

| Field | Value |
|---|---|
| Date | 16 May 2021, starting 10:36:00 (bEarn) / 10:36:20 UTC (Inspex) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,457,124** |
| Vulnerable contract | `BvaultsBank` proxy `0xB390B07fcF76678089cb12d8E615d5Fe494b01Fb` (impl `0x406cfaae2c8e30a70b90baa52e753b6c17c1df9c`); strategy `0x21125d94Cfe886e7179c8D2fE8c1EA8D57C73E0e` (`BvaultsStrategy.alpaca.busd`, line 205) |
| Victim pool / strategy | bVaults pid 13 (BUSD single-stake), Alpaca `ibBUSD` vault `0x7C9e73d4C71dae564d41F78d56439bB4ba87592f`; Alpaca FairLaunch `0xA625AB01B08ce023B2a342Dbb12a16f2C8489A8F` |
| Flash-loan source | Cream `CErc20Delegator` (BUSD) — `0x2Bc4eb013DDee29D37920938B96d353171289B7C` |
| Token | BUSD — `0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56` |
| Attacker EOA | `0x47f341d896b08daacb344d9021f955247e50d089` |
| Attacker contract | `0xef39f14213714001456e2e89eddbdf8c850c3be6` |
| Attack tx | `0x603b2bbe2a7d0877b22531735ff686a7caad866f6c0435c37b7b49e4bfd9a36c` (first); `0x6bf610ecaf2f89f41bcad7aca4646199430839e7cf979fbcafa896e5126361d1` (Inspex example) |
| Loss | 10,859,319 BUSD drained per bEarn; 11,769,184.44 BUSD per Inspex; ~$18M total with copy-cat withdrawals; registry single-tx profit **123,089.0999 BUSD** |
| Bug class | Share accounting — unit mismatch (BUSD vs ibBUSD) leaves dust in strategy, which `_farm()` counts into `wantLockedTotal` |

## Sources (analysis articles)

1. **BEARNDAO (bEarn)** — *bVaults' BUSD Alpaca Strategy Exploit Post-Mortem and bEarn's Compensation Plan*, 16 May 2021 — <https://bearndao.medium.com/bvaults-busd-alpaca-strategy-exploit-post-mortem-and-bearn-s-compensation-plan-b0b38c3b5540>
2. **Inspex** — *bEarn.Fi Incident Analysis — bVaults Improper Withdrawal Amount Handling*, 16 May 2021 — <https://inspexco.medium.com/bearn-fi-incident-analysis-bvaults-improper-withdrawal-amount-c074ec8c29e7>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. BEARNDAO (bEarn) — "bVaults' BUSD Alpaca Strategy Exploit Post-Mortem and bEarn's Compensation Plan" (rewrite)

### What actually happened

bVaults' BUSD Alpaca strategy was exploited and drained **10,859,319 BUSD** out of the pool. The incident started at **10:36:00 AM UTC, May 16, 2021**. Only the single-stake BUSD bVault using Alpaca as the source strategy was affected; the rest of the bVaults and the platform's other pools are not at risk.

### Why did it happen?

The incident was due to the improper implementation of the function **`withdraw(address, uint256 wantAmount)`**: bEarn passed the *withdraw* method from the **FairLaunch** contract a **BUSD amount** when it should have used an **ibBUSD amount**. Because of this, the strategy withdrew more BUSD than needed, and the extra amount was subsequently deposited to FairLaunch — which **increased the locked BUSD amount in the contract while there was no new deposit**. Reference: `BvaultsStrategy.alpaca.busd.sol` line #205.

### How did it happen?

First attacking transaction `0x603b2bbe2a7d0877b22531735ff686a7caad866f6c0435c37b7b49e4bfd9a36c`:

1. Flash loan 7.8M BUSD on Cream.
2. Deposited and withdrew (with more BUSD) on bVaults — **repeated 30 times**.
3. Finally withdrew **8.26M BUSD**, repaid the 7.8M BUSD flash loan to Cream.

There are **26 attacking transactions** in total (from attacker contract `0xef39f14213714001456e2e89eddbdf8c850c3be6`), which drained an estimated **$10.86M**.

### Immediate actions

- Contacted Binance authorities to block the attacker's fund transfers.
- Contacted auditors (**CertiK, PeckShield**) to analyse the incident and protect the remaining funds.
- Paused all interactions for all bVaults, so remaining user funds stay secure while the incident is evaluated (this is why most bVaults showed zero balance in the UI for a while).
- Called withdraw-all from the Alpaca farming pool back to the vault (executes after 24h due to the emergency timelock).
- Created a snapshot of every depositor's balance before the attack to calculate compensation.

### Compensation plan

A compensation fund will combine remaining saved funds, the Dev Fund, the DAO Fund and a portion of protocol fees. The draft plan: **87.5%** of the initial deposit in BUSD immediately; **10%** in BDEX (vesting token, 80 weeks, like the core team); **7.5%** in BDOv2 immediately — i.e. affected users receive an **extra 5%** of their deposited amount. The team also commits that all new bVaults will have a deposit-limit cap until a full audit of the strategy is performed and passed; the focus shifts from innovation toward security.

---

## 2. Inspex — "bEarn.Fi Incident Analysis — bVaults Improper Withdrawal Amount Handling" (rewrite)

Started from **10:36:20 AM UTC on May 16, 2021**, bEarn.Fi's BUSD vault was exploited due to improper withdrawal-amount handling.

### TL;DR

- bEarn.Fi assumed the value of **1 ibBUSD (Alpaca Vault BUSD share token) is always 1 BUSD**.
- This causes `withdraw()` in `BvaultsStrategy` to return **less BUSD to the bVault contract than the actual amount withdrawn**, leaving a leftover balance in the strategy.
- Whenever a new deposit is made, the leftover balance is re-staked into the farm contract, causing **`wantLockedTotal` to be improperly inflated**.
- For every withdrawal, as `wantLockedTotal` is inflated, the amount withdrawn is higher than the actual value deposited.
- The attacker deployed a contract to flash-loan from Cream Finance and then deposit and withdraw repeatedly on the bEarn BUSD vault, gaining profit on every set of deposit/withdraw actions.

### Related addresses

Attacker wallet `0x47f341d896b08daacb344d9021f955247e50d089`; attacker contract `0xef39F14213714001456E2E89EDdBDF8c850C3BE6`; bVaults Bank `0xB390B07fcF76678089cb12d8E615d5Fe494b01Fb`; bVaults BUSD Strategy `0x21125d94Cfe886e7179c8D2fE8c1EA8D57C73E0e`; Alpaca ibBUSD Vault `0x7C9e73d4C71dae564d41F78d56439bB4ba87592f`; Alpaca FairLaunch `0xA625AB01B08ce023B2a342Dbb12a16f2C8489A8F`; Cream crBUSD `0x2Bc4eb013DDee29D37920938B96d353171289B7C`.

### The causes

1. In `BvaultsStrategy`, `withdraw()` withdraws `_wantAmt` **ibBUSD** from the farming contract (Alpaca FairLaunch), burns it to BUSD, then transfers `_wantAmt` **BUSD** to the vault.
2. Because burning 1 ibBUSD yields more than 1 BUSD, some BUSD is **left in the `BvaultsStrategy` contract**.
3. On the strategy's deposit function, if the strategy is auto-compound, `_farm()` is called.
4. In `_farm()`, the **whole balance** in the `BvaultsStrategy` contract — including the leftover from the previous withdrawal — is deposited into the farming contract. This causes `wantLockedTotal` to be overly inflated.
5. With an inflated `wantLockedTotal`, a higher amount can be withdrawn from the vault.
6. With this bug the attacker can repeatedly deposit and withdraw to gain profit from the inflated `wantLockedTotal`.

### The attack

Example transaction `0x6bf610ecaf2f89f41bcad7aca4646199430839e7cf979fbcafa896e5126361d1`: (1) flash loan **7,814,952.39 BUSD** from Cream.Finance; (2) deposit the loaned amount together with the attacker's own BUSD to bEarn.Fi; (3) withdraw the shares from bEarn.Fi. The attack is very simple: the attacker just repeatedly deposited and withdrew. Two mistakes are highlighted:

- **Orange box:** bEarn assumed 1 ibBUSD = 1 BUSD, so the strategy returned less BUSD to the vault than it withdrew, leaving a leftover balance in the strategy.
- **Red box:** the vault miscalculated the shares because `wantLockedTotal` was inflated; as a result, withdrawals exceed the deposited value.

### Attack summary

By repeating the attack hundreds of times across **24 transactions**, the attacker gained **11,769,184.44 BUSD** in total from the bEarn.Fi BUSD vault. (Inspex published a per-transaction spreadsheet of the profits.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-bEarn_exp` reproduces a round on a BSC fork at block **7,457,124**:

- Flash loan from Cream's BUSD market `0x2Bc4eb013DDee29D37920938B96d353171289B7C`; deposit into the bVaults BUSD-Alpaca strategy `0x21125d94Cfe886e7179c8D2fE8c1EA8D57C73E0e`; in `emergencyWithdraw` / `withdraw` the unit mismatch inflates `wantLockedTotal`, and the re-priced share lets a fixed share balance withdraw more BUSD.
- Single-transaction profit logged: **123,089.0999 BUSD**; live totals: 10,859,319 BUSD (bEarn) / 11,769,184.44 BUSD (Inspex) across 24–26 transactions.
- Registry notes: `BvaultsBank` Solidity v0.6.12, optimizer 999999 runs; proxy `0xB390B07f…`; attacker EOA `0x47f341d896b08daacb344d9021f955247e50d089`; attacker contract `0xef39f14213714001456e2e89eddbdf8c850c3be6`; attack tx `0x603b2bbe…a36c`.
