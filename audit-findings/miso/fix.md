SushiSwap MISO — the one-line solvency check, why `batch` stayed payable, and the detectors built afterwards

The fix has three layers and only one of them is code: an operational move that ended the exposure (finalise the
auction), a code change that made the next deployment safe (a balance check inside `commitEth`), and a
tooling change elsewhere (Slither detectors for the shape). Nothing was patched in the deployed contract — it
was not upgradeable, and the postmortem says so — and no user lost anything.

================================================================================
§1  The live response — no patch, a wallet
================================================================================

From Sushi's postmortem of 2021-08-16, verbatim in the parts that matter:

    No user commitments or creator minted tokens have been lost. The contracts were not pausable or
    upgradeable, however since the auction had reached its max commitment we recommended the auction creator
    immediately finalize the auction, thereby safeguarding funds from any potential harm. No user action is
    required. No funds have been lost.

    All future planned auctions utilizing the specific dutch auction contracts with ETH commitments have been
    paused until an updated version is redeployed.

`finalize()` on a successful auction pays `commitmentsTotal` in the payment currency to the creator's `wallet`
(src.md §6) and sets `finalized = true`. Once that has run, the ETH is out of the contract and the refund path
has nothing to pay. That is the entire mitigation for the live exposure, and it worked because the auction was
saturated — the same saturation the exploit needs.

The parallel tracks, per the war room: a rescue contract that would have bought to the cap with a flash loan
and repaid from the proceeds (never needed, the auction sold out), and a pause for the concurrent **batch**
auction built in its point list (§4).

================================================================================
§2  The code fix — three lines at the end of `commitEth`
================================================================================

`contracts/Auctions/DutchAuction.sol` on `master`, verbatim (the whole function is in src.md §3; the added
statement is the last one):

        /// @notice Revert if commitmentsTotal exceeds the balance
        require(marketStatus.commitmentsTotal <= address(this).balance, "DutchAuction: The committed ETH exceeds the balance");

Why this closes the bug, precisely:

  - Every path that credits a commitment goes through `commitEth` (ETH) or `commitTokensFrom` (ERC20), and
    `commitEth` already requires `paymentCurrency == ETH_ADDRESS`. So in an ETH auction, `commitmentsTotal` is
    denominated in the same unit as `address(this).balance`, and the comparison is meaningful without an
    oracle or a WETH unwrap.
  - In the exploit's second batched call, `commitmentsTotal` is already `max` and the refund leaves the balance
    below it. The `require` sees `commitmentsTotal > balance` and reverts **the whole transaction**, which
    unwinds the first call as well — refund included.
  - It is a solvency invariant, not a check on any single input: it holds no matter how `commitEth` is reached
    (directly, through `batch`, through a future mixin), which is what you want when the bug is a
    *composition* rather than a line.
  - Cost: one `SLOAD`-free comparison plus a `BALANCE` opcode per commitment — 200-ish gas, irrelevant next to
    the refund transfer.

Two honest notes about the shape of the check:

  - it is **ETH-only**, by construction. The ERC20 path pulls tokens with `_safeTransferFrom` per call, so
    reusing `msg.value` cannot forge a token commitment — there is no refund to harvest either, since
    `commitTokensFrom` transfers exactly `tokensToTransfer`. The general form of the check for a token sale
    would be `IERC20(paymentCurrency).balanceOf(address(this)) >= commitmentsTotal`;
  - `address(this).balance` can be inflated by a forced ETH send (`selfdestruct`), which makes the check more
    permissive in the attacker's favour for the duration of that transaction — and harmless, because the
    attacker would have to destroy a contract and hand the auction ETH they cannot get back. Forcing a
    balance is not a way to extract value.

================================================================================
§3  What was not changed — `batch` is still `payable`
================================================================================

