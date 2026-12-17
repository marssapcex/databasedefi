Across SVM — step by step: from "which instruction does the reader trust" to $41.7M of fake deposits

§1 the search, §2 the forgery, one transaction, §3 scaling it to 1,627 events, §4 what the relayer did with them,
§5 the recovery and the money, §6 the regression test, §7 provenance.

The reader's source is public (npm), so §1-§2 are written against code anyone can read. The on-chain events, fills and
recovery figures are reported; no attacker tooling or transaction references have been published.

================================================================================
§1  The search: four questions about an event-driven bridge
================================================================================

**(1) Does the bridge read state, or does it read events?**

    # does the SVM spoke emit CPI events at all?
    grep -rn "emit_cpi!" programs/svm-spoke/src | head
    # and what does the relayer's event reader key on?
    grep -rn "innerInstructions\|programEventAuthority" src/arch/svm/eventsClient.ts

Anything that reconstructs protocol state from `meta.innerInstructions` is reconstructing **claims**, not state. The moment
you see that, the question becomes: *what exactly does it validate before believing a claim?*

**(2) Enumerate the validations, then look for the one that is a shape.**

Here the list was: transaction succeeded (`meta.err` null — the April 2026 fix), inner instruction's program is the SpokePool,
its account list has length one, and that account is the event-authority PDA. Two of those four are **structural properties
that any caller can reproduce**. Only the first is a property of the chain.

**(3) Ask what a genuine event looks like on the wire, and what the reader does *not* compare.**

    # anchor CPI event data = [8B EVENT_IX_TAG][8B event discriminator][borsh payload]
    # the reader skipped the first 8 bytes as an "assumed header" — i.e. it never compared them

**(4) Find a SpokePool instruction that accepts the event authority as its only account.** From the public IDL:

    jq -r '.instructions[] | select((.accounts|length)<=1) | "\(.name) accounts=\(.accounts|length) args=\(.args|length)"' \
      programs/svm-spoke/idl/*.json

Any instruction with ≤1 accounts that is read-only and argument-free is a free host for forged payload bytes. The SDK's fix
comment names `GetUnsafeDepositId` as the one that was used; the search above is how such an instruction is found in any
program.

**Total capital needed for step 1-4: none.** It is all reading.

================================================================================
§2  The forgery, one transaction
================================================================================

    tx
     ├── ix 0 (top level): attacker_program.forge()
     │      └── inner ix: SpokePool <free instruction discriminator>
     │                     accounts: [ __event_authority PDA ]        ← exactly one, read-only
     │                     data:     [8B SpokePool instruction discriminator]
     │                               [8B FundsDeposited event discriminator]
     │                               [borsh: input_token, output_token, input_amount, output_amount,
     │                                      destination_chain_id, deposit_id, quote_timestamp,
     │                                      fill_deadline, exclusivity_deadline, depositor, recipient,
     │                                      exclusive_relayer, message]
     └── (nothing else happens — no tokens move, no SpokePool state changes)

The Solana runtime is happy: the SpokePool executed one instruction it supports, the CPI succeeded, the transaction has no
error. The relayer's `SvmCpiEventsClient` then reads `meta.innerInstructions`, matches program + single account + event
authority, skips 8 bytes it never inspects, and decodes a `FundsDeposited` event that describes a deposit **which never
happened**.

The deposit is well-formed because the attacker chose all of it: `depositor` (a throwaway wallet), `recipient` (one EVM
address), `destination_chain_id` (any of the 18 supported chains), `input_amount` (the face value), `deposit_id` (a fresh
32-byte id, so nothing deduplicates it).

================================================================================
§3  Scaling: 1,627 events in 67 minutes
================================================================================

    05:07 UTC  first forged deposit
    05:07-06:14  1,627 forged deposits, each from a **single-use Solana wallet**
                 face value ~$41.7M, across 18 destination chains, all paying one EVM recipient
    05:30      Across detects the pattern; Solana origin is disabled shortly after
    1,046 of the 1,627 requests (~$37M) are never paid

Why fresh wallets: the deposit `depositor` field comes from the wallet (and each claim should be attributable to a distinct
on-chain origin), so 1,627 wallets keeps any per-depositor or per-address heuristic from grouping them, and makes the spam
look like organic retail flow at the RPC layer. Why a single wrapper program: one deployment, unlimited uses — the forged
instructions are just CPIs.

The 1,627 events are the *claims*; nothing was ever deposited. The only real on-chain objects created by the attacker were
wallets and one program.

================================================================================
§4  What the relayer did with them

    requests seen by the relayer           1,627   (~$41.7M face value)
    requests filled                        581    (~$4.5M of the relayer's own capital advanced)
    requests blocked when Solana halted    1,046  (~$37M)
    fill ratio by count                    35.7%
    fill ratio by value                    10.8%

The relayer paid out on the destination chains — real money, out of Risk Labs' own inventory — against deposits that did not
exist. The 10.8% by value is the interesting number: the relayer's per-transfer and available-liquidity limits meant it could
only advance a fraction of the claimed face value, so **the bug's blast radius was set by the relayer's risk limits, not by
its validation**. Same lesson as every circuit breaker in this corpus: the limit is what saved the money, and the limit was
not designed for this.

Resolution: settlement is verified later by UMA's optimistic oracle, and a claim with no corresponding on-chain deposit
cannot be settled. That is why the loss is the relayer's and not the protocol's — the intent model put the at-risk capital in
front of the forged claims by design.

================================================================================
§5  The money, and the recovery

    advanced by the relayer              ~$4.5M
    attacker's own funds trapped         ~$500K  (deducted from the gross)
    net loss, official framing           "below $4 million"; ~$3.35M quoted by several trackers
    2026-07-28                           attacker returns **331.8 ETH (~$623,900)** to the Hub Pool Owner multisig
                                         (identified by PeckShield); not described as a settlement by Across
    user funds lost                      $0
    service restored                     2026-07-17 17:05 UTC via Circle CCTP (~12 h), intent routing kept off
    incident addresses                   Solana 8bkoZTaTBBtAPczgHqD4XVxWtvBkiy4crtexEtYDYSL
                                         EVM 0xa0C0e9f307b5A26cA3FB5891c19154fc7A02BeF7
                                         EVM 0xA6fb971F3B7a9b9F76EdA76bc89268fe26560189

Note the shape of the disposition: the stolen asset was relayer inventory on 18 destination chains, and part of it came back
voluntarily a week later. There was no pause lever on Solana and no way to unwind the fills, which is the argument for
treating "fill now, prove later" as a credit-risk product rather than a validation problem.

================================================================================
§6  The regression test
================================================================================

The test that separates 4.4.12 from 4.4.13 needs no validator: `processEventFromTx` takes a `GetTransactionReturnType`
object. Feed it a hand-built one.

```ts
// fixtures: a *successful* tx whose only inner instruction is a CPI into the SpokePool
// with the event authority as its sole account, whose data is a valid instruction
// discriminator followed by a valid FundsDeposited event discriminator + payload.
const forged = buildForgedTxResult({ programId, eventAuthority, depositId, amount: 1_000_000n });

test("client must not decode a forged CPI as a deposit", () => {
  const client = new SvmCpiEventsClient({ /* ... */ });
  // @ts-expect-error private access in test
  const events = client.processEventFromTx(forged);
  expect(events.filter((e) => e.name === "FundsDeposited")).toHaveLength(0);   // 4.4.12: 1  →  4.4.13: 0
});

