Peraire-Bueno — a relay that handed over a block before asking what was signed

name  : Ethereum MEV-Boost relay boundary ("Omakase") — folder peraire
date  : maneuver April 2023 ; indictment 2024-05-08 ; mistrial 2025-11 ; judgment of acquittal 2026-11-16 (S.D.N.Y., 24-cr-293, Dkt. 294)
impact: ~$25,000,000 of sandwich bots' capital committed to trades that could not be closed at the price they paid, inside one slot (~12 seconds); the proposer's cost was ~1 ETH of penalty
type  : trust boundary — a relay revealed a builder's private payload to a proposer whose signed header it never validated, and published the block only afterwards, so the payload could be read without the block going out
src   : flashbots/mev-boost-relay @ 75823ce^ — services/api/service.go (handleGetPayload, publication), services/api/types.go (unblinding) — src.md §1-4
        fix: commit 75823ce, 2023-04-03 12:06 UTC, "Publish block before returning to proposer (#330)" — fix.md
        PoC: none published; the sequence is reconstructed in poc.md from the court's opinion and the trial record
        court: United States v. Peraire-Bueno, No. 1:24-cr-00293 (JGLC) (S.D.N.Y.), Opinion and Order, Dkt. 294, 46 pages, filed 2026-11-16

## Who and what

Anton and James Peraire-Bueno — the smart money in this case — ran a maneuver they called Omakase in April 2023.
It was aimed, precisely and deliberately, at the operators of automated sandwich bots: programs that watch the
public mempool for a large pending swap, buy just ahead of it, let the victim's own order push the price up, and
sell straight into it. The bots are unpopular, they are legal on Ethereum, and their business depends entirely on
one thing — knowing which transactions will land in the next block before they do.

Omakase's edge was reading exactly that. Not by breaking a signature, not by touching the bots' code, but by
putting a relay in a position where it had to answer a question it could not answer honestly: *what did the
proposer just sign?*

## The relay, and the one promise it makes

Ethereum commits a block every 12 seconds. Most validators do not build their own blocks; they take finished
blocks from builders through relays, under proposer-builder separation. The relay's entire value is the seal: it
shows the proposer a *header* — a summary with a block hash — and keeps the body hidden until the proposer signs
the header. Signing is the commitment; publishing is the payment for seeing the body.

In `flashbots/mev-boost-relay` at the commit that preceded the patch (`75823ce^`, the commit immediately before the patch), that promise
was implemented in `handleGetPayload` like this (src.md §1):

- the proposer's pubkey is resolved from the validator index in the request body;
- `boostTypes.VerifySignature(payload.Message(), ...)` checks the signature over the message the proposer supplied;
- a comment records the assumption: "Once the signature is verified, we know the proposer is committed to this bid";
- the payload is fetched by `payload.Slot()`, `proposerPubkey` and `payload.BlockHash()`;
- `api.RespondOK(w, getPayloadResp)` — the body goes out.

Publication came after, in a goroutine whose error was discarded, behind `DISABLE_BLOCK_PUBLISHING` (src.md §2-3).
And the unblinding step copies the proposer's `ParentRoot` and `StateRoot` into the block and splices the payload
in without inspecting either (src.md §4).

So the relay checked that the signature was the proposer's over the proposer's own bytes, and never that those
bytes were the bid it was about to reveal. Four fields of that header — parent hash, state root, block hash, and
the rest — were never compared against anything the relay held.

## What that permitted, in order

**Lure.** Eight transactions went into the public mempool, shaped like the pending swaps a sandwich bot hunts. The
bots priced their sandwiches and submitted bundles. (The lures were never withdrawn; the court notes they were
executed on chain within about a minute. That fact later mattered enormously — see the ruling.)

**Let the bundle build.** Searchers send bundles to builders; builders assemble a block and offer only its header.
The body — containing the bots' buys and sells — sits with the relay, sealed.

**Ask for the body with a header that means nothing.** On the slot where their own validator was the proposer, the
smart money signed a header with parent and state roots set to zero: a block that could never exist. The block-hash
field, which is what the relay's lookup uses, was left correct. The signature verified, the lookup succeeded, and
the payload was returned — with the bots' bundled transactions in it. Nothing in the relay noticed that the header
it had been handed described a different block than the one it was unsealing, because nothing in the relay read
those fields at all.

**Publish a different block.** Publication was a best-effort goroutine that ran *after* the response. So the payload
could be read and the block not published. The smart money built their own block: the bots' buys kept, so the price
still went up; the lure removed and replaced by their own sells into that pump. Their block went out; the builder's
did not. When the bots' sell legs arrived there was no demand left, and the capital they had committed was worth
less than they paid.

**Pay the penalty.** A validator that proposes nothing of the block it won is penalised. That cost was about 1 ETH.
Against ~$25,000,000 of committed bot capital and the information in one 12-second window, the trade's economics
were never in doubt. That asymmetry — a bounded, published, cheap penalty against an unbounded payoff — is the
real vulnerability, and no line of code was ever going to fix it.

Flashbots patched it the next day: publish first, then answer. Fix.md quotes the diff.

## Why the fraud case failed — and what it did not decide

