Solana ZK ElGamal, part two — the one line, the switch that actually shipped, and what re-enabling would take

The fix for this vulnerability is one line of Rust. The fix that went to production was a feature shutdown. Those
are different things and the entry keeps them apart: §1 the line, §2 why it closes the hole, §3 what was actually
deployed and the grep evidence behind that statement, §4 the timeline, §5 the regression test and the enumeration
rule that would have caught it in April, §6 what turning the feature back on would require.

================================================================================
§1  The line
================================================================================

Quoted from ZK Security's write-up (not from a commit — see §3 for why that is not available to me):

            transcript.append_scalar(b"z_max", &z_max);
            transcript.append_scalar(b"z_x", &z_x);
    +       transcript.append_scalar(b"c_max_proof", &c_max_proof);
            transcript.append_scalar(b"z_delta_real", &z_delta_real);
            transcript.append_scalar(b"z_claimed", &z_claimed);
            let w = transcript.challenge_scalar(b"w");

Position matters and the position is the fix: after `c` is drawn (so the OR split can be committed), before `w`
is drawn (so the batching weights cannot be predicted given `c_max_proof`).

================================================================================
§2  Why it closes it
================================================================================

Before: `w` is a function of `(domain, Y_max, Y_delta, Y_claimed, z_max, z_x, z_delta, z_claimed)`. The
verification equation, being affine in `c_max_proof`, has a closed-form solution that depends on `w` — and `w`
does not depend on the value the attacker is solving for. One equation, one unknown, no search.

After: `w` is a function that also includes `c_max_proof`. The equation to satisfy becomes

    A(c_max_proof) · c_max_proof + B(c_max_proof) = 0

with `A`, `B` depending on a hash of `c_max_proof`. A solution is a fixed point of a cryptographic hash, i.e. the
standard Fiat–Shamir extraction argument applies again: if a prover can answer two different challenges for the
same commitments, the witness can be extracted; a hash that binds the prover's messages is what makes "two
different challenges" impossible to arrange on demand.

There is no other change, no format change, no new field, and no change to the OR-proof construction itself. The
protocol was sound; the transcript was not.

================================================================================
§3  What was actually deployed
================================================================================

The June incident was not closed by this line. It was closed by removing the feature:

    2025-06-11  Token-2022 confidential transfers disabled through a **multisig upgrade of the Token-2022
                program** — the token program is upgradeable by its multisig, so the instructions that would
                consume a forged proof could be turned off there
    2025-06-19  the **ZK ElGamal Proof program disabled** at epoch 805, 06:00 UTC
    2025-06-25  postmortem published

Patched client versions named in the postmortem: Agave `v2.2.16`, Jito-Solana `v2.2.16`, Firedancer
`v0.505.20216`.

What those versions contain is checkable, and I checked:

    file: zk-sdk/src/sigma_proofs/percentage_with_cap.rs
    grep -c 'append_scalar(b"c_max_proof"'      v2.2.16 -> 0        v2.3.7 -> 0
    grep -c 'append_scalar(b"z_max"'            v2.2.16 -> 1        v2.3.7 -> 1

So the April-era ordering is what shipped in the "patched" 2.x releases: the four `z` appends are there (the April
fix), the `c_max_proof` append is not. The mitigation in those releases is that the program is disabled at the
bank level; the verifier in the crate remains forgeable if it is ever fed a proof.