The obvious-looking fix — "make `batch` non-payable" — was not taken, and the deployed library still carries
both the payability and the warning:

        function batch(bytes[] calldata calls, bool revertOnFail) external payable returns (bool[] memory successes, bytes[] memory results) {
        // F2: Calls in the batch may be payable, delegatecall operates in the same context, so each call in the batch has access to msg.value

The reasons are structural, and they are the reason this class is a per-inheritor problem rather than a library
CVE:

  - `batch{value: x}` is used legitimately — a user batching "wrap ETH and deposit", or "deploy with value" —
    so removing payability breaks callers who never touch `msg.value`;
  - the library cannot see the caller's functions. It has no way to know whether a batched call reads
    `msg.value` as "payment received"; only the inheriting contract can enforce that.

So the invariant moved to the inheriting contract, as a solvency check. And the footgun stayed loaded: a
January 2022 write-up demonstrated that `BoringBatchable` + `BoringFactory` in the *same suite* lets anyone drain
ETH from a contract that inherits both, by batching `deploy` calls that forward `msg.value` to a
contract the attacker controls. The author's own survey of that second combination found two live inheritors —
SushiSwap's `BentoBoxV1` and Abracadabra's Degenbox — both of which hold no ETH by design, so nothing was lost
there either. Same lesson, one mixin further along: "C7: Delegatecall is only used on the same contract, so it's
safe" is true of `delegatecall`, and not of what the batched functions do with the value they can see.

================================================================================
§4  The pause used in the war room — the point-list hook
================================================================================

No code change was possible on the second, live auction either. The available hook was the point list, called on
every ETH commitment from `_addCommitment`:

        if (status.usePointList) {
            require(IPointList(pointList).hasPoints(_addr, newCommitment));
        }

`hasPoints` is `view`, so the call is a `STATICCALL` and the hook cannot write state — which killed the ideal
"one commitment per `tx.origin` per block" defence. What it *can* do is read, so the team's pause was:

        // inside hasPoints, for the duration of the incident
        return address(auction).balance >= commitmentsTotal;

Any transaction that inflates commitments beyond the ETH actually held reverts — which is exactly the exploit
transaction, and exactly nothing else. A test was written within the hour; the auction finalised the same day.
This is worth keeping as a pattern: **when you cannot upgrade the contract, look for a `view` hook it calls
during the vulnerable path, and turn it into an invariant checker.** The inability to mutate is not a
limitation if the invariant you need is "revert when the books disagree".

================================================================================
§5  The detectors built afterwards
================================================================================

Trail of Bits shipped two Slither detectors in December 2021, one per shape, and the blog post runs them on the
MISO contract itself — the output names the file and the line:

    $ slither --detect delegatecall-loop 0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e
    BaseBoringBatchable.batch(bytes[],bool) (contracts/Utils/BoringBatchable.sol#35-44) has delegatecall
    inside a loop in a payable function:
    (success,result) = address(this).delegatecall(calls[i]) (contracts/Utils/BoringBatchable.sol#39)

    $ slither --detect msg-value-loop Msgvalue.sol
    C.addBalances(address[]) (msgvalue.sol#7-12) use msg.value in a loop:
    balances[receivers[i]] += msg.value (msgvalue.sol#9)

The distinction the detectors encode: `msg-value-loop` catches the explicit form (Opyn 2020), `delegatecall-loop`
catches the implicit one (MISO 2021, where `msg.value` never appears in a loop — it appears in a *function the
loop calls*). Neither is a proof of exploitability; both mark the two places to read.

================================================================================
§6  What a specification should have said (opinion, labelled as such)
================================================================================

The Certora spec that existed already had the right sentence (src.md §7). The gap, from the outside, is that a
parametric `method f` rule over a **payable** entry point needs the value to be part of the state transition it
reasons about. Two formulations worth writing on the next auction, both cheap:

    // 1. solvency after every method, with msg.value symbolic and non-zero
    rule balanceCoversCommitments(method f) {
        env e;
        calldataarg args;
        require address(this).balance >= 0;                  // trivially true; the point is the post-state
        f(e, args);
        assert address(this).balance >= commitmentsTotal();
    }

    // 2. the delta form — every wei of new commitment was paid for in this execution
    rule commitmentDeltaIsPaid(method f) {
        env e;
        calldataarg args;
        uint256 balBefore = address(this).balance;
        uint256 comBefore = commitmentsTotal();
        f(e, args);
        assert comBefore + (balBefore + e.msg.value) >= commitmentsTotal();
    }

and the mutation test that would have caught the mistake in the spec rather than in the contract: take the
verified code, delete the `msg.value` from the model of `batch` (i.e. model each delegatecall as carrying 0), and
check that the solvency rule now *passes*. If it does, the real batch was never modelled as payable and the
proof says nothing about it. That is the vacuity check applied to the environment instead of to the premise —
and it is the same failure mode as Notional's tautological invariant in
[`audit-findings/formal-verification`](../formal-verification/audit.md).

================================================================================
§7  The one-paragraph version, for the next code review
================================================================================

If a contract is `payable` and loops, each iteration sees the same `msg.value`. If any function the loop can
reach treats `msg.value` as "the money that just arrived", the caller can pay once and be credited N times. The
fix is never "don't loop"; it is one of: (a) a solvency check that new commitments are backed by balance, (b) a
per-transaction accumulator (`spent += amount; require(spent <= msg.value)`), or (c) a non-payable entry point.
MISO chose (a) because it also survives future mixins; the war room chose the same predicate as a `view` hook on
a contract it could not change.
