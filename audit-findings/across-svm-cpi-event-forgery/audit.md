Across Protocol (SVM spoke) — the relayer trusted the shape of an event, not the proof of one

name  : Across Protocol, Solana (SVM) spoke pool. Vulnerable component: the **off-chain** client that reads Solana events for
        the relayer — `SvmCpiEventsClient.processEventFromTx` in `@across-protocol/sdk`
date  : **2026-07-17**, 05:07–06:14 UTC (1,627 forged deposits). Detected ~05:30; Solana origin disabled; root-cause fix
        published in `@across-protocol/sdk` **4.4.13 at 09:50 UTC**; Solana deposits resumed 17:05 UTC via CCTP.
        **CVE-2026-84996 published 2026-12-16** (CVSS 8.7), affecting 4.2.0 up to but excluding 4.4.13 — the day this folder
        was written
impact: **~$3.35M net loss to Risk Labs' relayer**, out of **$41.7M** of forged deposit requests (1,627 events, 18 destination
        chains, one EVM recipient). The relayer **filled 581** of them, advancing **~$4.5M** of its own capital;
        **1,046 requests (~$37M) were blocked**. ~$500K of the attacker's own funds stayed trapped in the protocol, one
        official figure puts the net loss "below $4 million", and on **2026-07-28 the attacker returned 331.8 ETH (~$623,900)**
        to the Hub Pool Owner multisig. **No user funds were lost.** Across had processed **$34B** without a prior exploit
type  : **off-chain validation bug with an on-chain trigger** — a forged-event / missing-discriminator check. Not a smart
        contract bug: the SVM SpokePool program behaved correctly, Solana behaved correctly, the SVM never lost custody. The
        relayer's event reader accepted any inner instruction that *looked like* an Anchor CPI event — right program, right
        event-authority account — and decoded the payload **without verifying the 8-byte Anchor event tag** that proves it is
        one. Anyone could produce that shape by CPI-ing into the SpokePool from their own program
src   : **verbatim, both sides of the fix** — `@across-protocol/sdk` 4.4.12 and 4.4.13, `src/arch/svm/eventsClient.ts`
        (published to npm 2026-07-15 16:20 and 2026-07-17 09:50 respectively). src.md §2 quotes the pre-fix loop line by line,
        §3 quotes the post-fix diff, §4 explains the Anchor CPI-event wire format that made the discriminator decisive
        on-chain reference — `across-protocol/contracts` (BUSL-1.1), `programs/svm-spoke`: the `#[event]` definitions in
        `src/event.rs`, `emit_cpi!` call sites, and the `__event_authority` account the client keys on. The program's
        instruction set is public; the free-CPI instruction the SDK's own fix comment names (`GetUnsafeDepositId`) is **not in
        the public tree today**, so it is described here by property rather than quoted (src.md §5)
        PoC: no attacker tooling published; the forged events, the relayer's fills and the recovery are on-chain and were
        reconstructed by Across' own post-mortem plus PeckShield/SEAL 911 tracing. poc.md §1-§5 rebuilds the forgery from the
        pre-fix source, §6 gives a test that fails on 4.4.12 and passes on 4.4.13

## Verdict: the trust boundary was a shape, and shapes are free

Here is the whole bug, from the version of the file that was live on 17 July (src.md §2):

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

Read the comment: *"Skip the first 8 bytes (**assumed** header)"*. An Anchor CPI event is a self-invocation of the program,
carrying `[8-byte Anchor event tag][8-byte event discriminator][Borsh payload]`. The client checked the first two
*structural* facts — the inner instruction targets the SpokePool, and its single account is the program's event authority —
and then skipped the tag without comparing it to anything. Those two facts are **not authorisation**. They are a *shape*,
and any program on Solana can produce that shape: CPI into the SpokePool, pass the event-authority address as the sole
account, and put whatever you like after the first eight bytes.

Which means the reader's rule was, in effect: *if an inner instruction touches our program with our event authority as its
only account, believe its payload.* A deposit became a message from anyone who could build a transaction.