This is worth saying precisely because it is easy to say imprecisely. It is **not** "Solana shipped a fix that
doesn't work". It is: the emergency response was to turn the program off, and the code fix landed — if it landed —
in the extracted crate (`solana-program/zk-elgamal-proof`, named verbatim in `agave@v3.0.0`'s `zk-sdk/README.md`)
rather than in the 2.x release branch. That repository was not reachable from this environment, so the commit for
§1's line is not in this folder. Anyone who needs it should look there first; the absence is recorded rather than
guessed at.

================================================================================
§4  Timeline
================================================================================

    2025-06-10         report by suneal_eth (ZK Security)
    2025-06-11         confidential transfers disabled on Token-2022 (multisig upgrade)
    2025-06-19 06:00Z  ZK ElGamal Proof program disabled, epoch 805
    2025-06-25         postmortem: solana.com/news/post-mortem-june-25-2025
    2025-06-26         technical write-up + public PoC (randomsleep/agave@04a9559)

Context the postmortem provides and that the vlog should repeat: mints that had initialised confidential
transfers (PYUSD, AUSD, USDG) had **not** enabled them for end users, and no exploit is known. The gap between
report (06-10) and switch-off (06-19) is nine days — longer than April's 30 hours, and the reason is structural:
in April a validator upgrade was enough, in June the same program had to be turned off at a coordinated epoch
because the code path could not be patched in place for a feature that was already live on some clusters.

That asymmetry is the operational lesson of the series: **an emergency patch is easy when you control the binary;
it is hard when you control only the activation.** Turning something on is a decision you can make quickly.
Turning it off, in a decentralised cluster with an epoch boundary, takes nine days and a coordinated announcement.

================================================================================
§5  The test, and the enumeration rule
================================================================================

The regression test (pseudo-Rust, same as episode 2's §5, now with the field that mattered):

    // every prover-sent scalar must move the transcript
    let cases = [
        ("c_max_proof", proof.with_c_max_proof(proof.c_max_proof() + Scalar::ONE)),
        ("z_max",       proof.with_z_max(proof.z_max() + Scalar::ONE)),
        ("z_x",         proof.with_z_x(proof.z_x() + Scalar::ONE)),
        ("z_delta",     proof.with_z_delta(proof.z_delta() + Scalar::ONE)),
        ("z_claimed",   proof.with_z_claimed(proof.z_claimed() + Scalar::ONE)),
    ];
    for (name, mutated) in cases {
        assert!(verify(&mutated, ...).is_err(), "{name} is not bound to the transcript");
    }

On the April-fixed tree the first row fails; that is this vulnerability, expressed as a one-line assertion.
On the June-fixed tree all five pass. The test needs no knowledge of the algebra, which is the point: it is a
structural test of a hash, not a test of a proof system.

The enumeration rule, spelled out because April's sweep is the counter-example:

    1. Open the proof struct, and the structs nested inside it. List every field.
    2. Classify: points (commitments/handles) are absorbed as points; scalars are absorbed as scalars.
       Do not classify by *name* — `c_max_proof` is a challenge, not a response, and it is still prover-sent.
    3. Count: N scalar fields ⇒ N `append_scalar` calls between the domain separator and the last
       `challenge_scalar` used in the final equation.
    4. Check the order: no batching weight (`w`, `ww`, `www`, `d`) may be derived before the last scalar append.

`PercentageWithCapProof` has five scalar fields after `c`: `z_max`, `z_x`, `z_delta`, `z_claimed`,
`c_max_proof`. April appended four. The diff looked complete because it was complete *for everything named `z`*.

================================================================================
§6  What re-enabling would take
================================================================================

Not a recommendation, a checklist — since the program is off and the crate's 2.x line still has the old ordering:

  1. Ship §1's line in the client crate **and** in the verifier, in the same release. A client that appends and a
     verifier that does not (or the reverse) derive different `w` and every honest proof fails; this is a
     transcript-breaking change, exactly as in April.
  2. Version the transcript. Two years of two rounds of this argue for a domain separator that encodes the
     transcript layout, so a proof cannot be interpreted under the wrong ordering. Cheap, and it turns a silent
     forgery into a clean rejection.
  3. Re-audit the enumeration, not the diff: list the scalars of all seven proof structs and the appends of all
     seven verifiers, side by side, in one table, with a test row per field (§5).
  4. Keep the disable switch. The reason no funds were lost in June is that a switch existed and was used. A
     native program that verifies proofs for a live feature should have an activation epoch and a documented
     deactivation path *before* the feature is enabled, not after.

The last item is the one I would put in a design review: for anything consensus-adjacent, the ability to turn it
off is part of the feature, and its cost is measured in epochs, not in releases.

================================================================================
§7  The pattern lesson, in one paragraph
================================================================================

April fixed seven files by one rule and got six of them right, because the rule was applied to the things the
patch author was looking at — the `z` values in the functions he was editing. The seventh was one struct field
away, in the same file, and it took ten weeks and a second report to find. Every "apply this fix everywhere"
sweep should be driven by an enumeration of the data, not by a search for the shape, and it should end with a
table whose rows are fields and whose cells are "hashed before the challenge". This entry exists because that
table was not written in April.
