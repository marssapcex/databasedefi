Zcash Orchard — a scalar multiplication that never touched the point it was given

name  : Zcash Orchard pool — `halo2_gadgets` variable-base scalar-multiplication gadget — folder orchard
date  : found 2026-05-29 (disclosed to ZODL the same night); Orchard disabled by soft fork at block 3,363,426 (Zebra 4.5.3, 2026-06-01/02); corrected circuit live with NU6.2 at block 3,364,600 (zebrad 5.0.0, 2026-06-03); public disclosure 2026-06-04
impact: unlimited and undetectable counterfeit ZEC *inside* Orchard — one note spendable again and again, each spend with a fresh nullifier; capped only by the pool turnstiles when value leaves the pool. Orchard held roughly 4.5M ZEC (>$2B) at the time. No evidence of exploitation was found; the disclosure is explicit that none can be proved either way
type  : circuit soundness — `assign_advice` where `copy_advice` was required. The base point of the incomplete-addition loop was never constrained to the real base, so the circuit proved `pk_d = [ivk] g_d` for a `g_d` the prover chose
src   : zcash/halo2 — halo2_gadgets/src/ecc/chip/mul/incomplete.rs, pre-fix commit 32a87582dfb0ad9364ef3ffe71751ceab2a502ea, L309-L310 — src.md §1-4
        fix: commit d8e48efddbe4746d76eb2c8a843a6ddc2b9a727a (authored 2026-05-31), "halo2_gadgets: Anchor variable-base scalar-mul incomplete-addition base" — fix.md
        advisory: GHSA-ww9q-8r59-xv46 / CVE-2026-54496, CVSS 9.3, CWE-345 (ZcashFoundation/zebra)
        PoC: Hornby's counterfeiting PoC was never published and ran only in local regtest — poc.md §1-2; the fix ships the closest public artifact, a regression test that counts the missing copy constraints (poc.md §3)

## What Orchard was supposed to prove

Orchard (NU5, May 2022) is Zcash's shielded pool built on Halo 2 — no trusted setup, and every Spend
or Output is an Action carrying a proof. Among the statements an Action's circuit must establish is
the **diversified address integrity** condition:

    pk_d = [ivk] · g_d

`g_d` is a diversified base point derived from the address's diversifier — a per-address point, so it
cannot be a constant in the circuit; `ivk` is the incoming viewing key; `pk_d` is the address's public
key. This equation is what binds an Action to the right key material: `ivk` is itself derived from
`ak` and `nk`, and `nk` is what the nullifier is computed from. If the equation holds for the honest
`g_d`, a spender is stuck with the note's real `nk` and therefore its real nullifier — one spend.

The multiplication is done by `halo2_gadgets::ecc::chip::mul`, a variable-base double-and-add. For
performance its inner stage uses **incomplete** addition, which is safe only if the two points being
added are never equal or inverse. Upstream handles that: the first and last stages use complete
addition, and reaching a degenerate case would require solving discrete log. The soundness argument
therefore rests on one property — that the loop really is operating on `g_d`.

## The missing check

In `incomplete.rs`, inside the loop, the base coordinates were written with `assign_advice` (src.md §3):

    // Assign `x_p`, `y_p`
    region.assign_advice(|| "x_p", self.double_and_add.x_p, row + offset, || x_p)?;
    region.assign_advice(|| "y_p", self.y_p, row + offset, || y_p)?;

`assign_advice` fills a cell with a witness value and constrains nothing about it. The neighbouring
`q_mul_2` gate was doing real work — but only the work of *constancy*:

    let x_p_check = x_p_cur - x_p_next;
    let y_p_check = y_p_cur - y_p_next;

That forces every loop row to agree with the first loop row. Nothing forced the first loop row to
agree with `base`. The gate was checking that the prover used the *same* base eleven times, and never
that it was the *right* base.

The commit that fixed it states the consequence in one sentence: *"A prover could therefore run the
incomplete loop against a free constant `B' != base`, making the gadget output `[a] base + [b] B'`
rather than `[scalar] base`."* The gadget's output was still internally consistent — every constraint
in the loop was satisfied — it just was not a multiple of the point it was handed.

## The attack, in four steps

The advisory's account (poc.md §2), which is the prover's side of the same fact:

**Pick a wrong `nk`.** Any nullifier key, not the note's real one.

**Let the circuit derive `ivk` honestly from it.** Other constraints force `ivk = Commit^ivk_rivk(ak, nk)`
with that wrong `nk` — so the spender now has a wrong `ivk`, which the integrity check should reject.

