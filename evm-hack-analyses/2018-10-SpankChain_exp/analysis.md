# 2018-10 — SpankChain payment-channel (LedgerChannel) reentrancy

**Incident summary:** SpankChain's non-custodial payment channel contract (`LedgerChannel`, deployed via Connext's state-channel stack) had a `LCOpenTimeout` function that transferred ETH and ERC20 tokens back to a channel's creator when the counterparty (hub) had not joined, and only then deleted the channel state (`delete Channels[_lcID]`). `createChannel()` accepted any `_token` address and any `_confirmTime` from the caller, and called `token.transferFrom` on that arbitrary token. The attacker deployed a malicious contract that (a) masqueraded as an ERC20 token whose `transfer()` callback re-entered `LCOpenTimeout`, (b) created a channel with `confirmTime = 0` so the timeout had expired immediately, and (c) called `LCOpenTimeout` to start the loop. Each re-entry received the channel's ETH balance again before the state was deleted. 166.97 ETH was drained and ~$4k of BOOTY frozen.

| Field | Value |
|---|---|
| Date | 6 October 2018 ~6pm PST (transactions on 7 October 2018 ~00:39 UTC) |
| Chain / block | Ethereum mainnet; attack tx block 6,467,248 (registry PoC fork block 6,467,247) |
| Vulnerable contract | `LedgerChannel` (payment channel hub) — `0xf91546835f756DA0c10cFa0CDA95b15577b84aA7` |
| Attacker EOA | `0xcf267eA3f1ebae3C29feA0A3253F94F3122C2199` |
| Attacker contracts | `0xc5918a927C4FB83FE99E30d6F66707F4b396900E` (drained 170.22 ETH including 6.46 ETH seed) and `0xaaaD8d7AE50d5dd6fFA9d29A2531ab2a67803A1f` (drained a further 3.23 ETH including 1.62 ETH seed) |
| Attack transactions | `0x21e9d20b57f6ae60dac23466c8395d47f42dc24628e5a31f224567a2b4effa88` (5 ETH → 160 ETH, block 6467248); `0x84033e0c908cab415359b5a1a54289a533b20b8450836ceb13190848c2aac6a8` (0.1 ETH → 0.5 ETH, block 6467246); `0xf95e87181d4f0ca831c15e3f401818d06b7c3a281fbccd9544a4669133078099` (0.5 ETH → 7 ETH, block 6467258) |
| Loss | 165.38 ETH (~$38,000) drained per SpankChain's blog; 166.97 ETH per Connext's report. ~$4,000 of BOOTY immobilized. User funds: 34.99 ETH (~$8,000) and 1,271.88 BOOTY (~$9,300 total); the rest belonged to SpankChain. |
| Resolution | SpankChain contacted the attacker, who returned the funds in exchange for a $5,000 bug bounty plus the 5.5 ETH seed; the attacker also returned the ~$4,000 BOOTY for a further $4,000 in ETH. Users were fully reimbursed. |

## Sources (analysis articles)

1. **Connext (with SpankChain and Kyokan)** — Hunter Hillman, *Transparency Report: Regarding the SpankChain Hack on October 6th, 2018*, 18 October 2018 — <https://medium.com/connext/transparency-report-64c9e58e0a19>
2. **Trail of Bits (crytic/not-so-smart-contracts)** — *SpankChain* reentrancy entry — <https://github.com/crytic/not-so-smart-contracts/blob/master/reentrancy/SpankChain_source_code/README.md>
3. **SpankChain** — *We Got Spanked: What We Know So Far*, 9 October 2018 — <https://medium.com/spankchain/we-got-spanked-what-we-know-so-far-d5ed3a0f38fe>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text. A further independent technical reverse-engineering of the attacker's bytecode by Zhongqiang Chen (*Smart Contract Reentrancy: Ledger Channel*, 22 August 2019, <https://medium.com/@zhongqiangc/smart-contract-reentrancy-ledger-channel-e894fe647781>) is summarised at the end for the timeline details.

---

## 1. Connext — "Transparency Report: Regarding the SpankChain Hack on October 6th, 2018" (rewrite)

Prepared by Connext, SpankChain and Kyokan in response to an attack on the payment channel hub in operation on SpankChain's adult camsite. They commit to an open account of the hack, how it happened, why it happened, and what can be done to prevent it in future, following a thorough investigation of their code and processes.

