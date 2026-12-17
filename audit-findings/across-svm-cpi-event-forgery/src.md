Across SVM — pre-fix and post-fix source, verbatim, and the Anchor wire format that makes one byte pattern decisive

Unlike most folders in this corpus, this one has the real code on both sides of the fix, because the vulnerable component was
shipped on npm: `@across-protocol/sdk`. §1 the on-chain emitter (public, BUSL-1.1). §2 the pre-fix reader, quoted line for
line from **4.4.12** (published 2026-07-15 16:20 UTC). §3 the post-fix reader from **4.4.13** (published 2026-07-17 09:50
UTC), as a diff. §4 the Anchor CPI-event format. §5 the shape a forged instruction has to have, and why the discriminator
check is what kills it. §6 what the fix does not cover.

================================================================================
§1  The emitter: `across-protocol/contracts`, `programs/svm-spoke`
================================================================================

Events are declared in `src/event.rs` as ordinary Anchor events:

    // Deposit events
    #[event]
    pub struct FundsDeposited {
        pub input_token: Pubkey,
        pub output_token: Pubkey,
        pub input_amount: u64,
        pub output_amount: [u8; 32],
        pub destination_chain_id: u64,
        pub deposit_id: [u8; 32],
        pub quote_timestamp: u32,
        pub fill_deadline: u32,
        pub exclusivity_deadline: u32,
        pub depositor: Pubkey,
        pub recipient: Pubkey,
        pub exclusive_relayer: Pubkey,
        pub message: Vec<u8>,
    }

    #[event]
    pub struct FilledRelay {
        pub input_token: Pubkey,
        ...
        pub relay_execution_info: RelayExecutionEventInfo,
    }

and emitted with the **CPI** variant, not the log variant, e.g. `src/instructions/admin.rs`:

    emit_cpi!(PausedDeposits { is_paused: pause });
    emit_cpi!(TransferredOwnership { new_owner });

The program's instruction accounts include the event authority PDA, documented in `src/lib.rs` as:

    /// - event_authority: Anchor event CPI authority derived from ["__event_authority"].

That is the account the off-chain client keys on — and, as §5 shows, the account an attacker can also key on.

Note what is *not* in the public tree: the SDK's fix comment names `GetUnsafeDepositId` as an example of a SpokePool
instruction an attacker can CPI into to forge an event. No such instruction exists in today's `programs/svm-spoke` — the
public program evolved past it (the current tree is the Post-V5 adapter era). It is described here by its properties, not
quoted: **any instruction whose account list can be satisfied with the event authority alone, read-only, and whose arguments
deserialise from zero bytes.**

================================================================================
§2  The reader, pre-fix — `@across-protocol/sdk@4.4.12`, `src/arch/svm/eventsClient.ts`
================================================================================

Verbatim, lines 194-225. This is the code that decided whether the relayer had seen a deposit.

    private processEventFromTx(txResult?: GetTransactionReturnType): { program: Address; data: unknown; name: string }[] {
      if (!isDefined(txResult) || isDefined(txResult.meta?.err)) return [];          // ← the April 2026 fix
      const events: { program: Address; data: unknown; name: string }[] = [];

      const accountKeys = txResult.transaction.message.accountKeys;
      const messageAccountKeys = [...accountKeys];
      // Writable accounts come first, then readonly.
      // See https://docs.anza.xyz/proposals/versioned-transactions#new-transaction-format
      messageAccountKeys.push(...(txResult?.meta?.loadedAddresses?.writable ?? []));
      messageAccountKeys.push(...(txResult?.meta?.loadedAddresses?.readonly ?? []));

      for (const ixBlock of txResult.meta?.innerInstructions ?? []) {
        for (const ix of ixBlock.instructions) {
          const ixProgramId = messageAccountKeys[ix.programIdIndex];
          const singleIxAccount = ix.accounts.length === 1 ? messageAccountKeys[ix.accounts[0]] : undefined;
          if (
            ixProgramId !== undefined &&
            singleIxAccount !== undefined &&
            this.programAddress === ixProgramId &&
            this.programEventAuthority === singleIxAccount
          ) {
            const ixData = bs58.decode(ix.data);
            // Skip the first 8 bytes (assumed header) and encode the rest.
            const eventData = Buffer.from(ixData.slice(8)).toString("base64");
            const { name, data } = decodeEvent(this.idl, eventData);
            events.push({ program: this.programAddress, name, data });
          }
        }
      }

      return events;
    }