The government indicted the brothers on 2024-05-08 in three counts: conspiracy to commit wire fraud, wire fraud, and
conspiracy to commit money laundering. A four-week trial ended in November 2025 with a hung jury and a mistrial.
The defence moved under Rule 29 for a judgment of acquittal. On 2026-11-16 Judge Jessica G. L. Clarke granted it, in
a 46-page opinion (Dkt. 294), and entered a judgment of acquittal for both — which, unlike a vacated conviction,
cannot be appealed and cannot be retried.

Her framing is the whole case:

    "The question before the Court is not whether the Peraire-Buenos' conduct was right or moral, or even whether
    it violated uncharged crimes. It is simply whether the evidence at trial, construed in a light most favorable
    to the Government, could support wire fraud and related convictions in this case."

Wire fraud requires a material misrepresentation — a statement that is false and that the listener relies on. The
court records that it "repeatedly attempted" to get the government to say which statements those were. At various
points the government offered seven; by the acquittal motion it was down to three features of Omakase. Each failed:

**The lures were a false signal of intent to trade.** They were never withdrawn, and were published to the chain
within about a minute. A pending transaction is not a promise about where it lands or what it is bundled with;
"no trader who places a transaction in the public mempool would agree to be sandwiched."

**It was spoofing.** Spoofing works as a fraud theory because a regulated exchange publishes rules against placing
orders you intend to cancel, so every order carries an implicit representation. Ethereum has no such rules.
"The lure transactions in Omakase were not placed on a regulated market with rules prohibiting this conduct."
The court's language about the network is blunt: it is "an explicitly trustless environment", it "relies primarily
on economic incentives to influence validator behavior and lacks rules by design", and "it is the validator's
prerogative to add any block to the chain that it wants".

**The signature on the block header promised publication.** It does not. Signing identifies the validator and
commits it to propose that block or lose stake — and the brothers signed with the address that could be, and was,
slashed. The header was therefore accurate about the only thing it said. And on the substance: the relay never
checked the falsified fields, so the false signature "had no effect on the behavior of its recipient" and was
incapable of being material. This is where the code and the ruling meet, and it is worth stating flatly: the
missing validation in the relay is what made the lie non-actionable in law. The court even names the mechanism —
"The success of Omakase hinged on the fact that the relay was not checking the contents of the parent and state
roots in the returned blockheader."

**Hiding who they were.** Goes to intent, not to falsity. It cannot substitute for a specific false statement, and
neither can the scheme as a whole.

The court rejected the government's other routes too — that the conduct was "improper, objectionable, or even
despicable" is expressly not the test. And it did not hold the conduct innocent: it says the evidence could
arguably show a scheme to obtain cryptocurrency from the sandwich traders. It held that wire fraud was not the
statute that fits. The money-laundering conspiracy fell with the predicate: "Without wire fraud, the predicate
unlawful activity is absent." A footnote declines to decide a due-process challenge to the superseding indictment,
while acknowledging that "this prosecution raises serious due process concerns."

The opinion cites *United States v. Eisenberg*, 784 F. Supp. 3d 579 (S.D.N.Y. 2025) — the Mango Markets case in
this repository — for the same proposition, six months apart in reasoning and a year apart in filing: a
permissionless protocol that publishes no rules gives a prosecutor nothing to point at. What neither ruling decides
is whether the conduct was lawful in any other sense. Commodities law, securities law, state statutes, and civil
claims by the traders who lost funds were all untouched. One wallet holding about $3 million of the proceeds was
frozen; the rest had moved by October 2023.

## The technical lesson, separated from the verdict

Two pieces of software disagreed about what a signature meant. The relay read it as "this block will be published";
the proposer's signature said only "this pubkey signed these bytes". Everything else follows from that gap:

- **verify the message, not just the signature.** A signature proves who signed; it says nothing about whether the
  bytes describe what you are about to reveal. Compare every field of the signed header against the stored bid —
  hash, parent, roots, value — before releasing a payload;
- **make the reveal and the publication one event.** If the body can be seen without the block going out, the seal
  is a suggestion. The patch is three lines of ordering, and it is the whole fix;
- **no switch that turns an invariant off.** `DISABLE_BLOCK_PUBLISHING` existed for testing and made publication
  optional in production;
- **price the penalty.** A validator's worst case for withholding a block must exceed what the block's contents are
  worth to anyone who can read them. At ~1 ETH against millions, it did not, and the entire maneuver is a bet on
  that ratio.

The legal lesson is narrower than "code is law": an automated system's silence is not a representation, and a rule
that exists only in a specification is not a rule a fraud statute can enforce. Both of the S.D.N.Y. acquittals in
this repository say the same thing in different words — if the protocol wants a promise, the protocol has to publish
it, and if it wants the promise kept, the code has to check it.

## Timeline

    2023-04 (early)   eight lure transactions published; sandwich bundles form around them; the proposer signs a
                      header with zeroed parent and state roots; the relay returns the payload; a different block
                      is published; ~$25M of bot capital committed at unrecoverable prices
    2023-04-03        Flashbots patches the relay, within a day of the maneuver per reporting: publish before
                      returning to the proposer (commit 75823ce, 12:06 UTC)
    2023-10           all but ~$3M of the proceeds moved; one wallet frozen
    2024-05-08        three-count indictment unsealed; both arrested
    2025-11           four-week trial ends with a hung jury; mistrial declared
    2026-11-16        Rule 29 granted (Dkt. 294): judgment of acquittal on all three counts, case closed
