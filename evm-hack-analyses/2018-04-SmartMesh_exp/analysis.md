# 2018-04 — SmartMesh (SMT) `transferProxy` integer overflow ("proxyOverflow", CVE-2018-10376)

**Incident summary:** the SmartMesh ERC20 token contract (SMT) had an unguarded `transferProxy(...)` function where the pre-update balance check computed `_feeSmt + _value` without SafeMath. If the two attacker-supplied parameters sum to zero modulo 2^256, the check passes trivially. With `_from = _to` at a zero-balance address and `_value = 0x8fff…ffff`, `_feeSmt = 0x7000…0001` (which sum to 0 mod 2^256), the function credited `_to` with `_value` and `msg.sender` with `_feeSmt` while the subtraction from `_from` was a no-op. The same flaw (called **proxyOverflow**) was found in a handful of other tokens; the attack on SMT happened on 24 April 2018, two days after batchOverflow.

| Field | Value |
|---|---|
| Date | 24 April 2018, ~19:16 UTC (PeckShield detected the SMT case at 07:16:19 p.m. UTC) |
| Chain / block | Ethereum mainnet; block 5,499,035 |
| Vulnerable contract | `SMT` (SmartMesh Token) — `0x55F93985431Fc9304077687a35A1BA103dC1e081` |
| Attacker EOA | `0xd6a09bdb29e1eafa92a30373c44b09e2e2e0651e` |
| `_from` = `_to` | `0xDF31A499A5A8358b74564f1e2214B31bB34Eb46F` |
| Attack tx | `0x1abab4c8db9a30e703114528e31dee129a3a758f7f8abc3b6494aad3d304e43f` |
| Vulnerability | Unchecked addition overflow in the balance check; `transferProxy` method ID `0xeb502d45` |
| Impact | ~5.07 × 10^58 SMT minted (`_value = 0x8fff…ffff`); exchanges suspended ERC20 deposits/withdrawals (OKEx at 15:30 GMT+8 on 25 April 2018; Huobi Pro suspended all coin deposits/withdrawals) |

## Sources (analysis articles)

1. **PeckShield** — *Integer Overflow (i.e., proxyOverflow Bug) Found in Multiple ERC20 Smart Contracts (CVE-2018-10376)*, 25 April 2018 — <https://peckshield.medium.com/integer-overflow-i-e-proxyoverflow-bug-found-in-multiple-erc20-smart-contracts-14fecfba2759> (also at <https://peckshield.com/2018/04/25/proxyOverflow/>)
2. **Verichains** — *Integer overflow, simple but not easy*, 30 April 2018 — <https://blog.verichains.io/p/integer-overflow-simple-but-not-easy-9ebbc58bbaa5>
3. **Div0** — Koh Wei Jie & Raman Shalupau, *Why You Should Verify the Tokens You Own: A Deep Dive Into 2 Vulnerable ERC20 Contracts*, 29 April 2018 — <https://www.div0.sg/post/why-you-should-verify-the-tokens-you-own>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "Integer Overflow (i.e., proxyOverflow Bug) Found in Multiple ERC20 Smart Contracts (CVE-2018-10376)" (rewrite)

