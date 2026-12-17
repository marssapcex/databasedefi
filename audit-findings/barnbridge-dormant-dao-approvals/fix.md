BarnBridge — no patch exists, and the protocol is the patch

§1 there is nobody to ship a fix, §2 what a shutdown procedure should have done, §3 the two code lines that would have
prevented the theft even after the DAO fell, §4 what a user can still do, §5 what this means for any deprecated protocol,
§6 scorecard.

================================================================================
§1  Who would even patch this

BarnBridge has no maintainer. The repository `BarnBridge-SmartYieldBonds` was last pushed 2022-09-10, `BarnBridge-DAO`
2022-06-25, the protocol's products were wound down in 2023 in parallel with an SEC settlement, and there has been no
incident response for this event — no post-mortem, no pause, no reimbursement plan, no statement. The `controller` on the
eleven affected providers was left as the attacker set it for as long as anyone looked, and the only public mitigations were
third parties: Blockaid flagging proposals #14/#15 within hours, Revoke.cash shipping an approval checker, and unnamed BOND
holders buying enough stake to outvote a third proposal.

This matters for the write-up, not just for the victims: **there is no "pre-fix" and "post-fix" here, and any document that
shows a diff would be inventing one.** The deployed contracts are immutable in all the ways that count.

================================================================================
§2  What a shutdown procedure should have done (and this is the actual fix)

The protocol died in 2023. The attack happened in 2026. Three years of notice, and the sum of what was done is nothing.
A deprecation checklist for a protocol holding live allowances — i.e. all of them:

  1. **Revoke governance's own powers before announcing the wind-down.** The DAO should have executed a final proposal that
     (a) set every provider's `controller` to an immutable, do-nothing address, (b) renounced `setController` (impossible
     here — there is no renounce — see §3), and (c) burned the treasury BOND so no future quorum could be met. Source-level
     confirmation that this was never done: `setController` still exists and is still reachable via `onlyControllerOrDao`.
  2. **Publish a revoke list.** The protocol can enumerate every address that ever approved it (src.md §1's `eth_getLogs`
     query). At wind-down that list should have been published and every holder told to revoke. Nobody did, so ~50 wallets
     sat with unlimited USDC approval for three years.
  3. **Migrate users off, don't just stop selling.** BarnBridge's UI disappeared; the approvals did not. A wind-down that
     does not include an approval-sunset step has not reduced the attack surface at all — it has only removed the people
     who would have noticed the proposal.
  4. **Leave a watch.** A single address with push notifications on `ProposalCreated` from a dead governance contract costs
     nothing and is the entire difference between four days of public notice and no notice. The proposal was visible for
     roughly a week.

None of this is exotic. It is the difference between "the protocol is dead" and "the protocol is disarmed", and this incident
is what the gap looks like.

================================================================================
§3  The two lines worth fixing in the code, for the next protocol

Even accepting that governance could be captured, the theft needed two enabling conditions, and both are code-level and
avoidable:

**(a) `transferFees()` has no access control.**

    function transferFees() external override {                 // anyone may call
      ...
      address to = CompoundController(controller).feesOwner();  // address comes from elsewhere
      IERC20(uToken).safeTransfer(to, fees);                    // full balance
    }

Fix: `onlyController` (or `onlySmartYield`), plus send a measured `underlyingFees` rather than `balanceOf(this)`, plus never
read the destination from a mutable external contract. Any one of those three would have stopped the exfiltration, even with
the attacker holding `controller` — he would then have had to write and deploy malicious provider code *and* have it be the
thing USDC trusts, which is a much louder act than calling an existing function.

**(b) `_takeUnderlying(from_, amount)` should not accept `from_` from a privileged caller.**

Fix: split it. The honest path is `_takeUnderlying(msg.sender, amount)` for the smartYield deposit flow. If the controller
genuinely needs to pull on behalf of a user, make that an explicit, distinctly-named, allowance-checked, event-emitting
function — so that 51 calls in one transaction is at least a visible anomaly rather than routine.

Neither fix is available retroactively. Both are one-line changes in a codebase that was written in 2021 and audited as
"admin is trusted".

================================================================================
§4  What a user can still do

    - revoke.cash / etherscan "Token Approvals" for every deprecated protocol touched since 2020,
      starting with anything that ever held an unlimited USDC/DAI/USDT approval
    - treat "protocol shut down" as "revoke today", not "nothing to do"
    - prefer capped approvals over infinite ones where the UI allows it; Permit2-style expiring allowances
      remove this class of risk entirely
    - wallet-level: any address that approved BarnBridge should be considered disclosed and worth rotating

This is weak advice and it is the only advice, because the risk was transferred to users by a protocol that no longer exists.

================================================================================
§5  The general rule this folder is really about

A deprecated DeFi protocol is not a museum piece. It is a **live contract with live allowances, a live admin channel, and no
operator** — which is strictly worse than a live protocol, because a live protocol has someone whose job is to notice. Two
conditions make it exploitable, and they are both common:

    quorum measured as a fraction of STAKE rather than SUPPLY  → exits lower the bar
    an admin role retained after shutdown                       → the bar still controls money

BarnBridge had both, and the price of clearing the bar was ~$600 against a ~$776K prize. The same template exists on every
DAO that (a) has no timelock on execution or has one nobody watches, and (b) still holds a role over contracts that users
have approved. It is worth saying that the standard "governance attack" advice — raise quorum, add a timelock, decentralise —
addresses none of this, because the failure was not insufficient decentralisation. It was an abandoned centre.

================================================================================
§6  Scorecard

**What worked:** nothing on the protocol side. Off-protocol, Blockaid's proposal flagging, Revoke.cash's checker and the
volunteer counter-stake prevented a third and fourth proposal, and the fact that the total stayed near $776K rather than
spreading across all eleven providers is due to those volunteers, not to BarnBridge.

**What failed:** the wind-down. A protocol that stops operating must stop being able to move other people's money, and this
one kept that power for three years with a quorum that its own users were lowering every time they left.

**What is genuinely novel here:** not the governance capture — that is a well-worn pattern — but the discovery that you do
not need to deploy malicious contract code to steal from approvals. `transferFees()` plus a redirected `feesOwner()` is
enough, and it will pass any review that asks "does the code do what it says".
