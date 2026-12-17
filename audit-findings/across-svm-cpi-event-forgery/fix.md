Across SVM — what shipped, what the discriminator check actually proves, and the five lines that would be stronger

§1 the fix as shipped, §2 the stronger reader: parent linkage and state cross-check, §3 the on-chain hardening that removes
free CPI hosts, §4 why "fill now, prove later" is a credit product, §5 what every event-driven relayer should audit today,
§6 scorecard.

================================================================================
§1  The fix as shipped (4.4.13, 2026-07-17 09:50 UTC)
================================================================================

    - `processEventFromTx` now compares the first 8 bytes of every candidate instruction to Anchor's
      `EVENT_IX_TAG = 0x1d9acb512ea545e4` and `continue`s on mismatch (src.md §3). This is the CVE-2026-84996 fix.
    - `BLOCKED_ADDRESSES` ([0xA6fb…0189, 0xa0c0…bef7]) added to the bundle-repayment path: no root bundle may repay,
      refund or slow-fill those addresses, and the comment makes it a *protocol rule that all proposers and validators
      must apply identically*.
    - Solana as an origin chain was disabled within ~25 minutes of the first forged request; Solana deposits resumed
      **2026-07-17 17:05 UTC through Circle CCTP**, ~12 h later, with intent-based routing kept off pending further review.
    - Users made whole; SEAL 911 engaged; attacker addresses published; part of the proceeds (331.8 ETH, ~$623,900)
      returned on 2026-07-28.

The tag check is correct, minimal, and kills the exact forgery in poc.md §2 — because a forged instruction's first 8 bytes
must be a valid SpokePool *instruction* discriminator for the program to dispatch, and no instruction discriminator equals
the Anchor event tag. It costs one `Buffer.equals`. There is nothing to criticise in it as a patch.

================================================================================
§2  The stronger reader: five lines the client already has the data for
================================================================================

The tag proves *an Anchor event macro produced these bytes*. It does not prove the SpokePool produced them — any program that
calls `emit_cpi!` also emits that tag. Two additional checks close the gap, and both use fields already present in the RPC
response the client fetches.

**(a) Parent linkage.** `meta.innerInstructions` is an array of blocks keyed by `index`, the index of the **top-level**
instruction whose execution produced those inner instructions. A genuine `emit_cpi!` is nested inside a SpokePool
invocation, so:

```ts
const topLevel = txResult.transaction.message.compiledInstructions[ixBlock.index];
const parentProgram = messageAccountKeys[topLevel.programIdIndex];
if (parentProgram !== this.programAddress) continue;   // someone else's program CPI'd into us → not our event
```

This single check rejects the July forgery **without the discriminator check** — the attacker's CPI lived inside their own
wrapper program, not inside a SpokePool instruction. It also generalises to every future variant in the same family, because
it validates *who is emitting*, not *what the bytes look like*. Note the caveat honestly: nested CPIs from a genuine SpokePool
instruction that in turn calls a third program which calls back into the SpokePool would be rejected as well, so the rule
must be "the parent is the SpokePool, or is a program the SpokePool invoked" — a depth-1 rule is enough for this codebase
because `emit_cpi!` is always a direct self-CPI.

**(b) Cross-check the claim against state.** A decoded `FundsDeposited` carries a `deposit_id`. The SpokePool's deposit
accounts are PDAs derived from that id; if the account does not exist, there was no deposit. One `getAccountInfo` per event:

```ts
const [depositPda] = PublicKey.findProgramAddressSync(
  [Buffer.from("deposit"), Buffer.from(event.deposit_id)], this.programAddress);
if (!(await this.connection.getAccountInfo(depositPda))) continue;   // claim without state = forgery
```

This is the check that makes the entire class non-fatal, and it is the one every relayer should have regardless of how good
its event decoding is: **events are advertisements; accounts are state.** Any system that pays money on an advertisement
without reading the state is one decoding bug away from this incident.

**(c) A regression pair, in CI, forever.** The two tests in poc.md §6 — forged rejects, genuine decodes — must run on every
change to the reader. The April 2026 disclosure and the July 2026 exploit are the same seam found twice; the difference
between them is that the second time nobody had a test for the neighbouring case.

================================================================================
§3  The on-chain half: stop publishing free CPI hosts