### Introduction and background

The hack occurred around 6pm PST on 6 October 2018. The anonymous attacker drained 166.97 ETH (~$38k USD at the time) from the contract and trapped ~$4k of SpankChain's dollar-pegged stablecoin (BOOTY) in the contract. Of those funds, 34.99 ETH (~$8,000) and 1,271.88 BOOTY belonged to SpankChain users (~$9,300 in total).

The breach went unnoticed until 7pm PST on 7 October 2018 because the platform was being actively investigated for other, unrelated bugs. At that point the SpankChain camsite was taken down.

On 11 October 2018 SpankChain was given access to the stolen funds via a private key, in return for a $5,000 bug bounty and the 5.5 ETH the attacker had used as a seed for the attack. The report says the teams are committed to transparency about the hack, its causes, and the changes being implemented so it never happens again.

### First response

Because SpankChain, Kyokan and Connext were working through the deployment of major system upgrades, the hack went undiscovered for 25 hours. On discovering it, SpankChain took Spank.live offline. On Monday 8 October, after getting a general idea of how the attack occurred and determining the balances owed to the community, SpankChain and Connext posted in their Discords and SpankChain posted on Medium.

The investigation produced a chart showing the path of transactions from the contract to addresses controlled by the attacker. The attacking address (`0xcf26`) created smart contract `0xc591`, which used a reentrant call on the LedgerChannel.sol contract (`0xf915`) to drain 170.22 ETH (including 6.46 ETH used to seed the attack). The attacker deployed a second contract, `0xaaaa`, which drained a further 3.23 ETH (including 1.62 ETH used to seed the attack).

After verifying that no attacker-controlled addresses existed in their database of off-chain state-channel transactions, they determined that 34.92 ETH and 1,258 BOOTY were owned by users at the time of the attack, and 121.77 ETH and 2,695 BOOTY were SpankChain funds collateralising the contract.

The 16 ETH discrepancy between the 173.45 ETH transferred out of the smart contract and the 157.42 ETH accounted for in their database comes from two places: first, 11 ETH (attacker and user ETH) was sent to the contract after their blockchain poller was taken offline; second, a bug in an earlier version of the off-chain software resulted in a 5 ETH discrepancy (fixed, and the small amount of lost user funds reimbursed at the time).

They then started an internal review of all contract/test code and security processes.

In an interesting turn of events, SpankChain was able to contact the hacker and convince them to trade their black hat for a white one. The hacker agreed to return all the funds used in the attack, receiving in exchange a $5,000 bounty and the 5.5 ETH used as seed funding. The hacker also described a second attack vector that would allow draining the ~4,000 frozen BOOTY; SpankChain offered the full price of $4,000 of BOOTY if it could be recovered within 24 hours, and the hacker got all the BOOTY back within an hour, receiving a second reward of $4,000 USD in ETH.

### Recreating the hack

The attacker used a reentrant call to `LCOpenTimeout` to drain funds. `LCOpenTimeout` lets a user exit a channel if the hub does not automatically join it: after the timeout period set when calling `openChannel`, the user can call `LCOpenTimeout`, which transfers the user's ETH and tokens back. The exploited code:

```solidity
function LCOpenTimeout(bytes32 _lcID) public {
  require(msg.sender == Channels[_lcID].partyAddresses[0], "Sender not part of party");
  require(Channels[_lcID].isOpen == false, "Channel is joined");
  require(now > Channels[_lcID].LCopenTimeout, "Timeout not expired");
  if(Channels[_lcID].initialDeposit[0] != 0) {
    Channels[_lcID].partyAddresses[0].transfer(Channels[_lcID].ethBalances[0]);
  }
  if(Channels[_lcID].initialDeposit[1] != 0) {
    require(Channels[_lcID].token.transfer(Channels[_lcID].partyAddresses[0], Channels[_lcID].erc20Balances[0]), "CreateChannel: token transfer failure");
  }
  emit DidLCClose(_lcID, 0, Channels[_lcID].ethBalances[0], Channels[_lcID].erc20Balances[0], 0, 0);
  // only safe to delete since no action was taken on this channel
  delete Channels[_lcID];
}
```

`LCOpenTimeout` calls the ERC20 `transfer` function of the token the channel was opened with, and the channel state is only deleted **after** that `transfer` is called. `createChannel()` takes a `channelID`, `partyI` (hub address), initial ETH/ERC20 balances, a `confirmTime` and a token contract address:

```solidity
function createChannel(
  bytes32 _lcID,
  address _partyI,
  uint256 _confirmTime,
  address _token,
  uint256[2] _balances // [eth, token]
) public payable {
  require(Channels[_lcID].partyAddresses[0] == address(0), "Channel has already been created.");
  require(_partyI != 0x0, "No partyI address provided to LC creation");
  require(_balances[0] >= 0 && _balances[1] >= 0, "Balances cannot be negative");
  Channels[_lcID].partyAddresses[0] = msg.sender;
  Channels[_lcID].partyAddresses[1] = _partyI;
  if(_balances[0] != 0) {
    require(msg.value == _balances[0], "Eth balance does not match sent value");
    Channels[_lcID].ethBalances[0] = msg.value;
  }
  if(_balances[1] != 0) {
    Channels[_lcID].token = HumanStandardToken(_token);
    require(Channels[_lcID].token.transferFrom(msg.sender, this, _balances[1]), "CreateChannel: token transfer failure");
    Channels[_lcID].erc20Balances[0] = _balances[1];
  }
  Channels[_lcID].sequence = 0;
  Channels[_lcID].confirmTime = _confirmTime;
  Channels[_lcID].LCopenTimeout = now + _confirmTime;
  Channels[_lcID].initialDeposit = _balances;
  emit DidLCOpen(_lcID, msg.sender, _partyI, _balances[0], _token, _balances[1], Channels[_lcID].LCopenTimeout);
}
```

The attacker created a new channel with their own ERC20 contract and a `confirmTime` of 0, allowing them to create the channel and call timeout atomically, ensuring the hub could not join before the hack executed. The attacker's token had a malicious `transfer` function that also called `LCOpenTimeout` with the same parameters. Because channel state was not deleted until *after* the ERC20 and ETH transfers, a recursive `LCOpenTimeout` would use the same channel state, so `LCOpenTimeout` could be called repeatedly, draining the same ETH value each time.

Connext's reconstruction of the malicious ERC20 contract (a `Hack` contract inheriting `HumanStandardToken`) has:

- `drainFunds()` → calls `createChannel()` then `ledgerChannel.LCOpenTimeout(bytes32(0x1000…0000))`;
- `createChannel()` → calls `ledgerChannel.createChannel.value(1 ether)(bytes32(0x1000…0000), address(0x6273…Ef57), 0, this, [uint256(1 ether), 1])`;
- `transfer(address _to, uint256 _value)` → if `numReentries >= MAX_REENTRIES` (MAX_REENTRIES = 5) return true; otherwise increment `numReentries` and call `ledgerChannel.LCOpenTimeout(bytes32(0x1000…0000))`, emit `FakeTransfer(numReentries)`, return true;
- `transferFrom(...)` → return true;
- a payable fallback that does nothing.

Step by step:

1. The attacker creates a `Hack.sol` ERC20 contract with a malicious `transfer` and a `drainFunds` function that atomically calls `createChannel` and `LCOpenTimeout`.
2. Calling `drainFunds` creates a channel using `confirmTime` 0 and the malicious `Hack.sol` contract, depositing some ETH and "tokens" (e.g. 5 ETH, 1 token).
3. `drainFunds` then calls `LCOpenTimeout` with the channel ID just created.
4. `LCOpenTimeout` checks: is `msg.sender` the creator of the channel? (Yes.) Is the channel open (joined by the hub)? (No.) Has the timeout expired? (Yes.)
5. After the checks, `LCOpenTimeout` transfers the party's 5 ETH back, then tries to `transfer` its own 1 token out of the contract — which calls the malicious `transfer` on the attacker's contract.
6. That function calls `LCOpenTimeout` again with the same parameters; because this all happens in the same call and the balance data was not deleted before the ERC20 `transfer`, the second `LCOpenTimeout` again sees 5 ETH and 1 token owed.
7. Reaching the ERC20 `transfer` in the second call, the process repeats.
8. The loop continues until `LedgerChannel.sol` is drained of ETH. The attacker checked the contract's balance on each `transfer` call to make sure funds remained, since a failed transfer would revert the whole `drainFunds` call.

### Results of contract review

After recreating the hack, Connext did a line-by-line internal audit for other vulnerabilities (and searched for other re-enterable functions, out-of-order calls leaving channels unrecoverable, and double-spend vectors). Findings (with a full recreation/remediation posted in the ConnextProject/we-got-spanked repository):

