# 2017-07 — Parity Multisig Wallet, first hack (unprotected `initWallet`)

**Incident summary:** the Parity multisig wallet (Parity 1.5+, `WalletLibrary` / `enhanced-wallet.sol`) split its logic between a thin proxy `Wallet` and a shared `WalletLibrary` library contract. The proxy's fallback forwarded *any* calldata to the library with `delegatecall`, and the library's `initWallet(...)` function—intended to be called once from the proxy's constructor—had no access control and no "already initialised" guard. Anyone could re-run the initialisation against a live, funded wallet, make themselves the sole owner, and then call `execute(...)` to drain it. Three ICO wallets were drained.

| Field | Value |
|---|---|
| Date | 19 July 2017 (as of 12:19 pm UTC the attacker had drained 153,037 ETH) |
| Chain / block | Ethereum mainnet; registry PoC forks at block 4,043,799 |
| Vulnerable contracts | `WalletLibrary` — `0xa657491C1e7F16AdB39B9b60E87BbB8d93988bc3`; wallet proxy `Wallet` — `0xBEc591De75b8699A3Ba52F073428822d0Bfc0D7e` |
| Attacker EOA | `0xB3764761E297D6f121e79C32A65829Cd1dDb4D32` |
| Attack transactions (registry) | re-initialise: `0x9dbf0326a03a2a3719c27be4fa69aacc9857fd231a8d9dcaede4bb083def75ec`; drain: `0xeef10fc5170f669b86c4cd0444882a96087221325f8bf2f55d6188633aa7be7c` |
| Loss | 153,037 ETH (~$30M) across three wallets: Edgeless Casino 26,793 ETH, Swarm City 44,055 ETH, æternity 82,189.93 ETH. The registry PoC reproduces the 82,189.932605820062911880 ETH æternity wallet `0xBEc591…`. |
| White-hat rescue | A white-hat group (MEH-WH) swept the remaining vulnerable wallets into `0x1dba1131000664b884a1ba238464159892252d3a`, recovering $78M worth of tokens (half of it BAT and ICONOMI) plus 377,105+ ETH (~$72M) |

## Sources (analysis articles)

1. **OpenZeppelin** — Santiago Palladino, *The Parity Wallet Hack Explained*, 19 July 2017 — <https://www.openzeppelin.com/news/on-the-parity-wallet-multisig-hack-405a8c12e8f7>
2. **IC3 / Hacking Distributed** — Lorenz Breidenbach, Phil Daian, Ari Juels, Emin Gün Sirer, *An In-Depth Look at the Parity Multisig Bug*, 22 July 2017 — <http://hackingdistributed.com/2017/07/22/deep-dive-parity-bug/> (archived copy used for reading: <https://web.archive.org/web/20190101063606/http://hackingdistributed.com/2017/07/22/deep-dive-parity-bug/>)

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own, not a verbatim copy). The original articles at the links above are the authoritative text.

---

## 1. OpenZeppelin — "The Parity Wallet Hack Explained" (rewrite)

### Summary

- A vulnerability in the Parity Multisig Wallet, version 1.5 and later, let an attacker steal more than 150,000 ETH (roughly $30M USD).
- Users of the affected wallet contract are told to move their funds to a different wallet immediately.
- OpenZeppelin's own MultiSig wallet is not affected by the vulnerability.

At the time of writing (19 July 2017), this was the second-largest hack by amount of ETH stolen in Ethereum's history. By 12:19 pm UTC the attacker's account (`0xb3764761e297d6f121e79c32a65829cd1ddb4d32`) had drained 153,037 ETH from three high-profile multi-signature contracts that held funds from past token sales. The issue was first reported by the Parity team, and the affected MultiSig wallet contract was part of Parity's software suite (`enhanced-wallet.sol` in the Parity repository). As soon as OpenZeppelin learned of the vulnerability they analysed the cause to check whether their own multisig implementation was affected; it was not.

### The attack explained

The attacker sent two transactions to each affected contract:

1. the first (`0x9dbf0326a03a2a3719c27be4fa69aacc9857fd231a8d9dcaede4bb083def75ec`) to take exclusive ownership of the MultiSig;
2. the second (`0xeef10fc5170f669b86c4cd0444882a96087221325f8bf2f55d6188633aa7be7c`) to move all of its funds.

The first transaction is a call to `initWallet`, defined at line 216 of `WalletLibrary`:

```solidity
function initWallet(address[] _owners, uint _required, uint _daylimit) {
  initDaylimit(_daylimit);
  initMultiowned(_owners, _required);
}
```

The function was probably created to pull the wallet's constructor logic out into a separate library—conceptually similar to the proxy-library pattern OpenZeppelin had discussed before. The `Wallet` contract forwards every unmatched function call to the library through `delegatecall`, at line 424 of `Wallet`:

```solidity
function() payable {
  // just being sent some cash?
  if (msg.value > 0)
    Deposit(msg.sender, msg.value);
  else if (msg.data.length > 0)
    _walletLibrary.delegatecall(msg.data);
}
```

As a result, **all public functions of the library are callable by anyone**, including `initWallet`, which can change the contract's owners. `initWallet` had no check preventing it from being called after the contract had already been initialised.

The attacker exploited this in the first transaction: the call changed the contract's `m_owners` state variable to a one-element list containing only the attacker's address, with only one confirmation required to execute any transaction. The decoded calldata of that transaction (`initWallet(address[] _owners, uint256 _required, uint256 _daylimit)`, method ID `0xe46dcfeb`) was:

```
[0]: 0x60                                // offset of the _owners array
[1]: 0                                   // _required = 0
[2]: 0x116779808c03e4140000              // _daylimit = 82,189 ETH
[3]: 0x1                                 // owners array length = 1
[4]: 0xb3764761e297d6f121e79c32a65829cd1ddb4d32   // owners[0] = attacker
```

After that, it only remained to invoke the `execute` function (`execute(address _to, uint256 _value, bytes _data)`, method ID `0xb61d27f6`) to send all the funds to an account the attacker controlled:

```
[0]: 0xb3764761e297d6f121e79c32a65829cd1ddb4d32   // _to = attacker
[1]: 0x116779808c03e4140000                       // _value = 82,189 ETH
[2]: 0x60                                         // offset of _data
[3]: 0x0                                          // _data length = 0
[4]: 0x0
```

The execution was automatically authorised because the attacker was then the only owner of the multisig, which effectively drained the contract of all its funds.

### The solution

The attack could have been prevented either by not extracting the constructor logic into the library contract at all, or — better — by **not using `delegatecall` as a catch-all forwarding mechanism**. The recommended pattern is to explicitly define which library functions may be invoked externally on the wallet contract.

Abstracting logic into a shared library is a genuinely useful technique: it improves code reusability and reduces gas costs of deployment. But the attack makes clear that the Ethereum ecosystem needs a set of best practices and standards so that these coding patterns are implemented effectively and securely; otherwise the most innocent-looking bug can have disastrous consequences. OpenZeppelin said it was working on a solution based on its experience building OpenZeppelin and on its many security audits, with more details to follow.

---

## 2. IC3 / Hacking Distributed — "An In-Depth Look at the Parity Multisig Bug" (rewrite)

### Context

The article came out of the IC3–Ethereum bootcamp, which brought together Ethereum Foundation developers, IC3 students and faculty, and people from industry and academia. On the last day, an Ethereum wallet rescue group (with help from a couple of IC3 members) scrambled to respond when 153,037 Ether (worth $30M+) was stolen from three large Ethereum multisig wallet contracts.

"MultisigExploit-Hacker" (MEH) exploited a vulnerability in the Parity 1.5 client's multisig wallet contract. A fairly straightforward attack let the hacker take ownership of a victim's wallet in a single transaction; the attacker could then drain the funds. The victims were three ICO projects: Edgeless Casino, Swarm City, and æternity.

### How the attack worked

Many reports described the vulnerability as the simple omission of an "internal" modifier that, under Solidity's default-public policy, let anyone take over an existing wallet. Adding the right modifiers would indeed have prevented the attack, but the attack is somewhat more clever than that description suggests.

The vulnerable MultiSig wallet was split into two contracts to reduce the size of each wallet and save gas: a library contract called `WalletLibrary` and an actual `Wallet` contract that uses the library. In the article's simplified illustration, `WalletLibrary` holds the wallet's state and logic (owner, `initWallet(address _owner)` intended to be called by the constructor, `changeOwner`, a payable fallback, and `withdraw` which only lets the owner withdraw), while `Wallet` stores the library address, calls `initWallet` via `delegatecall` in its constructor, forwards `withdraw` via `delegatecall`, and in its fallback function executes `_walletLibrary.delegatecall(msg.data)`.

The key is `delegatecall`: it executes the library's code **in the environment (and with the storage) of the calling contract**. The library code runs, but any storage writes go to the client contract's storage, not the library's. It is as if the library's code had been pasted into the client that issues the `delegatecall`.

At the EVM level a contract is a single program taking a variable-length binary blob as input. A transaction supplies an address and some data; if the address holds code, the start of the code contains a jump-table-like structure and the data's function selector — e.g. `bytes4(sha3("initWallet(address)"))` for a function taking an address — indexes the jump to the right code. `Wallet`'s constructor delegates initialisation of state to `WalletLibrary`, `withdraw` delegates its work to the library, and the fallback function — Solidity's default handler for data that matches no function in the lookup table — again delegates to the library and forwards whatever data came with the call. That data forwarding also exposes the library's `changeOwner` function, making it possible to change the wallet's owner.

