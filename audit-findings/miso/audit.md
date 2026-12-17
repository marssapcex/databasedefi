SushiSwap MISO — one `msg.value`, a hundred `commitEth` calls, and a refund that pays out other people's ETH

name  : SushiSwap MISO (Minimal Initial SushiSwap Offering) — `DutchAuction` inheriting `BoringBatchable` — folder miso
date  : 2021-08-16. Alerted at 17:40 UTC by samczsun, Georgios Konstantopoulos and Dan Robinson (Paradigm); disclosed publicly the same day as "Two Rights Might Make A Wrong"; the auction was finalised the same evening; total exposure window about five hours
impact: **~109,000 ETH (~$350M at the time) at risk, $0 lost.** No exploit, no attacker, no bad debt — the bug was found by a whitehat reading Etherscan during a BitDAO raise, and the rescue was to finalise the auction and move the commitments out. The amount is the whole committed balance of one Dutch auction on the BitDAO sale
type  : `msg.value` reuse — `BoringBatchable.batch` is `payable` and loops `address(this).delegatecall(calls[i])`, and inside a `delegatecall` `msg.value` is **the parent call's value, unchanged for every iteration**; `commitEth` uses `msg.value` as "how much did this caller pay", so N batched calls each see the full payment. The second half is the refund: `calculateCommitment` clamps a commitment to the remaining hard cap and `commitEth` **refunds the excess**, so each extra batched call pays the attacker back ETH the contract holds on behalf of everybody else
src   : SushiSwap MISO — `contracts/Auctions/DutchAuction.sol` (`commitEth`, `calculateCommitment`, `_addCommitment`, `withdrawTokens`, `finalize`) and `contracts/Utils/BoringBatchable.sol` (`batch`) — src.md §1-6, verbatim from `sushiswap/miso`, with the one-line difference that makes the deployed contract vulnerable
        deployed contract: `0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e` (the address Sushi's own postmortem links to Etherscan as "the contract in question")
        fix: a solvency check inside `commitEth` — `require(marketStatus.commitmentsTotal <= address(this).balance, "DutchAuction: The committed ETH exceeds the balance")` — plus an operational freeze on ETH Dutch auctions until redeployment; fix.md §2 for the line, §3 for why `batch` was *not* made non-payable
        PoC: none published by the finder — he wrote one in Remix and a command-line fork, and the write-up describes the mechanism rather than the code. poc.md therefore gives the arithmetic in full and a **labelled reconstruction** of the exploit contract, marked as ours, not as his

## The five hours

The sequence matters because it is the counter-example to every "audit would have caught it" argument in this
corpus. MISO had been through **three audits** — Halborn, a Certora formal verification (the specification is
public in `sushiswap/miso/spec`), and a MixBytes draft — plus independent review by several researchers. The
bug was found anyway, by someone reading the deployed bytecode for a raise he had no involvement in, and the
window between "hmm, BoringBatchable" and "war room" was under an hour.

By samczsun's own account: encounter to discovery in a little over half an hour, disclosure in 20 minutes, war
room in another 30, fix in three hours — **five hours total** to move $350M out of reach. The rescue was not a
patch. The contract was not upgradeable and not pausable; the auction had already hit its maximum commitment,
so the only move was to **finalise it immediately** and let the commitments leave the contract. The auction
creator's admin key did that, on a call, while a flash-loan-based rescue contract was still being written.

Three things were true at once, and the third is what made the first two safe:

1. the commitments were real ETH in a contract anyone could call;
2. the withdrawal path (`withdrawTokens`, and `finalize` paying `commitmentsTotal` to the wallet) could not pay
   out what the refund path could take;
3. **the auction was full.** Once `commitmentsTotal == maxCommitment`, `calculateCommitment` returns zero for
   any further commitment — which is precisely what turns each batched call into a full refund of `msg.value`.

So the "saved in time" is not luck about timing. It is that the same saturation that made the bug maximally
profitable for an attacker also made finalising it the correct defensive move.

## The two components, and why each is fine on its own

`BoringBatchable.batch` is a convenience mixin: give it an array of calldata and it executes each one against
`address(this)` via `delegatecall`, so a wallet can approve-and-deposit, or claim-several, in one transaction.
Its own source carries the warning, as comment `F2` (src.md §1):

    // F2: Calls in the batch may be payable, delegatecall operates in the same context, so each call in the batch has access to msg.value

That comment is the entire vulnerability, written by the library's author, in the library, before the incident.
It is a warning, not a guard: the library cannot know whether an inheriting contract's payable function reads
`msg.value` as "payment received". `DutchAuction` did.

`commitEth` is the other component: send ETH, get a commitment. It clamps the commitment to the auction's hard
cap and **refunds the difference** rather than reverting:

    uint256 ethToTransfer = calculateCommitment(msg.value);
    uint256 ethToRefund = msg.value.sub(ethToTransfer);
    if (ethToTransfer > 0) { _addCommitment(_beneficiary, ethToTransfer); }
    if (ethToRefund > 0) { _beneficiary.transfer(ethToRefund); }

A refund on over-commitment is a normal, user-friendly design for a capped sale — "you tried to buy more than
is left, here is the change". It is safe in a world where one transaction carries one payment. It is a
money-printing primitive in a world where one transaction can make the same payment a hundred times.

## The escalation that made it $350M instead of a nuisance

samczsun's own framing: he first realised he could **bid for free** — batch `commitEth` a hundred times with
one `msg.value`, and the contract credits a hundred commitments for one payment. That alone drains the unsold
allocation: the attacker ends up with a claim on tokens they never paid for. Serious, but bounded by the token
side of the auction.

Then he re-read the refund branch, and the severity changed class. Each batched `commitEth` is an independent
call from the contract's point of view: it computes a commitment against the *current* `commitmentsTotal`,
which after the first call is already at the cap. So every subsequent call computes `ethToTransfer = 0` and
`ethToRefund = msg.value` — **the full payment, refunded, from a balance that contains other bidders' ETH**.
One payment in, N−1 full payments out, and the ETH is whoever's it was.

The numbers, in the finder's own example: 1 ETH sent, `commitEth` called 100 times, 1 ETH of capacity left.
Call 1 commits 1 ETH (no refund); calls 2-100 each refund 1 ETH. The attacker walks away with **99 ETH** and a
1 ETH commitment that is worth tokens. Scale `msg.value` and the call count and the ceiling is the contract's
whole balance — which, for a sale that had filled to its cap, was 109,000 ETH.

## The war-room detail nobody quotes

While the Dutch auction was being defused, a **second auction was live on the same platform** — a batch
auction, with the same `BoringBatchable` mixin and the same free-commitment primitive, holding about $8M in
commitments. It was not drainable: a batch auction has **no refund path**, so fake commitments could corrupt
the auction's outcome but could not move ETH out. The team's conclusion is the useful part — with no refunds,
"the worse that could happen is a botched auction, in which case the auction creator could refund all
participants and redo the auction". Same bug, different contract's second half, two orders of magnitude
different severity.

They still wanted a pause for it. Three ideas, per Mudit Gupta's account of the war room:

  - cap `gasleft()` to bound batch size — worked, but fragile: wallets that estimate gas loosely would break;
  - one commitment per `tx.origin` per block — ideal, and **impossible**: the hook available was the point list,
    which is called from a `view` function, and since Solidity 0.5 a view call is `STATICCALL`, so a hook that
    tried to write state would revert every legitimate commitment too;
  - require the contract's ETH balance to cover `commitmentsTotal` — clean, correct, and shipped as a test
    within the hour. That is the same property the eventual code fix enforces.

## The formal-verification footnote (read this before trusting any spec count)

The repository's Certora specification — public, and part of the audit evidence Sushi cites — contains a rule
that states, almost word for word, the property the patch adds (src.md §6):

    // The payamentToken balance of the systems is at least as the sum of
    // commitments until the auction is successfully finalized
    rule commitmentsLeqPaymentTokensBalance(bool auctionSuccess, method f) {
        ...
        require tokenBalanceOf(paymentToken, currentContract) >= sumCommitments();
        calldataarg args;
        f(eF, args);
        assert tokenBalanceOf(paymentToken, currentContract) >= sumCommitments();
    }

`method f` is parametric, so `batch` is in scope. The property is exactly "balance ≥ Σ commitments", which the
exploit violates. And the bug shipped.

This folder does **not** claim to know why that rule did not fail — no Prover result report is quoted here, and
the honest possibilities (a timeout, a filter, a run against a different commit, the `env`/`msg.value`
modelling of a payable parametric call) are not distinguishable from the outside. What is knowable, and worth
recording next to the [formal-verification folder](../formal-verification/audit.md): having the right rule in the
repository is not the same as having a green run on the deployed artifact, and three audits plus a spec is a
statement about paperwork, not about a contract that holds 109,000 ETH of other people's money.

## The ancestor

This is the Opyn bug of 2020-08-04 in a new costume, and samczsun says so in the first paragraphs: a little over
a year earlier he had been in a call about Opyn's options contract, where `exercise()` looped over vaults and
checked `msg.value` for each ETH payment — one ETH exercised many options, ~$371,000 lost
([`evm-hack-analyses/2020-08-Opyn_exp`](../../evm-hack-analyses/2020-08-Opyn_exp/analysis.md)). The MISO variant is
the same reuse with the loop supplied by the attacker and the persistence supplied by `delegatecall`, which is
why the generic detectors built afterwards look for either shape: `msg.value` read inside a loop, or
`delegatecall` inside a loop of a payable function (fix.md §5).

## References

samczsun, "Two Rights Might Make A Wrong", 2021-08-16 — http://samczsun.com/two-rights-might-make-a-wrong
SushiSwap postmortem of 2021-08-16 (participants, contract link `0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e`, "no funds have been lost") — https://hackmd.io/@353yQn6WTImF5o12LQXXfQ/Hy2ZDYFxF
Mudit Gupta, "A peek inside the MISO war room", 2021-08-18 — https://mudit.blog/miso-war-room/
CoinDesk, "White Hats Just Defused a Potential $350M Heist on SushiSwap", 2021-08-17 — https://www.coindesk.com/tech/2021/08/17/white-hats-just-defused-a-potential-350m-heist-on-sushiswap
Trail of Bits, "Detecting MISO and Opyn's msg.value reuse vulnerability with Slither", 2021-12-16 — https://blog.trailofbits.com/2021/12/16/detecting-miso-and-opyns-msg-value-reuse-vulnerability-with-slither/
Source: `sushiswap/miso` — `contracts/Utils/BoringBatchable.sol`, `contracts/Auctions/DutchAuction.sol`, `spec/dutchAuction.spec` (fetched 2026-12-17; the DutchAuction in `master` is the patched version, see fix.md)