1. **[Original vulnerability] Reentrancy on LCOpenTimeout** — as described above.
2. **Parties able to create channels with themselves** — users passed their own hub address as a parameter, creating channels with themselves. The hub address had been left open to allow the contract to be used for "normal" channels without going through the Hub, but not checking it opened a path for attackers to put channels in an unexpected state (and capitalise on bugs 4 and 5). Remedy: a `require` check, or having hubs deploy contracts with designated signing and wallet addresses in the constructor.
3. **Hub auto-joining a channel with a malicious token** — the contract didn't let the hub specify which tokens it processes, and the hub was designed to listen to `DidLCOpen` events and join without verifying the token address. This let an attacker force the hub into a channel with a malicious token, which could have taken advantage of bug 6 (reentrancy in byzantineClose).
4. **joinChannel reentrancy** — the vector used to drain the contract of ERC20 funds. An attacker could create a channel with ETH and a small deposit of ERC20 tokens to drain; the channel could be joined by a `partyI` controlled by the attacker (same ETH account as `partyA`, or a separate account), generating the appropriate `consensusClose` signatures and parameters; once the channel was closed, the attacker could rejoin the closed channel and submit new parameters to `consensusClose`, draining ERC20 funds.
5. **deposit double-spend** — an attacker using a channel opened with themselves (same ETH address) could double-spend their deposit. Calling `deposit` with ETH registered the `msg.value` for both sides of the channel (recording double the value sent), and closing the channel would return twice the deposit; repeating drains the contract. Cause: the `deposit` function used two `if` statements instead of `if/else`, originally written to allow deposits to both sides at once.
6. **Reentrancy in byzantineCloseChannel** — a malicious token could recursively call `byzantineCloseChannel` from its ERC20 `transfer`. Since on-chain balances would have been zeroed by that point, the attacker could not continuously drain; but at the start of `byzantineCloseChannel` deposits added were moved from the deposits array into the final balances, meaning attackers could withdraw twice their deposit.
7. **SafeMath** — this version of the contracts did not use SafeMath, so underflow errors could push the contract into unrecoverable or unexpected states. The `confirmTime` was exploited by overflowing it so that a comparison with the current block time would always work.
8. **Indisputable state on deposit** — if a user attempted to dispute a channel after depositing, they would be pushed into a state that could not be successfully disputed, because `updateLCstate` checked balances but did not reflect deposits into the channel, so off-chain signed state updates would be invalid according to the dispute functions. Parties could exit using a `consensusClose` but would be at the mercy of their counterparty.
9. **Indisputable state on joinChannel** — if the counterparty went offline before signing an update (at the '0' state of a joined channel), the channel would be put into a similarly unrecoverable state because all dispute methods require at least one double-signed update.
10. **Unexpected state when calling LCOpenTimeout after closing a channel** — a result of reentrancy errors in the contract's `consensusClose`. `LCOpenTimeout` primarily relied on the `isOpen` flag to verify the channel was not in use, and this check did not prevent a user from calling it on a channel intentionally closed by the user. This would allow double-spending the initial deposits once (as `LCOpenTimeout` deletes the channel before completing).

### Changes made

The report identifies three problem areas in their processes:

1. **Lack of clear communication about parts of the codebase** — the protocol was designed and implemented collaboratively by Finality Labs, Connext, SpankChain and Kyokan; in the weeks before launch Connext assumed responsibility for writing all contract tests, and because of the rush to deploy off-chain infrastructure, Connext ended up being the only stakeholder running and reviewing tests. They take full responsibility for the failure to ensure proper peer review by all parties.
2. **Insufficient review of changes** — the QA process for the smart contract was insufficiently formalised; more structure, more reviews and more rigour were needed.
3. **Lack of a professional external audit** — SpankChain, Kyokan and Connext mutually decided to forego an external audit because of the high cost (~$50,000 quoted) relative to the funds held by the contract (~$38,000), especially since the code was only intended to stay in production for ~1 month while they iterated. In hindsight, protecting reputation and retaining user trust would have justified the cost.

Changes they committed to:

1. Clearly delineate working groups per codebase section (contracts, hub, client); move contract development into an open-source repository under Connext.
2. When one group changes another group's code, submit a PR with a standardised, documented peer-review process.
3. Each group reviews its own changes plus changes in dependencies; with contracts at the bottom of the stack, all changes are reviewed at least three times before finalisation.
4. Implement a continuous integration pipeline; any new feature must have corresponding tests, including failed attack vectors where possible.
5. At most one update to the master branch of the contract per month (emergency changes excepted).
6. At least one professional external audit whenever substantial contract changes are made, plus continuous automated checks and internal peer reviews for other changes.

Because of the extent of the vulnerabilities found, they will rewrite the contracts from scratch to simplify and secure the codebase, using what they learned about user behaviour and the tradeoffs between restrictive/safe and permissive/vulnerable design.

### Conclusion

The three entities reiterate their commitment to transparency, reliability and community; they have put new structures in place so responsibility over code is clear, code receives multiple internal audits, contract iterations happen on a monthly cadence, and a professional external audit is conducted before contract changes. They acknowledge that while the systems are trust-minimised, users place faith in the underlying code, and that on this occasion they did not live up to their own standards.

---

## 2. Trail of Bits (crytic/not-so-smart-contracts) — SpankChain reentrancy entry (rewrite)

The repository directory contains two preserved contracts: `SpankChain.sol`, which was not vulnerable, and `SpankChain_Payment.sol`, which contained the SpankChain hack vulnerability.

The "tl;dr" of the vulnerability:

- The attacker called `createChannel` to set up a channel.
- They then called `LCOpenTimeout` repeatedly.
- Since `LCOpenTimeout` sends ETH *and then* removes the balance, an attacker can call it over and over to drain the account.

The fix: never update state before a `transfer`, a `send`, a `call`, and so on; always perform those actions as the last step of the process in any contract that interacts with the world.

---

## 3. SpankChain — "We Got Spanked: What We Know So Far" (rewrite)

(Note at the top of the post: "UPDATE: We got our ETH and BOOTY back!")

At 6pm PST on Saturday, an unknown attacker drained 165.38 ETH (~$38,000) from SpankChain's payment channel smart contract, which also resulted in $4,000 worth of BOOTY on the contract becoming immobilized. Of the stolen/immobilized ETH/BOOTY, 34.99 ETH (~$8,000) and 1,271.88 BOOTY belonged to users (~$9,300 total); the rest belonged to SpankChain.

Because they were in the middle of investigating other smart-contract bugs, they didn't realise the hack had taken place until 7:00pm PST on Sunday, at which point they took Spank.Live offline to prevent any additional funds from being deposited into the payment channels contract.

Their immediate priority was complete reimbursements to all users who lost funds: they were preparing an ETH airdrop to cover all $9,300 worth of ETH and BOOTY that belonged to users, sent directly to users' SpankPay accounts, available as soon as Spank.Live was rebooted.

The plan was to keep the camsite down for 2–3 days (possibly more) while they: (1) redeployed the payment channel smart contract with a patch to prevent future hacks; (2) updated Spank.Live to use the new contract; (3) airdropped ETH equivalent to 100% of the ETH+BOOTY lost by each user to their SpankPay accounts; (4) fixed the bugs they had originally been working on around the BOOTY upgrade. Users would not need to do anything. Because of the 4,000 BOOTY immobilized, they would temporarily reduce the per-viewer BOOTY limit to 10 BOOTY (viewers can tip 10 BOOTY at a time, then automatically recharge 10 BOOTY with any extra ETH deposited, until their ETH balance is depleted). Over the following days the team would prepare an in-depth investigation.

What they knew so far:

- In short, the attack capitalized on a "reentrancy" bug, much like the one exploited in The DAO. The attacker created a malicious contract masquerading as an ERC20 token, whose "transfer" function called back into the payment channel contract multiple times, draining some ETH each time.
- The malicious contract first called `createChannel` to set up the channel, then called `LCOpenTimeout` repeatedly via reentrancy. `LCOpenTimeout` is there to let users quickly exit payment channels not yet joined by the counterparty.
- `LCOpenTimeout` transfers the user their initial ETH deposit balance and their token deposit balance, both initially set in `createChannel`. Critically, `LCOpenTimeout` only deletes the on-chain channel data (which zeroes out channel balances) after the token transfer function. This allows the malicious contract's transfer function to call `LCOpenTimeout` in a loop, each time sending the attacker ETH equivalent to their channel balance.

