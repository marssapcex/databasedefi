# 2018-04 — BeautyChain (BEC) `batchTransfer` integer overflow ("batchOverflow", CVE-2018-10299)

**Incident summary:** BeautyChain's ERC20 token contract (BEC) contained a `batchTransfer(address[] _receivers, uint256 _value)` function. The total to debit was computed as `uint256 amount = uint256(cnt) * _value;` without using SafeMath on that line, even though the contract used SafeMath elsewhere. With two receivers (`cnt == 2`) and `_value == 0x8000...0000` (2^255), the multiplication overflows to `amount == 0`, so the balance check passes and the loop credits each receiver with `_value` tokens out of thin air (2 × 2^255). On 22 April 2018 an attacker did exactly that, minting an astronomically large amount of BEC and dumping it on an exchange; the price collapsed and the contract was paused.

| Field | Value |
|---|---|
| Date | 22 April 2018, ~03:28 UTC (PeckShield alarm at 03:28:52 UTC) |
| Chain / block | Ethereum mainnet; block 5,483,642 (registry PoC fork block) |
| Vulnerable contract | `BecToken` (BEC) — `0xC5d105E63711398aF9bbff092d4B6769C82F793D` |
| Attacker EOA / tx sender | `0xb4D30Cac5124b46C2Df0CF3e3e1Be05f42119033` |
| Minted-token recipients | `0xb4D30Cac5124b46C2Df0CF3e3e1Be05f42119033` and `0x0e823fFE018727585EaF5Bc769Fa80472F76C3d7` |
| Attack tx | `0xad89ff16fd1ebe3a0a7cf4ed282302c06626c1af33221ebe0d3a470aba4a660f` |
| Vulnerability | Unchecked 256-bit multiplication overflow; function selector `batchTransfer` = `0x83f12fec` |
| Impact | 2 × 2^255 ≈ 1.16 × 10^59 BEC minted; exchanges (OKEx first, at 16:12 GMT+8) suspended BEC withdrawal and trading; market value collapsed; the BEC team announced a patched contract relaunch and, with OKEx, a trade rollback to 13:18 on 22 April 2018 |

## Sources (analysis articles)

1. **PeckShield** — *New batchOverflow Bug in Multiple ERC20 Smart Contracts (CVE-2018-10299)*, 22 April 2018 — <https://peckshield.medium.com/alert-new-batchoverflow-bug-in-multiple-erc20-smart-contracts-cve-2018-10299-511067db6536> (also at <https://peckshield.com/2018/04/22/batchOverflow/>)
2. **SlowMist** — *SlowMist: BEC Smart Contract Unlimited Token Transfer Vulnerability Analysis and Warning* (2018) — <https://slowmist.medium.com/slowmist-bec-smart-contract-unlimited-token-transfer-vulnerability-analysis-and-warning-114796a5c905>
3. **SECBIT** — p0n1, *A disastrous vulnerability found in smart contracts of BeautyChain (BEC)*, 23 April 2018 — <https://medium.com/secbit-media/a-disastrous-vulnerability-found-in-smart-contracts-of-beautychain-bec-dbf24ddbc30e>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "New batchOverflow Bug in Multiple ERC20 Smart Contracts (CVE-2018-10299)" (rewrite)

Building on earlier work analysing EOS tokens, PeckShield had developed an automated system to scan and analyse Ethereum-based (ERC-20) token transfers. The system automatically raises alerts when suspicious transactions occur, e.g. involving unreasonably large token amounts.

On 4/22/2018 at 03:28:52 a.m. UTC the system raised an alarm about an unusual **BEC** token transaction. In that transaction someone transferred an extremely large amount of BEC — `0x8000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000` (63 zeros). In fact there were two such large transfers, each involving the same amount of tokens from the same BeautyChain contract but going to two different addresses.

The anomaly prompted PeckShield to look into the smart contract code. Their study showed the transfer came from an "in-the-wild" attack exploiting a previously unknown vulnerability in the contract, which they named **batchOverflow** — essentially a classic integer overflow issue.

The vulnerable function is `batchTransfer`. On line 257 the local variable `amount` is computed as the product of `cnt` and `_value`. The second parameter, `_value`, can be an arbitrary 256-bit integer, e.g. `0x8000,0000,...` (63 zeros). By passing two `_receivers` into `batchTransfer()` with that extremely large `_value`, an attacker can overflow `amount` and make it zero. With `amount` zeroed, the attacker can pass the sanity checks on lines 258–259 and make the subtraction on line 261 irrelevant. Then, on lines 262–265, the balance of each of the two receivers is increased by the extremely large `_value`, "without costing a dime in the attacker's pocket".

PeckShield then ran its system to scan other contracts and found that **more than a dozen ERC20 contracts** were also vulnerable to batchOverflow. To demonstrate, they successfully transacted with one vulnerable contract (one not tradable on any exchange) as a proof-of-concept exploit.

