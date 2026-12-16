# 2020-09 — bZx iToken self-transfer balance duplication in `_internalTransferFrom`

**Incident summary:** bZx's interest-bearing tokens (iTokens, e.g. iETH) implement an ERC20 `transfer`/`transferFrom` that funnels into `_internalTransferFrom(from, to, value, allowance)`. It caches **both** balances into local variables first and then writes them back: `balances[_from] = _balancesFrom.sub(_value)` followed by `balances[_to] = _balancesTo.add(_value)` — where `_balancesTo` was read **before** the debit. There is no `require(_from != _to)` guard, so when a holder transfers tokens **to themselves**, the second write overwrites the first using the pre-debit snapshot and the holder's balance becomes `oldBalance + value` — it **doubles**. `totalSupply` is untouched, so the accounting no longer adds up. Minters/burners can then redeem the inflated balance: the attacker minted 200 ETH of iETH, self-transferred its full balance four times (`199.175 → 398 → 797 → 1,593 → 3,186` iETH) and burnt it via `burnToEther` for **3,199.99 ETH**. Across the real incident, 101,778 iETH (≈4.7K ETH, ≈$1.72M at $367/ETH) were duplicated in nine transactions; bZx's incident report puts the insurance-fund debt at 219,199.66 LINK, 4,502.70 ETH, 1,756,351.27 USDT, 1,412,048.48 USDC and 667,988.62 DAI — all recovered by 15 September 2020.

| Field | Value |
|---|---|
| Date | 13–14 September 2020 |
| Chain / block | Ethereum mainnet; attack tx at block 10,852,715 (registry PoC forks at block 10,852,714 = attack block − 1) |
| Vulnerable contract (proxy) | `LoanToken` (iETH) — `0xB983E01458529665007fF7E0CDdeCDB74B967Eb6` |
| Vulnerable contract (logic) | `LoanTokenLogicWeth` — `0xdE744d544A9d768e96C21B5F087Fc54b776E9b25` |
| Underlying / pool asset | WETH — `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` (pool held ~3,137.67 WETH and had ~3,994.67 WETH out on loan at the fork block); tokenPrice 1.004138 |
| bZx protocol | `0xD8Ee69652E4e4838f2531732a46d1f7F584F0b7f` |
| Attacker EOA | `0xd1c0f1316140D6bF1a9e2Eea8a227dAD151F69b7` |
| Attack tx | `0x85dc2a433fd9eaadaf56fd8156c956da23fc17e5ef83955c7e2c4c37efa20bb5` |
| Loss | ≈$8M across iTokens per bZx and ImmuneBytes; 101,778 iETH duplicated in 9 txs (Anton Bukov, 1inch) ≈ 4,700 ETH ≈ $1,724,900 at $367/ETH; the registry's June-2023-era test nets 200 ETH in → 3,199.99 ETH out (+~3,000 ETH) against this iETH pool |
| Bug class | Accounting bug — stale read-modify-write on self-transfer (`_from == _to`) |

## Sources (analysis articles)

1. **bZx (Kyle J Kistner)** — *iToken Duplication Incident Report*, 15 September 2020 — <https://bzx.network/blog/incident> (archived copy used for reading: <https://web.archive.org/web/20211216142113/https://bzx.network/blog/incident>)
2. **ImmuneBytes** — *bZx Protocol Exploit – Sep 14, 2020 – Detailed Analysis*, 4 August 2022 — <https://immunebytes.com/blog/bzx-protocol-exploit-sep-14-2020-detailed-analysis/> (archived copy used for reading: <https://web.archive.org/web/20231004221523/https://immunebytes.com/blog/bzx-protocol-exploit-sep-14-2020-detailed-analysis/>)
3. **arXiv:2208.00758** — Mikkel Milo, Eske Hoy Nielsen, Danil Annenkov, Bas Spitters, *Finding smart contract vulnerabilities with ConCert's property-based testing framework*, 1 August 2022 (Section 4, "iToken") — <https://arxiv.org/abs/2208.00758>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. bZx — "iToken Duplication Incident Report" (rewrite)

### Update (15 September 2020): all funds recovered

All funds were recovered from the attacker, and the system was being restored. In a live stream the co-founders Tom Bean and Kyle Kistner addressed the issue. The team stayed up for 36 hours and recovered the funds through decisive action; the funds are in the team wallet and being used to restore the lending pools.

**Bug bounty and the "double dip" problem.** A bug bounty of **$45,000** was paid to **Marc Thalen**. As per bZx's bug-bounty policy, it polled three security experts on whether a bounty applied and how much it should pay. The experts' opinions ranged from **$2,500 to $30,000**, all noting a potential "double dip" problem: an attacker could execute an exploit and then claim the bounty. They cited this as a problem with issuing a top-level payout, since Marc had reported the issue only when the attack had mostly concluded. Security expert Nick Johnson weighed in on Twitter, leading to the conclusion that pro-rating the bounty in proportion to the amount of funds saved would solve the double-dipping problem. Marc agreed the $45,000 bounty was reasonable. On the product side, Lend was enabled again for all assets on Fulcrum.