On 4/24/2018 at 01:17:50 p.m. UTC, PeckShield detected an unusual **MESH** token transaction. In that transaction someone transferred a large amount of MESH — `0x8fff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff,ffff` (63 f's) — to herself, along with a huge "fee" of `0x7000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0000,0001` to the address issuing the transaction.

Another case with the same attack pattern happened to the **SMT** token at 07:16:19 UTC (24 April 2018).

Looking into the corresponding smart contract, PeckShield found that the `proxyTransfer()` function has a classic integer overflow problem. Both `_fee` and `_value` are input parameters controllable by the attacker. If `_fee + _value` happens to be **0** (the overflow case), the sanity checks on line 206 can be passed. That means the attacker can transfer a huge amount of tokens to an address (line 214) with a zero balance, and a huge fee is transferred to `msg.sender` on line 217.

From system-wide scanning PeckShield located quite a few affected ERC20 tokens, including:

| Token | Contract |
|---|---|
| MESH | `0x3ac6cb00f5a44712022a51fbace4c7497f56ee31` |
| UGToken | `0x43ee79e379e7b78d871100ed696e803e7893b644` |
| SMT | `0x55F93985431Fc9304077687a35A1BA103dC1e081` |
| SMART | `0x60be37dacb94748a12208a7ff298f6112365e31f` |
| MTC | `0x8febf7551eea6ce499f96537ae0e2075c5a7301a` |
| FirstCoin | `0x9e88770da20ebea0df87ad874c2f5cf8ab92f605` |
| GG Token | `0xf20b76ed9d5467fdcdc1444455e303257d2827c7` |
| CNY Token | `0x041b3eb05560ba2670def3cc5eec2aeef8e5d14b` |
| CNYTokenPlus | `0xfbb7b2295ab9f987a9f7bd5ba6c9de8ee762deb8` |

PeckShield reiterates that with the "code-is-law" principle there is no traditional security response mechanism to remedy vulnerable contracts; proper recovery requires coordination and support from the whole ecosystem, especially exchanges. Meanwhile they stress the importance of a thorough, comprehensive audit before deployment. Fortunately, effectively at 04/25/2018 15:30 p.m. GMT+8, OKEx suspended ERC-20 token deposits (per its announcement), and Huobi Pro also suspended deposits and withdrawals of all coins. The article points out that some affected tokens were still tradable on exchanges such as gate.io, HitBTC, YoBit and CoinExchange, and notes the risk posed by decentralised exchanges with offline trading services, which may be unable to stop attackers from laundering tokens.

---

## 2. Verichains — "Integer overflow, simple but not easy" (rewrite)

Verichains Lab analysed the proxyOverflow (CVE-2018-10376) and batchOverflow (CVE-2018-10299) vulnerabilities, and scanned all Ethereum smart contracts with more than 100 transactions, confirming that the bugs affected quite a number of smart contracts.

The article first gives the standard definition of integer overflow: an arithmetic operation produces a value outside the range representable with a given number of bits. Fixed-width integer operations are truncated — e.g. in 8-bit signed arithmetic 64 + 64 = −128, and in 8-bit unsigned arithmetic 128 + 128 = 0. More formally, if the result of `a + b` is stored in an n-bit unsigned integer `r`, then `a + b ≡ r (mod 2^n)`.

### CVE-2018-10376: proxyOverflow

The CVE describes an integer overflow in the `transferProxy` function of a SmartMesh (SMT) contract implementation that lets attackers accomplish an unauthorised increase of digital assets via crafted `_fee` and `_value` parameters, as exploited in the wild in April 2018.

The article shows the `transferProxy` method of the MESH contract. The method already has integer overflow in mind — lines 10 and 11 perform post-update balance checks to detect overflow — but the pre-update balance check on line 4 did not handle addition overflow of `_fee` + `_value`, both directly controlled by user input. With integer overflow each variable can be large enough that their truncated sum becomes small enough to satisfy the check. That was used to exploit the contract at block 5497602 (`0xa850ce29dac8cefd0cf3250486a8080ca32b0a94308b9ac3ac6639140e601344`):

```
Function: transferProxy(address _from, address _to, uint256 _value, uint256 _fee, uint8 _v, bytes32 _r, bytes32 _s)
MethodID: 0xeb502d45
[0]:  00000000000000000000000024e62761adad4e64be580efa6180282004bae866
[1]:  00000000000000000000000024e62761adad4e64be580efa6180282004bae866
[2]:  8fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff
[3]:  7000000000000000000000000000000000000000000000000000000000000001
[4]:  000000000000000000000000000000000000000000000000000000000000001b
[5]:  aebbb9bbb393b69eabc44fea38860cf7fbf274d179b37a1d6444569b734f17f3
[6]:  16565f08cb904fe6c00ff33618acc13ca6bd269150353648851525beb9d048ec
```

With that input, `_value` is `0x8fff…ffff` and `_fee` is `0x7000…0001`, which sum to 0 in 256-bit unsigned arithmetic.

### CVE-2018-10299: batchOverflow

The CVE describes an integer overflow in the `batchTransfer` function of the Beauty Ecosystem Coin (BEC) contract that lets attackers achieve an unauthorised increase of digital assets by providing two `_receivers` arguments together with a large `_value`, as exploited in the wild in April 2018.

Here the overflow is a multiplication on line 3: with a large enough `_value` and `cnt`, the computed `amount` becomes small enough to exploit the contract, as in block 5512547 (`0x8f7dbac45a4b8a5374b736ccff1b79f6ef95467029acb86edab5f36d9e44418a`, the MTC contract):

```
Function: batchTransfer(address[] _receivers, uint256 _value)
MethodID: 0x83f12fec
[0]:  0000000000000000000000000000000000000000000000000000000000000040
[1]:  8000000000000000000000000000000000000000000000000000000000000000
[2]:  0000000000000000000000000000000000000000000000000000000000000002
[3]:  0000000000000000000000004473c6396eba3d737f953a8849b0f4296be8c3e7
[4]:  00000000000000000000000066f471fd1c471bb3ee15d81a3cea4a7f21282355
```

That input sent `_value = 0x8000…0000` and `_receivers` as an array of length 2, making `amount = 0x8000…0000 × 2 = 0`.

### Affected contracts

Using its internal tool, Verichains Lab scanned all Ethereum smart contracts with more than 100 transactions and found the bugs affect quite a number of them.

`batchTransfer`:

- CryptoBotsBattle (CBTB) — `0x4daa9dc438a77bd59e8a43c6d46cbfe84cd04255`
- UPCToken (UPCT) — `0x9cddb488d39821f06057dfb0f7885964da3d801b`
- UPCToken (UPC) — `0xc40adca098945a87738f8f24ac38c9dd46730c45`
- MTC — `0x0ec4207aa379dfcd9239e987530b95a55178e5eb`
- BeautyChain (BEC) — `0xc5d105e63711398af9bbff092d4b6769c82f793d`

`transferProxy`:

- MeshBox (MESH) — `0x01f2acf2914860331c1cb1a9acecda7475e06af8`
- M2C Mesh Network (MTC) — `0x8febf7551eea6ce499f96537ae0e2075c5a7301a`
- M2C Mesh Network (mesh) — `0x3ac6cb00f5a44712022a51fbace4c7497f56ee31`
- SmartMesh (SMT) — `0x55F93985431Fc9304077687a35A1BA103dC1e081`
- UG Token (UGT) — `0x43ee79e379e7b78d871100ed696e803e7893b644`

They also found a contract with a similar vulnerability but whose method could only be called by an admin: Beercoin (`0x7367a68039d4704f30bfbf6d948020c3b07dfc59`).

Verichains' final word: integer overflow is an old problem — simple, but not easy to handle correctly. They strongly recommend using standardised libraries such as SafeMath and getting a high-quality security audit for all smart contracts before deployment.

---

## 3. Div0 — "Why You Should Verify the Tokens You Own: A Deep Dive Into 2 Vulnerable ERC20 Contracts" (rewrite)

The prices of two crypto tokens — BeautyChain and SmartMesh — crashed dramatically this week after one or more attackers exploited bugs in their smart contracts to generate huge amounts of tokens out of thin air, massively diluting token supplies. These events could have been easily avoided. The post describes the attacks, illustrates them with Solidity code examples, and argues the hacks are a wake-up call for token investors and developers to be more cognizant and diligent about smart-contract security.

### What happened

On 25 April 2018, some cryptocurrency exchanges halted deposits, withdrawals and trades of at least two ERC20 tokens — BeautyChain and SmartMesh — citing reports that the tokens had a security vulnerability in their smart contracts. The contracts had already been attacked to create huge numbers of tokens out of thin air, and suffered sharp price drops: the Bitcoin-denominated price of one of these tokens fell more than 90% in a single hour before trading was suspended.

Integer overflow is not new; it is easily preventable and is commonly listed in smart-contract security guides. Libraries that prevent such attacks are freely available. Yet vulnerable contracts abound. One security researcher had already located at least 10 tokens affected by this particular bug. In fact, the same vulnerability had been infamously used by scammers to massively inflate the supply of their token and sell it on exchanges. Had the developers been aware of these well-known exploits and acted in good faith, the attacks might not have occurred.

### How the attacks worked

Integer overflow or underflow happens when a variable exceeds the maximum or minimum of its data type: the value wraps around to the other end of the range. The article gives the example of a function that always returns true: with `max = 2^256 - 1`, the result of `x + max` wraps around to `x - 1` (their example: 499 instead of 500 + 2^256 - 1). Underflow works the same way in reverse.

### The SmartMesh Token Contract Bug

The vulnerable function in the SmartMesh token contract (`0x55f93985431fc9304077687a35a1ba103dc1e081`) is `transferProxy`. An attacker exploited it in transaction `0x1abab4c8…`:

```
transferProxy(address _from, address _to, uint256 _value, uint256 _feeSmt, uint8 _v, bytes32 _r, bytes32 _s)
MethodID: 0xeb502d45
[0]:  000000000000000000000000df31a499a5a8358b74564f1e2214b31bb34eb46f
[1]:  000000000000000000000000df31a499a5a8358b74564f1e2214b31bb34eb46f
[2]:  8fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff
[3]:  7000000000000000000000000000000000000000000000000000000000000001
[4]:  000000000000000000000000000000000000000000000000000000000000001b
[5]:  87790587c256045860b8fe624e5807a658424fad18c2348460e40ecf10fc8799
[6]:  6c879b1e8a0a62f23b47aa57a3369d416dd783966bd1dda0394c04163a98d8d8
```

The transaction occurred at block 5499035. At that point on-chain, `balances[_from]` (`0xdf31a49…`) had 0 tokens, `balances[_to]` (`0xdf31a49…`) had 0 tokens and `balances[msg.sender]` (`0xd6a09bd…`) had 0 tokens. `_value` is `0x8ffff…` and `_feeSmt` is `0x70000…1`: the addition of the two overflows to 0 (`0x8ffff…f + 0x70000…1 = 0`).

The first `if` statement checks `balances[_from] < _feeSmt + _value`. Because `balances[_from]` is 0 and `_feeSmt + _value` is also 0, the condition is false (0 < 0 is false) and `revert()` is not triggered — this check passes.

The second check is:

```solidity
if (balances[_to] + _value < balances[_to] || balances[msg.sender] + _feeSmt < balances[msg.sender]) revert();
```

The author probably meant this as an overflow check, but at this point no overflow happens: `balances[_to]` is 0 so `balances[_to] + _value < balances[_to]` is false; `balances[msg.sender]` is 0 so `balances[msg.sender] + _feeSmt < balances[msg.sender]` is false. Both conditions are false and `revert()` is not triggered. The state variables are then modified:

- `balances[_to] += _value;` gives the owner of `_to` a massive number of tokens;
- `balances[_from] -= _value + _feeSmt;` makes the owner of `_from` lose 0 tokens.

### The BeautyChain Token Contract Bug

While the authors of the BeautyChain token contract (`0xc5d105e63711398af9bbff092d4b6769c82f793d`) used the SafeMath library — whose functions prevent overflow exploits if used correctly — they did not use it on one particular line of `batchTransfer`:

```solidity
uint256 amount = uint256(cnt) * _value;
```

In the transaction used to trigger the exploit (`0xad89ff16fd1ebe3a0a7cf4ed282302c06626c1af33221ebe0d3a470aba4a660f`), the overflow occurs when `_value` is multiplied by `uint256(cnt)`: `cnt == 2` and `_value == 0x8000000000000000000000000000000000000000000000000000000000000000`, so `amount` overflows and becomes exactly 0. The second `require()` therefore does not throw, and the balance state variable is massively incremented in the for loop. Whoever exploited this was very smart to realise that a particular combination of inputs would cause the require statements or SafeMath functions not to throw while still allowing the exploit; a careless auditor would simply have assumed that the mere presence of SafeMath library functions made `batchTransfer` secure.

### A Wake-Up Call

A common refrain is that if you don't own your private keys you don't own your coins. That advice isn't enough for tokens, because tokens are only as secure as the smart contracts that define them: don't trust, verify. You have to keep your private keys safe *and* verify that the code underlying your tokens is free from vulnerabilities.

Exchanges are in a tough spot: the only way to be sure customers' funds are safe is to audit every single line of code for every tradable token — tedious but necessary. Nor is the situation ideal for investors, who face losing money to undiscovered subtle bugs; laypersons are unequipped to audit contracts and have little choice but to trust developers. Ironically, this is at odds with the financial disintermediation and trustlessness that cryptocurrencies promise.

Developers must be competent and diligent to secure investors' funds, and investors must be aware of the pitfalls of poorly implemented tokens; the only way to be sure is to verify the code yourself. (Authors: Koh Wei Jie, a full-stack smart-contract developer based in Singapore, and Raman Shalupau, who runs Crypto Jobs List. They note they independently identified the SmartMesh bug themselves, while the BeautyChain bug was discovered earlier by someone else who wrote about it in Mandarin.)