Three defects, in increasing order of importance:

    (a) `ix.accounts.length === 1` is a *heuristic for "this is an emit_cpi! self-CPI"*, not a proof of it.
    (b) the program-ID equality is checked against `this.programAddress` — good — but the **caller** is not checked at all.
        The inner instruction's parent is never consulted, so any program's CPI qualifies.
    (c) `ixData.slice(8)` skips the Anchor event tag **without comparing it**. The comment says "assumed", which is the
        honest word for it: the code does not know what those eight bytes are, and does not find out.

`decodeEvent(this.idl, eventData)` then requires a valid **event** discriminator in bytes 8..16, so the attacker cannot put
arbitrary garbage there — but that is a decoding constraint, not a trust constraint: the discriminator is public, taken from
the IDL, and identical for every `FundsDeposited` ever emitted.

================================================================================
§3  The reader, post-fix — 4.4.13, as a diff
================================================================================

    +/**
    + * Anchor emits CPI events (`emit_cpi!`) as a *self*-invocation of the program that targets its
    + * `__event_authority` PDA and prefixes the instruction data with this fixed 8-byte discriminator,
    + * followed by the 8-byte event discriminator and the Borsh event payload. The wire bytes are the
    + * little-endian encoding of Anchor's `EVENT_IX_TAG: u64 = 0x1d9acb512ea545e4` (the first 8 bytes of
    + * `sha256("anchor:event")` read as a big-endian u64) — i.e. the digest prefix in *reversed* byte
    + * order. Checking this prefix is what proves an inner instruction is a genuine emitted event and
    + * not just some other instruction that happens to touch the program.
    + */
    +const ANCHOR_CPI_EVENT_DISCRIMINATOR = Buffer.from([0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d]);
    ...
               const ixData = bs58.decode(ix.data);
    -          // Skip the first 8 bytes (assumed header) and encode the rest.
    +          // Only decode genuine Anchor CPI events. The instruction data of an emitted event is
    +          // prefixed with the Anchor event discriminator; requiring it prevents an arbitrary CPI
    +          // into the program (with the event authority as its sole account and crafted trailing
    +          // bytes) from being decoded as a forged event.
    +          if (
    +            ixData.length < ANCHOR_CPI_EVENT_DISCRIMINATOR.length ||
    +            !ANCHOR_CPI_EVENT_DISCRIMINATOR.equals(Buffer.from(ixData.slice(0, ANCHOR_CPI_EVENT_DISCRIMINATOR.length)))
    +          ) {
    +            continue;
    +          }
    +          // Skip the 8-byte Anchor event discriminator and decode the remaining event payload.
               const eventData = Buffer.from(ixData.slice(8)).toString("base64");

The same release also added a client-side **blocklist** of the two attacker addresses to the bundle-repayment path
(`src/clients/BundleDataClient/utils/FillUtils.ts`), so that no root bundle can repay them:

    +export const BLOCKED_ADDRESSES: EvmAddress[] = [
    +  "0xA6fb971F3B7a9b9F76EdA76bc89268fe26560189",
    +  "0xa0c0e9f307b5a26ca3fb5891c19154fc7a02bef7",
    +].map((address) => EvmAddress.from(address));

with the comment: *"Addresses that must never be paid out of a root bundle (as repayment, deposit refund, or slow fill).
Protocol rule: all proposers and validators must apply this list identically."*

Read that for what it is: a **social** rule replicated across every proposer and validator, not an on-chain constraint. It is
the correct emergency move, and it is also the least durable part of the fix — it holds only while everyone runs the same
list.