test("client still decodes a genuine emit_cpi! event", () => {
  const genuine = buildGenuineTxResult({ /* data starts with 0xe445a52e51cb9a1d */ });
  // @ts-expect-error
  expect(client.processEventFromTx(genuine)).toHaveLength(1);
});
```

Two assertions, and the first one is the whole incident: **a message that no program emitted must not be decodable as an
event.** The second matters just as much — a fix that rejects forgeries by rejecting everything is not a fix, and the
regression pair is what pins both directions.

A second test belongs next to it, and it would have caught the bug one layer earlier:

```rust
// for every instruction in the IDL: can it be invoked with the event authority as its only account?
#[test]
fn no_instruction_is_a_free_cpi_host() {
    for ix in idl.instructions {
        if ix.accounts.len() <= 1 && ix.args.is_empty() {
            assert!(ix.requires_a_non_authority_account(), "{} can host forged event bytes", ix.name);
        }
    }
}
```

The property "there exists an instruction any program can call with zero cost and one free account" is not a bug by itself.
It becomes a bug the moment a client trusts a shape rather than a tag — which is exactly what the pre-fix reader did.

================================================================================
§7  Provenance

    verbatim, public      `@across-protocol/sdk` 4.4.12 and 4.4.13, `src/arch/svm/eventsClient.ts`
                          (npm publish times: 2026-07-15 16:20 UTC and 2026-07-17 09:50 UTC), and the `BLOCKED_ADDRESSES`
                          addition in `src/clients/BundleDataClient/utils/FillUtils.ts` — src.md §2-§3
                          `across-protocol/contracts` (BUSL-1.1): `programs/svm-spoke/src/event.rs`, `emit_cpi!` call sites,
                          the `__event_authority` derivation (src.md §1)
    reported              the July 17 timeline (05:07 first forged request, 1,627 events, 18 chains, ~$41.7M face,
                          581 filled / ~$4.5M advanced, 1,046 blocked / ~$37M), the halt, sdk 4.4.13, the ~12 h CCTP
                          restoration, the three flagged addresses, the 331.8 ETH return on 07-28 (Across post-mortem,
                          PeckShield, SEAL 911, and the outlets that reproduced them)
    reported, disputed    the loss figure: "below $4M" and "$3.35M net" are both in circulation — they differ on how the
                          ~$500K of trapped attacker funds and later ETH price moves are counted. Both are printed here;
                          neither is asserted as final
    reported, earlier     **2026-04** the same seam was publicly disclosed by Asymmetric Research (failed transactions emit
                          event data; a naive indexer cannot distinguish them), patched within hours, no funds lost.
                          The July defect is the sibling of that one in the same function (the `meta.err` early return is
                          visible at the top of the pre-fix function, src.md §2)
    today                 **CVE-2026-84996**, CVSS 8.7, `@across-protocol/sdk` >= 4.2.0 < 4.4.13, published 2026-12-16:
                          missing check for the 8-byte Anchor CPI event discriminator in `processEventFromTx`
    derived here          the byte-level forgery layout (§5), the IDL query that finds a free-CPI host, the two regression
                          tests, the "caller is never checked" gap and the `innerInstructions` parent-mapping fix (fix.md)
    NOT claimed           that the attacker used `GetUnsafeDepositId` specifically — the SDK's own fix comment names it, but
                          that instruction is not in the public `contracts` tree today; that every named destination chain was
                          paid; the attacker's identity; that the 331.8 ETH return was negotiated