At the time of writing, PeckShield had made efforts to contact the teams owning the vulnerable contracts. But with the "code-is-law" principle in Ethereum there is no traditional well-known security response mechanism to remedy these vulnerable contracts, and as a third-party independent security team they were not in a position to suspend trading of vulnerable tokens on exchanges. Fortunately, effectively at 4:12 p.m. GMT+8, OKEx announced it was suspending the withdrawal and trading of BeautyChain (BEC), a batchOverflow-affected token. However, other exchanges also need to be coordinated, and other tradable tokens vulnerable to batchOverflow still exist. The presence of decentralised exchanges with offline trading services could pose additional challenges, as they cannot even stop attackers from laundering their tokens.

PeckShield also warns of further serious risks: it is very likely an attacker could possess a huge amount of tokens by exploiting these vulnerable contracts. What if she went to a cryptocurrency exchange and started trading those tokens for ETH, BTC or USD? With an amount of tokens likely larger than the `totalSupply` in circulation, the attack might easily manipulate the price of related cryptocurrencies — the article likens this to the recent Binance/Viacoin incident, in which a criminal crew drove up Viacoin by controlling Binance customers' accounts. (PeckShield Inc. is a blockchain security company offering smart-contract auditing and other services.)

---

## 2. SlowMist — "BEC Smart Contract Unlimited Token Transfer Vulnerability Analysis and Warning" (rewrite)

According to an OKEx announcement, abnormal transactions occurred in BEC around 13:00 on 22 April. The SlowMist security team immediately conducted an analysis and discovered a vulnerability in the `batchTransfer` function of the BEC smart contract (`0xc5d105e63711398af9bbff092d4b6769c82f793d`) that led to the abnormal transactions.

Attackers could pass in a large `_value` that made `cnt * value` exceed the maximum value of `uint256`, causing an overflow that set the total `amount` to 0. This allowed the attacker's account to avoid transferring any BEC while still letting the receivers obtain a large amount of BEC.

The SlowMist team recommends that smart-contract developers carefully verify whether the total amount transferred out is greater than 0 when doing batch transfers, and perform the `balances[msg.sender].sub(value)` operation inside the for loop. They advise other smart-contract issuers to self-examine promptly, since this type of vulnerability is both irreversible and destructive. SlowMist describes itself as a blockchain security firm established in January 2018, founded by a team with over ten years of network security experience, whose clients have included exchanges and wallet providers such as Huobi, OKX, Binance, imToken and others.

---

## 3. SECBIT — p0n1, "A disastrous vulnerability found in smart contracts of BeautyChain (BEC)" (rewrite)

The BeautyChain team announced on 22 April that BEC tokens had experienced abnormal fluctuations; the team was alerted when attackers were dumping a huge amount of BECs on an exchange. The attackers had successfully obtained `10^58` BECs by exploiting an integer overflow vulnerability. The contract (`0xc5d105e63711398af9bbff092d4b6769c82f793d`) is an extension of a standard EIP20 token contract, and the bug is easy to find in the `batchTransfer()` function.

`batchTransfer(..)` lets a user make multiple transfers to different recipients in one step. The first argument is a dynamic array of addresses and the second is the amount of tokens sent to each. Two `require` checks try to ensure the sender's balance is valid. One line is obviously susceptible to integer overflow:

```solidity
uint256 amount = uint256(cnt) * _value;
```

In the attack, the hacker invoked the function with an array of length 2 and `_value = 0x8000000000000000000000000000000000000000000000000000000000000000`. Under the Ethereum ABI encoding, the first `uint256` of the argument block points to the dynamic array, whose data actually starts at the third `uint256` with the array length (2), followed by the two addresses. Thus `amount` becomes zero, which is less than any balance, so the checks pass. In the loop each of the two receivers receives `0x8000000000000000000000000000000000000000000000000000000000000000` BEC. In theory, the bug allows users to withdraw unlimited BEC.

The attacking transactions can be found at `0xad89ff16fd1ebe3a0a7cf4ed282302c06626c1af33221ebe0d3a470aba4a660f`.

The stolen tokens could have caused disaster: the price of BEC at that time was about $0.3 each. Fortunately the hacker hadn't sold much before the dev team paused the contract. The market reacted with a price plunge. The next day (23 April) the BEC dev team announced it would relaunch a patched contract. Quoted from their announcement: "We will release new smart contracts as soon as possible. In order to safeguard the interests of everyone, we have reached an agreement with the OKEx Exchange. The trade fair will roll back to 13:18 on April 22; after this time all transactions generated in the Beauty Chain will be Cancellation …"

But that is not the end of the story. SECBIT scanned all deployed smart contracts for the function signature `0x83f12fec` and found 12 more contracts identical to the buggy BEC contract; some belong to different dev teams. They signalled them by email. It is odd: presumably all the code might be from the same author, who unintentionally (or intentionally?) left only this important line of code unprotected by SafeMath — at least the author knew about integer overflow issues.

SECBIT concludes that smart-contract vulnerabilities will unsurprisingly grow as dApps gain developers and users. Even though smart contracts are small, their intrinsic complexity comes from both the language and the blockchain system; contracts need to be audited, or even formally verified. In this case integer overflow is the origin, and the result is that the token's total supply can be increased without limit. (SECBIT was founded by a group of cryptocurrency enthusiasts doing research on smart-contract security, smart-contract formal verification, crypto-protocols, compilation, contract analysis, game theory and crypto-economics.)