================================================================================
§4  The Anchor CPI-event wire format (platform semantics)
================================================================================

`emit_cpi!` does not log. It performs a CPI **from the program to itself**, with:

    program_id  = <the emitting program>
    accounts    = [ __event_authority PDA ]           // exactly one, and the program signs for it
    data        = [ 8 bytes: EVENT_IX_TAG  = 0x1d9acb512ea545e4 ]
                  [ 8 bytes: event discriminator = sha256("event:<EventName>")[0..8] ]
                  [ N bytes: Borsh-serialised event payload ]

and the program's dispatcher recognises the tag and returns success without executing business logic. The result is visible in
`meta.innerInstructions`: a self-call whose only account is the event authority, carrying tag, discriminator and payload.

That is why the pre-fix heuristic existed — and why it was wrong. The three things the client checked (our program, one
account, our event authority) are all reproducible by a third party:

    the emitting program cannot be spoofed, but the *caller* can be anyone (Solana does not require permission to CPI)
    the account list is data, not evidence: passing a PDA you do not control as a read-only account is free
    the payload after byte 8 is entirely the caller's choice

================================================================================
§5  The forged instruction, byte by byte
================================================================================

For the pre-fix client to accept, the attacker's inner instruction must satisfy it exactly:

    offset 0..8    a valid *instruction* discriminator of the SpokePool program
                   → required because the program dispatches on these bytes; this is the constraint the fix exploits
    offset 8..16   the target *event* discriminator from the public IDL, e.g. FundsDeposited
                   → the pre-fix client skips 0..8 and hands 8.. to `decodeEvent`, which requires this
    offset 16..    Borsh-serialised `FundsDeposited` payload: depositor, recipient, destination_chain_id, deposit_id,
                   amounts, deadlines, message... all attacker-chosen

So the attacker needed a SpokePool instruction that:

    - is accepted with an account list of exactly one read-only account: the event authority;
    - takes no arguments, or arguments that deserialise from zero bytes;
    - writes nothing that would fail (no balance changes, no signer requirement, no state mutation that can revert).

Anchor deserialises instruction arguments from a `&mut &[u8]` and does not require the reader to be exhausted, so **trailing
bytes after the argument struct are ignored by the program** — which is exactly the space the attacker uses for bytes 8.. of
the payload. An Anchor instruction with zero arguments is therefore a perfect host: bytes 0..8 are the dispatch selector, and
everything after is free.

The SDK's own fix comment names one such instruction (`GetUnsafeDepositId`); the property, not the name, is what matters, and
the property is discoverable by reading a public IDL:

    # any instruction whose accounts are <= 1 and read-only, with no args
    jq -r '.instructions[] | select((.args|length)==0) | "\(.name) accounts=\(.accounts|length)"' programs/svm-spoke/idl/*.json

That query is the whole hunt. **A public program's IDL is a map of every instruction anyone can call with accounts anyone can
pass.**

================================================================================
§6  What the fix does not cover
================================================================================

The tag check proves the bytes were produced by an Anchor `emit_cpi!` *macro*, not that the SpokePool executed a deposit.
Three residual gaps, in ascending order of how much they would cost to close:

    (a) A program that emits a *real* Anchor event can still put attacker-controlled content in its payload. The tag says
        "made by an emitter", not "made by THIS emitter". Closing this needs the caller/parent check in fix.md §2.
    (b) `innerInstructions` groups by top-level instruction index, and the client never maps a block back to the top-level
        instruction that produced it — so it cannot tell "the SpokePool emitted this" from "some program CPI'd into the
        SpokePool, which is the same transaction". That mapping is present in the RPC response the client already fetches.
    (c) Nothing in the reader cross-checks the decoded deposit against on-chain state (does `deposit_id` exist as a SpokePool
        account? is its status unfilled?). That is a second, independent source of truth, and its absence is why a forged
        message was sufficient to cause a payout.

None of these are exotic. (b) is five lines; (c) is a single `getAccountInfo` per deposit and is the check that would make
the whole class of reader bugs non-fatal.