The post links the payment channel contract `0xf91546835f756da0c10cfa0cda95b15577b84aa7`, the attacker address `0xcf267ea3f1ebae3c29fea0a3253f94f3122c2199` (and its internal transactions), and the attacker's malicious contract `0xc5918a927c4fb83fe99e30d6f66707f4b396900e` (and its internal transactions).

On the audit decision: it was their decision to forego a security audit for the payment channel contract. They had had Zeppelin conduct an audit which cost $17,000 for the previous unidirectional payment channels contract (far simpler by comparison) — which they considered quite expensive given that the most funds that contract ever held was $17,000 in total. For this far more sophisticated non-custodial payment channel contract they were quoted $30,000–$50,000 for security audits, but taking into account both the perception value and the opportunity cost of the time spent reacting to the hack, it would have been worth it. They attribute the decision to their agile development process, the site being in beta, and how quickly they were iterating and redeploying contracts (every 2–3 weeks). They identified an issue in their development and deployment process and said they would make changes — stepping up security practices, getting multiple internal audits for any smart-contract code they publish, and at least one professional external audit.

---

## Addendum — Zhongqiang Chen, "Smart Contract Reentrancy: Ledger Channel" (2019): reverse-engineered attacker contract and timeline

This independent analysis recovered the attacker's source from bytecode. The contract at `0xc5918a927C4FB83FE99E30d6F66707F4b396900E` and the second one at `0xaaaD8d7AE50d5dd6fFA9d29A2531ab2a67803A1f` (spelled `0xaaad…3A1f` / `0xaaaD8d7A…` in the article) have identical opcode sequences except for one initial constant: each generates its channel ID as `keccak256(seed)`, with seed `"abc"` for `c591` and `"1chain1"` for the second contract. The re-entrant contract: `transferFrom(address,address,uint256)` (digest `0x23b872dd`) merely requires `tx.origin == owner` and returns true; `exploit(uint256 _numReentries)` (digest `0x58f69e07`) sets `ethAmount = msg.value`, sets `numReentries`, checks the victim still has code via `extcodesize`, calls `createChannel()` (digest `0xaeba142c`) with `_partyI = msg.sender`, `_confirmTime = -block.timestamp` (so `LCopenTimeout = now + _confirmTime = 0`, making `now > LCopenTimeout` always true), `_token = address(this)` and `_balances = [msg.value, 0x01]`, then calls `LCOpenTimeout` (digest `0x002e1d7e`) and finally transfers the contract's balance to the owner; `transfer(address,uint256)` (digest `0xa9059cbb`) decrements `numReentries` and, while `numReentries > 0` and `ledger.balance >= ethAmount`, re-calls `LCOpenTimeout` (ignoring the call's success flag). The fallback function is empty — Chen notes the misconception that a fallback function must be involved in a reentrancy; here reentrancy works with an empty fallback because a re-entry point exists in `transfer()`. The function `transferFrom` is called only once during channel creation, so it simply returns success.

Timeline transactions from the article:

- Attack 1 — `0x84033e0c908cab415359b5a1a54289a533b20b8450836ceb13190848c2aac6a8`, block 6467246, 7 Oct 2018 00:39:09 UTC: input `0x58f69e07…0005`, value 0.1 ETH, gas limit 881,764, gas used 744,511 (84.43%), reentries 5 → 0.5 ETH returned (0.1 × 5).
- Attack 2 — `0x21e9d20b57f6ae60dac23466c8395d47f42dc24628e5a31f224567a2b4effa88`, block 6467248, 00:39:30 UTC: input `0x58f69e07…0020`, value 5 ETH, gas limit 4,340,996, gas used 4,090,579 (94.23%), reentries 32 (0x20) → 160 ETH returned (32 × 5).
- Attack 3 — `0xf95e87181d4f0ca831c15e3f401818d06b7c3a281fbccd9544a4669133078099`, block 6467258, 00:41:51 UTC: input `0x58f69e07…0017`, value 0.5 ETH, gas limit 2,004,753, gas used 1,865,481 (93.05%), reentries 23 (0x17) → 7 ETH returned.

The attacker tuned the gas limit, reentry count and ETH amount across these attempts: attack 1 used too little gas (84.43% used with only 5 reentries, returning just 0.5 ETH); attack 2 returned 160 ETH but consumed 94.23% of gas, close to out-of-gas; attack 3 adjusted the parameters again.
