# 2017-11 — Parity WalletLibrary self-destruct (funds frozen / "accidentally killed")

**Incident summary:** after the July 2017 hack, Parity added an `only_uninitialized` modifier to `initWallet`, which checked `m_numOwners > 0`. That check reads the storage of whichever contract the code is running in. But the *shared library contract itself* (`WalletLibrary` at `0x863DF6BFa4469f3ead0bE8f9F2AAE51c91A907b4`) had never been initialised, so its own `m_numOwners` was zero. A GitHub user, `devops199`, sent `initWallet` directly to the library contract, became its sole owner, then called `kill(address)` — which executed `selfdestruct`. Because every thin Parity wallet deployed after the July patch `delegatecall`s into that single library, destroying the library's code made all of them unable to execute any action: 587 wallets holding 513,774.16 ETH (plus other tokens) were frozen.

| Field | Value |
|---|---|
| Date | 6 November 2017, 14:33:47 UTC |
| Chain / block | Ethereum mainnet; incident block ≈ 4,501,969 (registry PoC forks at 4,501,735) |
| Vulnerable contract | `WalletLibrary` — `0x863DF6BFa4469f3ead0bE8f9F2AAE51c91A907b4` |
| Attacker / beneficiary | `devops199` — `0xae7168deb525862f4fee37d987a971b385b96952` |
| Attack transactions | `initWallet`: `0x05f71e1b2cb4f03e547739db15d080fd30c989eda04d37ce6264c5686e0722c9`; `kill`: `0x47f7cff7a5e671884629c93b368cb18f58a993f4b19c2a53a8662e3f1482f690` |
| Loss | 513,774.16 ETH frozen across 587 wallets (≈ $150M at the time; OpenZeppelin's article estimates losses "may total over 500,000 ETH ($150 million USD), including over 300,000 ETH from the Web3 Foundation team"). Not stolen — unrecoverable without a fork or a recovery mechanism. |
| Bug class | Uninitialised shared library + unchecked initialiser (the modifier was added, but the library's own storage was never initialised) + ungated `suicide`/`selfdestruct` |

## Sources (analysis articles)

1. **OpenZeppelin** — Santiago Palladino, *The Parity Wallet Hack Reloaded*, 7 November 2017 — <https://www.openzeppelin.com/news/parity-wallet-hack-reloaded>
2. **Trail of Bits** — Bernhard Mueller (creator of Mythril/MythX), *What Caused the Accidental Killing of the Parity Multisig Wallet & How to Detect Similar Bugs*, HackerNoon, 8 November 2017 — <https://hackernoon.com/what-caused-the-latest-100-million-ethereum-bug-and-a-detection-tool-for-similar-bugs-7b80f8ab7279>
3. **Solidified** — Christopher Durr, *Parity Hack: How It Happened, And Its Aftermath*, 17 November 2017 — <https://medium.com/solidified/parity-hack-how-it-happened-and-its-aftermath-9bffb2105c0>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. OpenZeppelin — "The Parity Wallet Hack Reloaded" (rewrite)

On 7 November 2017 the Ethereum community witnessed what appeared to be a major attack on the Parity MultiSig contract, following a previous hack in July. Estimated losses may total over 500,000 ETH ($150 million USD), including over 300,000 ETH from the Web3 Foundation team. OpenZeppelin notes that others had covered the story (including a post by Springrole) and says it will focus on the technical details.

### A quick recap

The Parity MultiSig wallet is structured as a very thin contract that delegates all calls to a main library contract through a `delegatecall` in its fallback function:

```solidity
  // gets called when no other function matches
  function() payable {
    // just being sent some cash?
    if (msg.value > 0)
      Deposit(msg.sender, msg.value);
    else if (msg.data.length > 0)
      _walletLibrary.delegatecall(msg.data);
  }
```

It is critical to understand how `delegatecall` works: it runs the library's code **in the context of the calling contract's storage**. Whenever a thin wallet delegates to the library, the library code refers to the calling contract's storage, not the library's, and it preserves the original `msg.sender` and `msg.value` — effectively as if the library code had been inlined into the calling contract. This lets every deployed wallet reuse the same code, greatly reducing deployment gas costs. (OpenZeppelin notes it is developing similar ideas for the zeppelin_os kernel.)

Since all functions in the library need to be callable from the thin wallet contracts, they **all need to be public**. This includes `initWallet`, which was used in the constructor to initialise the wallet's state.

July's attack exploited exactly that: `initWallet` was public and **had no modifiers to prevent anyone from invoking it**. The attacker simply invoked `initWallet` on its targets, resetting the ownership to an address he controlled, and then siphoned the funds to his account.

### The fix

To protect `initWallet`, a modifier was added (commit `b640df8f`) ensuring it could only be invoked once, during construction:

```solidity
modifier only_uninitialized { if (m_numOwners > 0) throw; _; }
```

If an attacker attempted to invoke `initWallet` through the `delegatecall` mechanism in any of the thin wallet contracts, the modifier would reject it.

### The new vulnerability

The new modifier checks **the contract's storage** to determine whether it was already initialised. That effectively blocks attempts to call `initWallet` from a contract that has already set `m_numOwners`.

In the new scenario, the attacker did not invoke `initWallet` on any wallet contract; the attacker called `initWallet` **in the library contract itself**. The sequence:

1. The library contract, like any regular contract, sees a call to `initWallet` and checks its modifiers.
2. Since `m_numOwners` is zero — the library itself was never initialised — the check passes.
3. The library's `m_owners` are reset to whatever the attacker chose in the new initialisation.

The vulnerability occurred because the shared library was not regarded as another contract on the blockchain with its own state. Even though library contracts are used to deploy shared code in a single instance, they are still full-fledged contracts with their own data stores, making them **as susceptible to attack as any other contract**.

### A new attack

Rather than targeting individual wallet contracts, the latest attack hit the shared library, **instantly affecting all wallet contracts that depended on it**. The attack itself was simple: kill the library contract. All thin wallet contracts that relied on it then started delegating their calls to an address with no code, and became unable to execute any action — **all wallet contracts became instantly frozen**.

OpenZeppelin notes that allowing any ether-receiving contract to be destroyed is a recipe for disaster, since any ether accidentally sent to it after destruction becomes irretrievable. But the problem here was more fundamental: **a contract designed as a library should never have been able to have its own state altered**. Solidity even enforces this by forbidding libraries to have non-constant state fields.

A possible solution could be to check on every call that the address in context (`this` in Solidity) is not the library's own address, hence only allowing the library contract to be called through `delegatecall`s.

### The same conclusion

The latest attack yielded the same result as the one five months earlier. Abstracting logic into a shared library can be quite useful — better code reusability, lower deployment gas — but the attack makes clear that **a set of best practices and standards is needed** in the Ethereum ecosystem so that coding patterns are implemented effectively and securely; otherwise the most innocent-looking bug can have disastrous consequences. Once again, a custom implementation of what should have been a standard pattern backfired into a multimillion-dollar loss. OpenZeppelin says it is working on zeppelin_os, a platform for secure smart-contract development intended to provide built-in secure implementations of common patterns such as the library pattern — a verified implementation would have prevented any mutable state in the library from being targeted, and an upgrade-management mechanism could have switched to a safe implementation rather than leaving hundreds of dependent contracts unusable.

---

## 2. Trail of Bits — Bernhard Mueller, "What Caused the Accidental Killing of the Parity Multisig Wallet & How to Detect Similar Bugs" (rewrite)

Bernhard Mueller, creator of MythX, explains how the Parity multisig library contract was accidentally killed and how a Mythril analysis module detects similar issues.

On 6 November 2017 a user playing with the Parity multisig wallet library contract "accidentally" triggered its `kill()` function, effectively freezing the funds of all Parity multisig wallets linked to the library's code. According to early estimates this may have made more than $100 million worth of Ether inaccessible (an update cited in the article put the figure at $280 million). A couple of weeks earlier Mueller had written about using symbolic analysis to detect unprotected SUICIDE instructions; the newest Parity accident was caused by an instance of that vulnerability.

User `devops199` (whom the article calls "the attacker" for simplicity) caused the havoc with only two transactions. The first transaction (`0x05f71e1b2cb4f03e547739db15d080fd30c989eda04d37ce6264c5686e0722c9`) called `initWallet` to set the owner state variable to devops199's address:

```
Function: initWallet(address[] _owners, uint256 _required, uint256 _daylimit)
MethodID: 0xe46dcfeb
[0]: 0000000000000000000000000000000000000000000000000000000000000060
[1]: 0000000000000000000000000000000000000000000000000000000000000000
[2]: 0000000000000000000000000000000000000000000000000000000000000000
[3]: 0000000000000000000000000000000000000000000000000000000000000001
[4]: 000000000000000000000000ae7168deb525862f4fee37d987a971b385b96952
```

Why did that work so easily — weren't there checks preventing random senders from calling `initWallet`? In the source code, access is restricted with the `only_uninitialized` modifier:

```solidity
// throw unless the contract is not yet initialized.
modifier only_uninitialized { if (m_numOwners > 0) throw; _; }

// constructor — just pass on the owner array to the multiowned and
// the limit to daylimit
function initWallet(address[] _owners, uint _required, uint _daylimit) only_uninitialized
```

This modifier allows the wallet to be initialised once. Normally, when a new wallet is set up, this library function is called immediately during creation. However, `WalletLibrary` itself was never meant to be used as a wallet; its only purpose was to provide code to other contracts calling it via `DELEGATECALL`. Therefore — very unfortunately — the library contract instance itself had never been initialised. That was an oversight by the developers, partly attributable to Ethereum's confusing library/CALL semantics.

Being the contract owner, the attacker then called the `kill` function in the second transaction (`0x47f7cff7a5e671884629c93b368cb18f58a993f4b19c2a53a8662e3f1482f690`):

```
Function: kill(address _to)
MethodID: 0xcbf0b0c0
[0]: 000000000000000000000000ae7168deb525862f4fee37d987a971b385b96952
```

This terminated the library contract, making all wallets that depend on the library code unusable.

### Detecting the bug

Mythril's "unchecked suicide" module detects exposed kill functions like the one in `WalletLibrary`; it runs automatically with the `-x` option. To try it, run the analysis against the Parity wallet example; unfortunately Mythril's on-chain scanning cannot be used on the dead contract instance, and the `WalletLibrary` code only compiles with solc 4.10. The best approach is to compile the code in Remix using that compiler version (`soljson-v0.4.10+commit.f0d539ae.js`) and pass the runtime bytecode to Mythril with the `-c` option. Running `./myth -x -c "<bytecode>"` produces an "Unchecked SUICIDE" warning: the function `kill(address)` executes the SUICIDE instruction; the remaining Ether is sent to an address provided as a function argument; there is a check on storage index `keccak("_caller")` and on storage indices 0 and 1, each of which can be written to by calling `initMultiowned(address[],uint256)`.

The algorithm works as follows:

- Make an inventory of all `SSTORE` instructions that are not constrained by `msg.sender` (i.e., callable by anyone).
- Look for `SUICIDE` instructions and check the constraints on each.
- If a "tainted" `SSTORE` for every relevant storage index is found, attempt to solve the constraints on the basic block containing the `SUICIDE` block to confirm it is reachable.

It is a simple check, but sufficient to detect trivial flaws like the Parity one (though it is not false-positive-proof).

The article also describes Mythril (free, open-source smart-contract security analyzer using symbolic execution) and MythX (a cloud-based security service integrating into development environments and pipelines, compatible with Ethereum, Tron, Vechain, Quorum, Rootstock and other EVM-based platforms).

---

## 3. Solidified — Christopher Durr, "Parity Hack: How It Happened, And Its Aftermath" (rewrite)

On 6 November 2017 GitHub user `devops199` posted under the GitHub issues section of the Parity Multi-Sig Library: **"I accidentally killed it"**. Moments earlier, devops199 had exploited a vulnerability in the smart-contract library code, blocking funds in 587 wallets holding a total of 513,774.16 Ether as well as various other tokens.

How it started: following the aftermath of the first Parity hack, the `WalletLibrary` contract was deployed on 20 July 2017. The lines to note most are line 215 (`only_uninitialized`) and line 225 (`kill`). On 6 November, transaction `0x05f71e1b...` was sent to `WalletLibrary`, calling `initWallet`. That ended up making `0xae7168deb525862f4fee37d987a971b385b96952` the sole owner. Transaction `0x47f7cff7...` called the `kill` method of `WalletLibrary` with `0xae7168deb525862f4fee37d987a971b385b96952` as the beneficiary address. About 30 minutes later, devops199 opened Parity issue #6995 to document what had just happened.

Devops199 posted a link to the issue in the Parity gitter channel asking "Is this serious issue?". He then asked "Will I get arrested for this?", and seemed not to understand the consequences, stating "I'm eth newbie..just learning". About three hours later Parity released a warning on Twitter: "A user exploited an issue and thus removed the library code, as it seems unaware of the consequences. This froze funds in all Parity multi-sig wallets deployed after 20 July. We are analyzing the situation and release further details shortly."

Two possible approaches to recovering the funds are outlined:

1. **Hard fork**, similar to the fork after The DAO — possibly combined with the planned Constantinople hard fork. But there are political, philosophical and social ramifications and it could lead to another "Ethereum Classic". On Twitter, Vitalik Buterin signalled impartiality: "I am deliberately refraining from comment on wallet issues, except to express strong support for those working hard on writing simpler, safer wallet contracts or auditing and formally verifying security of existing ones".
2. **Implement EIP-156**, a community-controlled way to recover funds in these kinds of events. Although this EIP doesn't specifically solve the issue, it shows there is some precedent for the community supporting such a method to avoid a hardfork.

It appeared the funds would be locked, at least for the foreseeable future.

Aftermath: on 15 November 2017 Parity published a postmortem detailing what occurred and the steps it would commit to. Parity said that as a result of the hack "the entire ecosystem as a whole is in urgent need of procedures and tooling to prevent similar issues from happening again, in particular if and when the number and complexity of live contracts grows." Parity decided to remove the ability to deploy multi-sig wallets until it had confirmed the proper security was in place; to proceed with another full-stack external security audit of all existing sensitive code (key generation, password management, signing, etc.); and to put more effort into external help and resources: developing relationships with research teams focused on tooling, language testing and research; extending its bug bounty program; and supporting research and development of other smart-contract languages and tooling.

Durr concludes that these types of issues are caught better by a more comprehensive review with the **community** than by one-off audit firms, and presents this as an example of why startups choose companies like Solidified (150+ experts, a standardised review process that requires spelling out deployment practices) to catch issues early when millions of dollars are at stake.