The forgery needed a SpokePool instruction that could be invoked with the event authority as its only account, read-only, with
trailing bytes ignored. That is a property of the *program's* instruction surface, and it is cheap to shrink:

    - any instruction that cannot change state, cannot require a signer, and takes no arguments is a free host for
      attacker-controlled bytes in the eyes of any shape-matching reader. Either give every such instruction at least one
      meaningful account (the caller's signer, the state account), or delete it
    - derive the event authority check into the IDL/docs so integrators know which PDA they must see, and consider a
      program-side "emitted event counter" account that increments on every `emit_cpi!` — then a reader can verify
      *n* events against a counter, which no single forged instruction can fake
    - keep the `event_authority` out of any instruction that a third party can call without it signing. `emit_cpi!` has the
      program sign for it; a plain `AccountInfo` in an attacker-callable instruction does not

The counter idea is the strongest cheap primitive here, because it converts "did this event happen?" from a decoding question
into an accounting reconciliation.

================================================================================
§4  "Fill now, prove later" is a credit product, and should be priced like one

Across' architecture is the reason this cost $3.35M instead of $41.7M: relayers front their own capital and are repaid from an
optimistically-verified root bundle, so a forged claim cannot reach user deposits. That is a good design. It also means the
relayer is, functionally, **extending credit against an unverified claim**, and this incident is a default caused by bad
underwriting rather than a bridge hack.

What that implies, concretely, for any relayer or solver network:

    - per-claim limits should be derived from the *proof* timeline, not from available inventory: a claim is unsecured
      until settlement, so it belongs in a credit exposure bucket with caps and concentration limits
    - anomalous *shape* of flow is the signal: 1,627 deposits from 1,627 fresh wallets, all paying one destination address,
      in 67 minutes, is not organic demand — it is a single economic actor. Aggregate-by-recipient would have shown one
      address receiving $41.7M of claims
    - per-origin-chain circuit breakers belong on the *claim* side, not only on the payout side: "if unfilled claim volume
      on this origin exceeds X in Y minutes, stop filling and escalate"

In this incident the effective limit was the relayer's balance, which is why the fill ratio by value was 10.8%. That is not a
control; it is an accident that happened to be shaped like one.

================================================================================
§5  What every event-driven relayer or indexer should audit today

    [ ] is any protocol state derived from `logs`/`innerInstructions` rather than from accounts? If yes, that is a claim
        pipeline and needs its own threat model
    [ ] does the reader verify the *parent* top-level instruction's program, not just the emitting program id?
    [ ] does it verify a macro-level tag/discriminator, or does it "skip the first N bytes (assumed header)"? Search the
        codebase for the words "assumed" and "skip"
    [ ] does every decoded deposit/fill/withdrawal have a corresponding account read before money moves?
    [ ] are failed transactions excluded? (Across fixed that in April 2026 — the early return is at the top of the pre-fix
        function, and the July bug was three lines below it)
    [ ] is there a fixture in CI that feeds a *forged* transaction and asserts zero events? An honest-path test cannot fail
        on this bug class
    [ ] is the program's IDL scanned for instructions callable with zero cost and ≤1 account, and are those documented as
        known-free CPI hosts?

================================================================================
§6  Scorecard

**What worked:** detection in ~23 minutes on a 67-minute attack; Solana origin disabled immediately rather than negotiated
over; a correct one-line fix published in ~4.5 hours; service restored through a **different** rail (CCTP) instead of
re-enabling the affected reader on the same day; users unaffected; addresses published; a partial voluntary return of
~$623,900 a week later. For an incident of this class that is close to a best-case response.

**What failed, twice, in the same function:** the same trust boundary was disclosed in April 2026 (failed transactions emit
data) and exploited in July 2026 (any program can emit data). The April patch added the `meta.err` early return; the July
patch added the tag comparison. A third sibling — the caller is never checked — is still available to anyone who reads
src.md §2, and the discriminating reader will notice that the client is *still* matching on a shape, now with a prefix.

**The lesson in one line:** an event is a **claim about state**, and a reader that believes claims without reading state is
not doing validation, it is doing translation. The five lines in §2(a) and §2(b) are what turn translation back into
validation — and the fact that they were available in the same RPC response the reader already fetched, on the same day the
first bug was disclosed, is the part of this incident that is hard to be generous about.
