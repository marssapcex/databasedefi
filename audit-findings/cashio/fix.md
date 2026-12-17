Cashio — one assertion and an off switch, and why the assertion works when the other five did not

The fix was applied within hours and it is three lines. §1 what landed, §2 why that one comparison restores the
trust anchor where the other five did not, §3 the rest of the response, §4 what a reviewer should take from it.

================================================================================
§1  What landed

`cashioapp/cashio@7df658184c`, "patch", 2022-03-23, two functional lines:

    // programs/brrr/src/actions/mod.rs
    assert_keys_eq!(self.bank.crate_mint, self.crate_mint);

    // programs/brrr/src/lib.rs — print_cash and burn_cash
    vipers::invariant!(false, "temporarily disabled");

and `19a7df16e0` ("v0.2.1") later the same morning, which is the build that was deployed so the printer stopped
working entirely. Nothing else about the validation changed: the four other assertions stayed exactly as they were.

================================================================================
§2  Why one comparison is enough

The bank is a program-derived address. Its seeds include the crate token's key, and the crate token's seeds include
the crate mint's key (`NewBank` in `bankman`, `NewCrate` in `crate_token`, as BlockSec's analysis lays out). So
`bank.crate_mint` is not a free-form field the caller fills in: for the bank to exist as a PDA under the `bankman`
program at the seeds derived from *the real CASH crate mint*, it must have been created for that mint.

That is what makes `assert_keys_eq!(self.bank.crate_mint, self.crate_mint)` an anchor rather than another edge:

  - pre-fix, the attacker supplied a bank they created for their own mint, and every other assertion was a
    comparison between two of their own accounts — satisfiable by construction;
  - post-fix, `crate_mint` is the real CASH mint (it is the mint being inflated), so the bank must be the PDA of
    the real CASH crate. The attacker can create banks — `bankman` is permissionless — but not one at the real
    crate's seeds, because that address is already taken by the real bank and its seeds contain the real mint.

This is the whole difference between "consistent" and "authentic". Five equalities among attacker-chosen values
describe a world the attacker built; one equality against a value the attacker cannot choose ties that world to the
real one.

================================================================================
§3  The rest of the response

    08:15-08:26 UTC  exploit transactions
    08:36            Saber notified of CASH price movement
    09:57            Saber pauses all CASH pools from swapping or depositing
    09:59            Cashio announces the infinite mint and asks users to withdraw
    10:12            Saber disables all CASH pools
    10:31            Cashio deploys the new program with mints and burns disabled (`19a7df16e0`)
    days after       partial restitution by the attacker to holders under $100k; the rest never returned

Saber's postmortem commits the ecosystem to three process changes for new protocols: run Soteria static analysis,
enable Clippy and CI, and require review by authorised auditing firms with visible "not audited" status when code
changes. Cashio itself had had none of that.

================================================================================
§4  What to take out of it

**Anchor every validation chain.** The review question is not "are the accounts consistent with each other" but
"which of these values could the caller have created". Answer it for each edge, and if the answer is "all of them",
the validation is a tautology. In anchor terms: derive at least one account's key from program-owned seeds and
compare the rest to it.

**Permissionless creation is a validation problem.** `bankman` let anyone create a bank, and the existence of a
bank was treated as evidence of authorisation. Any program that lets users create "configuration" accounts must
assume those accounts will be presented as if they were official — and must therefore bind them to something
official (a mint, a PDA seeded by the protocol, an admin key) at the point of use.

**Say the missing line out loud in review.** `assert_keys_eq!(bank.crate_mint, crate_mint)` is the kind of line a
reviewer reads past, because it looks like the other five. It is the only one that matters. A useful habit: for
every validation function, print the list of accounts and mark the ones the caller could have created; the
unmarked ones are the anchor, and if there are none, stop.

**An off switch is not a fix, but it is not nothing.** `vipers::invariant!(false, ...)` stopped the bleeding within
two hours. It also meant the protocol was dead on arrival for the rest of its life, which for a stablecoin is the
same outcome at a slower speed.