The post-fix code (src.md §3) is one added comparison:

    const ANCHOR_CPI_EVENT_DISCRIMINATOR = Buffer.from([0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d]);
    ...
    if (ixData.length < ANCHOR_CPI_EVENT_DISCRIMINATOR.length ||
        !ANCHOR_CPI_EVENT_DISCRIMINATOR.equals(Buffer.from(ixData.slice(0, 8)))) { continue; }

That constant is `EVENT_IX_TAG = 0x1d9acb512ea545e4` — the first eight bytes of `sha256("anchor:event")` in little-endian
order. It is not secret, and its value as a defence is not secrecy: it is that a *genuine* emitted event carries it because
Anchor's macro put it there, while a forged one cannot, because **the first eight bytes of a forged instruction have to be a
valid instruction discriminator** for the SpokePool to dispatch on at all. The fix does not add authentication; it adds a
byte pattern that only the emitters can produce. That is the entire difference between a shape and a proof.

## The shakedown

    05:07 UTC   attacker begins submitting forged deposits from 1,627 single-use Solana wallets
                ~$41.7M of face value across 18 destination chains, all paying one EVM recipient
    05:30       Across detects it; by now the Risk Labs relayer has filled 581 requests, advancing ~$4.5M
                (35.7% of the requests, 10.8% of their stated value — the relayer's own per-transfer limits
                did part of the work here)
    ~05:3x      Solana disabled as an origin chain: 1,046 requests, ~$37M, blocked
    ~09:50      sdk 4.4.13 published with the discriminator check
    17:05       Solana deposits resume through Circle's CCTP (~12 h after the first forged request)
    07-28       attacker returns 331.8 ETH (~$623,900) to the Hub Pool Owner multisig

The 10.8% fill ratio is worth pausing on. The attacker asked for $41.7M and got $4.5M advanced, because the relayer had
per-transfer and balance limits that had nothing to do with the bug. **The loss was bounded by liquidity and risk limits
rather than by validation** — which is luck rather than design, and is the same lesson as every rate limiter in this corpus.

## Why "no user funds were lost" is true and also the wrong thing to be reassured by

Across is intent-based: a relayer fronts its own capital on the destination chain and is repaid later from the Hub Pool, with
settlement verified by UMA's optimistic oracle. Users never hand custody to a pooled contract, so a forged deposit cannot
drain user deposits — there is nothing to drain. The bill lands on whoever advanced the money, here Risk Labs' own relayer.

That is a genuinely better architecture than a pooled bridge, and it is *why* this incident cost $3.35M instead of $41.7M. But
note what it does not fix: the relayer was paying out against a **claim of a deposit on a chain it could not read reliably**,
and the oracle that eventually verifies settlement had not yet spoken. The gap between "fill now" and "prove later" is exactly
the window this attack lived in, and any system that pays before proof will keep paying for it — the only variable is who
holds the bag when the proof fails.

## Honest assessment

**The most damning fact is that this seam had already been disclosed.** In **April 2026, Asymmetric Research publicly
disclosed a vulnerability in Across's Solana event handler**: failed transactions still emit event data, and a naive indexer
cannot distinguish them from successful ones. Across patched it within hours and no funds were lost. The July exploit is a
**sibling** of that bug in the same function — the April fix added the early return for `meta.err`, and the July bug was the
missing discriminator three lines below it. One hole in a trust boundary was found and closed; the adjacent one was neither
found nor tested, and it was worth $3.35M.

**The fix is correct and incomplete.** Comparing the tag proves the bytes came from an Anchor `emit_cpi!` *shape*, not that
the SpokePool executed anything. A stronger check is available in the same data the client already has: `innerInstructions`
is grouped by the index of the **top-level** instruction that produced it, and for a genuine event that top-level instruction
is a SpokePool invocation. Requiring that linkage — event CPI nested under the program's own stack frame, not under some
third program's — removes the wrapper-program route entirely, discriminator or not (fix.md §2).

**What Across did well:** detection in ~23 minutes, origin chain disabled rather than argued about, fix published in ~4.5
hours, service restored in 12 hours through a different rail (CCTP) rather than by re-enabling the same code, users made
whole, SEAL 911 engaged, addresses published. What it did not do: publish the vulnerable code, the exact replay, or a
statement about why a component that decides whether money moves was reading events from a `getTransaction` response with no
provenance check at all. The CVE arrived **five months later** — today — with an 8.7 and a one-line description.