**Defeat the integrity check with the free base.** Solve for a point `B'` such that `[wrong_ivk] · B' = pk_d`,
and assign `B'` as `x_p`/`y_p`. Since the prover knows `wrong_ivk` and `pk_d`, and the group has known
order, this is arithmetic, not a search. The circuit accepts, because the base was never pinned.

**Spend, repeat.** The nullifier is computed from `nk`, so every wrong `nk` yields a *different* valid
nullifier for the same note. Spend the note, pick another `nk`, spend it again. Each cycle creates
value from nothing inside Orchard — the reported PoC doubled a note's value repeatedly until a regtest
wallet exceeded 10,000,000 ZEC.

There is no forgery of a signature, no collision, no stolen key. The proof system did what it was told;
the statement it was told to prove was weaker than intended.

## Why it is called counterfeiting, and where it stopped

Inside Orchard, value is whatever the shielded proofs say it is; the exploit mints freely within the
pool and the resulting notes are indistinguishable from honest ones, which is why the disclosure says
there is no cryptographic way to determine afterwards whether it was used.

What the exploit could **not** do is inflate the total supply as observed outside Orchard. Zcash's
turnstiles account for value crossing pool boundaries: value can only leave a pool up to what the
chain has seen enter it. So counterfeit ZEC could be spent to a transparent address or into Sapling
only up to Orchard's net inflow — a large number, but a bounded one, and one that would have shown up
as a reserve discrepancy. This is the difference between "unlimited counterfeiting" and "unlimited
undetectable counterfeiting": the second is what the bug gave, and the turnstile is the only reason it
is not also unlimited theft of the supply cap.

## The response, in order

    2026-05-29 23:53 MDT  Hornby reports to Daira-Emma Hopwood and Kris Nuttycombe over Signal;
                           a second PoC follows at 02:06
    2026-05-30            ZODL engaged; coordination with miners, exchanges and infrastructure begins
    2026-06-01 (~21:30 MDT) first emergency soft fork fails — an unrelated p2p rule bans non-upgraded
                           nodes prematurely; a retry lands 60 blocks later
    2026-06-02 02:00 UTC  soft fork active at block 3,363,426 (Zebra 4.5.3): every Orchard-containing
                           transaction and block is rejected. The attack path is off, and so is the pool
    2026-06-03 00:05 EDT  NU6.2 activates at block 3,364,600 (zebrad 5.0.0), re-enabling Orchard with
                           the corrected circuit and a rotated verifying key
    2026-06-04            public disclosure; ZEC falls ~31% in 24 hours
    later                 Shielded Labs proposes a network upgrade to route all Orchard coins through
                           turnstile accounting into a new pool, so supply integrity becomes verifiable;
                           and starts a formal-verification project for the circuit

Exposure window: from NU5 activation (2022-05) to the fix, just over four years.

## Why the fix needed a hard fork for a two-line change

`copy_advice` writes the value *and* adds a copy (equality) constraint to the permutation argument.
Adding two of those changes the permutation, which changes the verifying key — and a verifying key in
Zcash is consensus. The circuit's constraint system is otherwise untouched, which is why the patch
could ship in one commit with a `CircuitVersion` enum (`AnchoredBase` / `InsecureUnanchoredBase`):
the same binary builds both keys, so a node can still validate Orchard proofs created before the fork
while refusing to accept new ones under the old key. The security-relevant diff is four lines; the
operational cost was two network upgrades in four days.

## The part worth keeping

The disclosure is careful about something most incident write-ups avoid: **the absence of evidence is
not evidence here.** Because Orchard is shielded, an exploit that doubled notes for four years would
look exactly like an exploit that never happened. Shielded Labs said so explicitly, told users not to
rely on its own assessment, and put the fix for that — turnstile accounting on a fresh pool, so supply
integrity is checkable by anyone — ahead of reassurance. That is the right instinct: a soundness bug in
a shielded pool does not just need a patch, it needs a way to audit the past.

The technical lesson is narrower and sharper. This is the same class as the cases in this collection
that involve `assign_advice`-shaped trust: **a witness that no constraint ties to anything is a free
variable, and a free variable inside a proof system is an attacker's input.** The gadget was reviewed
by cryptographers for four years because every test passed — valid witnesses produce valid proofs, and
under-constraint is invisible to functional testing. It was found on 2026-05-29 by Taylor Hornby,
working under a Shielded Labs engagement, using an AI-assisted audit framework over the Orchard
circuit within a day of a new model's release; the disclosure credits that, and it is the first case
in this repo where the discovery method is itself part of the record. The audit technique that finds
these bugs is not "read the code": it is "enumerate every value the prover supplies, and ask what
stops it from being anything other than honest."