`Wallet` was therefore completely vulnerable. `initWallet` only runs in `Wallet`'s constructor (which can run only once, when the wallet is created), and `Wallet` itself has no `initWallet` function, so a call carrying that selector should not match anything. But the fallback implementation changes that: when an attacker calls `Wallet.initWallet(attacker)`, no function matches, so the fallback delegates to `WalletLibrary` passing the selector for `initWallet(address)` and the attacker's address. `WalletLibrary` finds its matching `initWallet` and runs it **in the context of `Wallet`**, setting the wallet's owner to the attacker. The attacker is now the owner and can withdraw funds at will.

The article notes that one use of such "generic forward" behaviour could be upgradeability — letting the owner change the library address while keeping the wallet's address and funds; but in Parity's contract the forwarding was likely done only to save gas (the contract is not upgradeable, and all forwards could have been made explicit at compile time). The implicit default forwarding exposed functions like `revoke` that were not explicitly listed.

In reality `initWallet` was more complicated and took more parameters, but the principle is the same. The article points to one of the attacker's `initWallet` calls (`0xff261a49c61861884d0509dac46ed67577a7d48cb73c2f51f149c0bf96b29660`), followed immediately by a withdrawal (`0x0e0d16475d2ac6a4802437a35a21776e5c9b681a77fef1693b0badbb6afdb083`) that earned 26,793 ETH (~$6.1M) — "not bad for two function calls and 60 cents in gas cost".

Counterfactuals: if `initWallet` had been marked `internal`, there would be no corresponding jump-table entry and it could not be called from outside; and if it had checked for double-initialisation there would also have been no problem. The article notes the added confusion that certain functions meant to be externally callable are marked `external`, so one could easily assume functions not marked `external` are not visible from outside. In Parity's patch, a modifier was added to a helper function of the wallet initialisation to throw if the initialisation was called again.

### The response

A white-hat recovery team (MEH-WH) identified and drained all remaining vulnerable wallets into the address `0x1dba1131000664b884a1ba238464159892252d3a`, recovering $78 million worth of tokens (half of the value being BAT and ICONOMI) plus 377,105+ ETH (around $72 million). The funds were to be returned to their owners via new multisigs with the same settings as the old ones but with the vulnerability removed, as noted on r/ethereum: "If you hold a multisig contract that was drained, please be patient. [The MEH-WH] will be creating another multisig for you that has the same settings as your old multisig but with the vulnerability removed and will return your funds to you there."

The stolen funds, by contrast, are in all likelihood unrecoverable. The community cannot easily do a hard fork as it did for The DAO: The DAO had a built-in 34-day delay during which the stolen funds were locked in the contract and could be recovered. MEH only needs to find compliant exchanges to cash out — or convert to ZEC to keep the funds with full anonymity. The hacker had already cashed out small amounts, e.g. a roughly 50 ETH transaction through Changelly (`0x774fe88a114804eb8484df7b716f381d4b6bae0e7d145d5f820c16c8097bd42b`). Unless the hacker slips up, the community has to accept the loss — larger than in any U.S. bank robbery — and the identity of the thief remains an enduring mystery. None of the ten bootcamp projects involved stealing ETH from multisig wallets, the authors joke.

### Lessons

Looking at the history of the vulnerable contract in Parity's GitHub repository: the contract was first added as a complete blob of code on 16 December 2016 (commit `63137b`), edited extensively once on 7 March (commit `4d08e7b`, the version referenced by the sources), and then not touched until the attack. Because it was originally added as one big blob, it was likely copied from somewhere else, which makes its development provenance unclear. The first version already contained the vulnerable code. Another multisig contract had an analogous bug from a missing function modifier (the authors had written about it two days earlier).

The authors draw several lessons:

- Solidity should adopt a **default-private** visibility for contract functions; this change alone would likely have prevented this exploit and similar ones. It could be an opportunity to batch other usability and safety changes, additional types, and source-level versioning.
- More generally, the attack was a result of security's oldest enemy: **complexity**. The missing function modifiers would likely have been noticed had `Wallet` been a single contract instead of delegating to `WalletLibrary`; and even without the modifier, `Wallet` would not have been vulnerable if its fallback had not unconditionally forwarded arbitrary calldata to the library, exposing unexpected functions able to modify `Wallet`'s data.
- The specific attack might not have been caught by testing as most developers implement it, because the vulnerability was not incorrect behaviour of a function but the unexpected exposure of a correct function to the public. The authors still strongly recommend thorough testing, and a test policy that includes testing function visibility on every function would have exposed the issue.
- A rigorously followed best-practices guide for testing and review should require that visibility assumptions be made explicit and tested. It is still common to see large contracts deployed with only a handful of unit tests, little reasoning about inter-contract interaction, and tests that do not even achieve full statement or decision coverage. Best practices for high-level tooling and language design for smart contracts remain an open problem.

The article notes that Parity published a post-mortem with a high-level overview of the attack and its planned steps, and that many of its conclusions agree with the authors' own.

Acknowledgements: Everett Hildenbrandt of the KEVM project for feedback and suggestions on explaining the attack.