### Timeline

- The team noticed a strange movement in the protocol TVL.
- Identified anomalous behaviour with the `_internalTransferFrom()` function on the iToken contract.
- Minting and burning of iTokens was paused as the fix was identified (borrowing and trading were not impacted).
- A new version of the affected iToken contracts was deployed with balances corrected for duplications.
- The patched code was sent to Peckshield and Certik for review.
- Minting and burning of iTokens was unpaused.

### Technical details

Every ERC20 token has a `transferFrom()` function responsible for transferring tokens. It was possible to call this function to create and transfer an iToken to yourself, allowing you to artificially increase your balance. Here is what happened:

1. The transfer function was called with the same **`_from`** and **`_to`** address.
2. Immediately `_internalTransferFrom` was called with the same arguments.
3. The following lines of code are at fault:

```solidity
uint256 _balancesFrom = balances[_from];
uint256 _balancesTo = balances[_to];
```

At this point, having `_from` and `_to` the same address results in `_balancesFrom` and `_balancesTo` being equal. Then:

```solidity
uint256 _balancesFromNew = _balancesFrom.sub(_value, "16");
balances[_from] = _balancesFromNew;

uint256 _balancesToNew = _balancesTo.add(_value);
balances[_to] = _balancesToNew;
```

The above decreases the balance of `_balancesFrom` and increases the balance of `_balancesTo` — and last, and most importantly, stores `_balancesFromNew` and `_balancesToNew`. The user was effectively able to increase their balance artificially.

### The patch

The fix moved the setting of `balancesTo` to after the deduction from `balances[_from]`. This prevents a user from inflating their balance. The patched code was sent to Peckshield and Certik for review, and both approved the changes.

### Insurance fund debt

The following debts were added to the insurance fund:

- 219,199.66 LINK
- 4,502.70 ETH
- 1,756,351.27 USDT
- 1,412,048.48 USDC
- 667,988.62 DAI

### Precautions

The protocol had been heavily audited by top firms: the **PeckShield audit was 12 person weeks** — the same amount of time PeckShield audited MakerDAO's Multi-Collateral DAI (MCD) contracts — and the **CertiK audit was 7 person weeks**. bZx also performed extensive automated testing. The report notes that audits are not silver bullets; the protocol's scope and ambition make it harder to secure than many other projects. As disclosed on its security page, bZx kept control of the administrative key for the protocol initially so it could address incidents in the initial days of the relaunch — much like MakerDAO backstops system debt with the value of its token, so too does bZx's system, and bZx credits its precautions and design for resolving the incident without issue.

---

## 2. ImmuneBytes — "bZx Protocol Exploit – Sep 14, 2020 – Detailed Analysis" (rewrite)

### Incident overview

On 14 September 2020, the bZx protocol (later renamed Ooki Trade) faced a significant security incident when a bug in the iTokens duplication method was exploited, resulting in a considerable loss of funds. This was the third time bZx had faced a hack that year.

### Hack in a nutshell

- The bZx team noticed a peculiar drop in the protocol's Total Value Locked (TVL).
- They pinpointed an anomaly with the `_internalTransferFrom()` function on the iToken contract.
- The team paused minting and burning of iTokens while they determined a solution; borrowing and trading remained unaffected.
- After identifying the issue, a new version of the affected iToken contracts was launched with balances corrected for the duplications.
- The corrected code was forwarded to Peckshield and Certik for review; once vetted, minting and burning of iTokens resumed.

### The vulnerability and the damage

The glitch in the bZx iToken duplication method allowed attackers to artificially inflate their balance. The bug remained undetected through two extensive audits by prominent third-party smart contract auditing firms.

Anton Bukov from 1inch.Exchange reported that **101,778 $iETH tokens** (equivalent to about **4.7K ETH**, approximately **$1,724,900** at an ETH price of $367) were duplicated on the bZx protocol across **nine separate transactions**.

The hack led to a loss of about **$8 million**. However, bZx assured that the stolen funds came from the insurance fund, so user funds were not at risk. The assets added to the insurance fund post-incident were 219,199.66 LINK, 4,502.70 ETH, 1,756,351.27 USDT, 1,412,048.48 USDC and 667,988.62 DAI.

### Technical details

The core of the issue was the contract for bZx's iTokens. A single line of code, placed incorrectly, was the culprit. This bug allowed token duplication when a user transacted with themselves through a specific function: due to an order-of-operations error, when the sender and receiver were the same, the subtraction was rendered ineffective, letting attackers generate new tokens at will. These duplicated tokens were then cashed out for their underlying collateral.

Every ERC20 token has a `transferFrom()` function for transferring tokens. The vulnerability allowed this function to be exploited so that users could create and transfer an iToken to themselves, artificially inflating their balance. Step by step:

- The transfer function was invoked with the same `_from` and `_to` addresses.
- This was immediately followed by the `_internalTransferFrom` function being called with identical arguments.
- Having `_from` and `_to` as identical addresses led to `_balancesFrom` and `_balancesTo` being equal.
- The code decreased `_balancesFrom` and simultaneously increased `_balancesTo`, and the subsequent storage of `_balancesFromNew` and `_balancesToNew` allowed users to amplify their balance artificially.
- The fix relocated the setting of `balancesTo` to a position after the deduction from `balances[_from]`, preventing users from inflating their balance. The adjusted code was submitted to two blockchain security firms, which confirmed and approved the changes.

### Aftermath

The hacker was eventually tracked down through on-chain activity; after being identified, the hacker returned the stolen funds. bZx had established an insurance fund in anticipation of such "black swan events"; the stolen assets were debited from this fund, which typically accumulates 10% of the protocol's revenue through interest rates. Despite the return of the stolen funds, the Fulcrum protocol (developed by bZx) had only **$6 million** in TVL after the incident.

The article notes earlier incidents on bZx: 15 February 2020, about $350,000 (an oracle-manipulation attack using a 10,000 ETH flash loan); 18 February 2020, about $630,000 (a 7,500 ETH flash loan and sUSD price manipulation yielding a profit of 2,378 ETH / $633,000); and 6 November 2021, about $55 million (a compromised private key controlling deployments on Polygon and Binance Smart Chain — the contracts themselves were not breached).

---

## 3. Milo, Nielsen, Annenkov, Spitters — arXiv:2208.00758, "Finding smart contract vulnerabilities with ConCert's property-based testing framework" (Section 4 rewrite)

### Context

The paper provides three detailed case studies of smart-contract vulnerabilities and shows how property-based testing would have found them: (1) the Dexter1 token exchange, (2) the iToken, and (3) the ICO of Brave's BAT token (a new finding missed in audits). The authors implemented the testing in **ConCert**, a general executable model/specification of smart-contract execution in the Coq proof assistant, integrating the QuickChick property-based testing library.

### The iToken contract and the September 2020 hack

The iToken smart contract is an interest-accumulating ERC20 token used as part of the bZx decentralized finance platform. In September 2020 an attacker stole **$8 million** worth of cryptocurrency by exploiting a vulnerability in the iToken contract caused by a misplaced line of code (citing bZx's incident report). The vulnerability was missed by two audits of the platform.

The vulnerability was in the token's `transferFrom`, used to transfer tokens between users. The transfer logic was implemented as:

```solidity
uint256 balanceFrom = balances[from];
uint256 balanceTo   = balances[to];
balances[from] = balanceFrom.sub(amount);
balances[to]   = balanceTo.add(amount);
```

This logic would have been safe had lines 2 and 3 been swapped. To see where it goes wrong, consider the case where `from = to`: the transferred amount is subtracted from the sender's balance in line 3, but in line 4 the **original** balance of the sender is used to add the transferred amount to the sender's balance — the sender ends up gaining tokens through the self-transfer.

### Finding it with property-based testing

This bug could be found with the PBT framework by writing a test checking that the balance remains the same after a self-transfer. However, such a test would require knowing the possibility of a bug in that edge case. Instead, the authors formulate the property that **the sum of all balances should remain unchanged after a call**, with the exception of minting and burning calls.

In ConCert such a property defines `msg_is_not_mint_or_burn` (matching `mint _` and `burn _` to `false`, otherwise `true`), and `sum_balances_unchanged`, which computes the sum of `balances` before and after a successful call and checks equality (returning true if the call made no change). Running

```
QuickChick ({{msg_is_not_mint_or_burn}} iTokenContract {{sum_balances_unchanged}})
```

indeed yields a **minimal counterexample showing that self-transfers violate the property**.

The paper places this in the context of property-based testing in smart contracts: QuickChick generates pseudo-random values for the message type, populates randomly generated execution traces with pseudo-random contract calls, and minimises counterexamples. For the iToken case the relevant generator simply needs to produce transfer calls including the edge case `from = to`; because the property is stated over the *sum of all balances*, the test does not require the tester to anticipate the specific self-transfer edge case.

---

## Addendum — the registry reproduction in numbers

The registry entry `2020-09-bzx_exp` reproduces the attack on a mainnet fork at block 10,852,714:

- `mintWithEther{value: 200 ether}(attacker)` → attacker receives **199.175 iETH** (iETH has 18 decimals; `tokenPrice` at the fork is 1.004138).
- Four iterations of `loanToken.transfer(address(this), balance)` — each self-transfer doubles the balance: `199.175 → 398.35 → 796.7 → 1,593.4 → 3,186.81` iETH.
- `burnToEther(address(this), 3,186.81e18)` pays out **3,199.99 ETH** at the pool's token price; the test repays its simulated 200 ETH "flash loan" and keeps the remaining ≈3,000 ETH.
- The vulnerable lines are `LoanTokenLogicWeth.sol` lines 1137–1148 (`_balancesFrom`/`_balancesTo` cached at lines 1137–1138 before the writes `balances[_from]` at line 1144 and `balances[_to]` at line 1148), reachable from the external `transfer()` at lines 1095–1105 and `transferFrom()` at lines 1107–1122.
