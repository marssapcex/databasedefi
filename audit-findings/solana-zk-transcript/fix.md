Solana ZK ElGamal — the seven-file patch, the compatibility price, and the test that would have caught both rounds

The fix is small, mechanical and correct for six of the seven files it touches. §1 is what landed, file by file.
§2 is why "append before you derive" is the whole fix and not a mitigation. §3 is the compatibility cost and why
this could not be a quiet crate bump. §4 is the timeline and the version numbers an operator needs. §5 is the
regression test nobody wrote — the one that would have caught episode 3 ten weeks early — and it is ours.
§6 is the completeness audit of the fix itself.

================================================================================
§1  What landed
================================================================================

`anza-xyz/agave@8a085eebcb901b6846d1f82f4636667742146545`, commit message verbatim:

    v2.1: ZK Fix - hash the scalar proof components into the transcript (backport of #5883) (#5884)

    ZK Fix - hash the scalar proof components into the transcript (#5883)

    * hash the scalar proof components into the transcript to derive `w`

    * hash the scalar proof components into the transcript to derive `c` in range proof

    ---------

    Co-authored-by: samkim-crypto <skim13@cs.stanford.edu>
    (cherry picked from commit 77516250030aff19abc81a1e74d848b0b6d57df7)

    Co-authored-by: Will Hickey <will.hickey@anza.xyz>

Files, additions and deletions, from the commit object:

    zk-sdk/src/range_proof/mod.rs                                  +13  -6
    zk-sdk/src/sigma_proofs/ciphertext_ciphertext_equality.rs       +4  -0
    zk-sdk/src/sigma_proofs/ciphertext_commitment_equality.rs       +4  -0
    zk-sdk/src/sigma_proofs/grouped_ciphertext_validity/handles_2.rs +3 -0
    zk-sdk/src/sigma_proofs/grouped_ciphertext_validity/handles_3.rs +3 -0
    zk-sdk/src/sigma_proofs/percentage_with_cap.rs                  +4  -0
    zk-sdk/src/sigma_proofs/zero_ciphertext.rs                      +2  -0

Thirty-three added lines, six deleted, seven files, one idea: before deriving a batching weight, absorb every
scalar the prover sent.

The hunks are in src.md §6. The one worth staring at is `percentage_with_cap.rs`: four appends —
`z_max`, `z_x`, `z_delta_real`, `z_claimed` — and not the fifth prover-sent scalar, `c_max_proof`. That omission
is episode 3.

================================================================================
§2  Why the ordering *is* the fix
================================================================================

A sigma protocol proves knowledge by having the prover commit (`Y`), receive a challenge (`c`), and answer (`z`).
Batch verification merges several such relations into one multiscalar multiplication with weights drawn from the
same transcript (`w`, `ww`, `www`). The claim "the combined check is equivalent to all the individual checks"
requires the weights to be sampled *after* the responses are fixed — exactly the way `c` must be sampled after the
commitments. If the prover can compute `w` first, it is not answering a challenge, it is solving a linear system:
one group equation, `n` free scalars, `n ≥ 1`.

The fix therefore does not touch the equation, the batching, the proof format, the group arithmetic, or the
serialization. It changes when a hash is taken. That is why it is 33 lines and why it was backported to two
release branches the same night — and also why it is easy to believe it is complete when it is not: there is no
line of logic to get wrong, only a list of fields to get right, and the list is not in the code. It is in the
proof struct.

The general rule, stated in the form I would put in a review checklist:

    For every field of a proof struct, ask: can the prover choose this value after seeing any challenge
    that the verifier's final equation depends on? If yes, the value must be absorbed into the transcript
    before that challenge is derived. There are no exceptions for "internal" values, "randomizers", or
    "challenges the prover computes itself" — a prover-chosen challenge is a prover message like any other.

`c_max_proof` is precisely a "challenge the prover computes itself" (the OR-proof simulator's half of `c`), which
is why it survived the April sweep.

================================================================================
§3  The compatibility price
================================================================================

Adding appends changes the transcript, and the transcript is shared: a verifier that absorbs `z` derives a
different `w` than a prover that did not. Old proofs become invalid — not "rejected as forgeries", just invalid,
for everyone. That makes this a flag-day change for the `solana-zk-sdk` crate and for every client that builds
confidential-transfer proofs (the CLI, the JS SDK, wallets), and it is the reason the response was a coordinated
validator/operator upgrade rather than a normal release note.

The patch itself carries the trace of that concern. In `range_proof/mod.rs` the old weight is still consumed:

    // this variable exists for backwards compatibility
    let _c = transcript.challenge_scalar(b"c");

`_c` is unused. It is there so the transcript's *sequence of squeezes* stays the same for everything that follows —
the IPP's `verification_scalars` depends on transcript state — and so the new challenge `d` lands where an
auditor of the diff can compare old and new side by side. It is a small, sensible piece of diff hygiene. It is
also a reminder that in Fiat–Shamir, the transcript is an API: the order of absorbs and squeezes is part of the
wire format, and changing it is a protocol change, not a refactor.

================================================================================
§4  Timeline and versions
================================================================================

    2025-04-16         report to the Anza GitHub security advisory by LonelySloth, with a PoC
    2025-04-17 ~18:00  Solana Foundation and Jito begin contacting validator operators directly with the patch
    2025-04-17 ~23:00  a second patch is judged necessary for "a similar issue in another area of the code base"
                       — the range proof's `a`,`b`/`d` change (src.md §5-§6) is a plausible candidate, but which
                       "other area" it was is not stated anywhere public, so this stays a guess and is labelled
                       one
    2025-04-18 ~20:00  more than a supermajority of stake has adopted the patch
    2025-04-18 21:01  public announcement in Discord
    2025-05-02         postmortem published (solana.com/news/post-mortem-may-2-2025)

Patched versions, verbatim from the postmortem:

    Agave:        >= v2.1.21, >= v2.2.11
    Jito-Solana:  >= v2.1.21-jito, >= v2.2.11-jito
    Firedancer:   >= v0.411.20121

Review: Asymmetric Research, Neodyme, OtterSec. Prior audit of the same SDK:
`anza-xyz/security-audits`, `spl/OtterSecZkTokenSdkAudit-2023-11-04.pdf`.

Token-2022 did **not** need a change — the postmortem says so explicitly: "Since the bug was confined to the ZK
ElGamal Proof program, no updates were required for the Token-2022 program." The proof program is part of the
validator; that is the whole reason a ZK bug became an infra incident.

================================================================================
§5  The regression test that was missing (ours)
================================================================================

Not in the patch, not in the postmortem, and it would have caught both April and June. The property is:

    Mutating any prover-chosen scalar in a valid proof must make verification fail.

If a field can be changed and the verifier still accepts, that field is not bound by the transcript, and the
proof is forgeable along that axis. Applied to `PercentageWithCapProof`:

    // pseudo-Rust: the accessors below do not exist, the loop is the point
    #[test]
    fn every_prover_scalar_is_bound() {
        let (proof, pct, delta, claimed, max_value) = valid_percentage_with_cap_proof();

        // sanity: the honest proof verifies
        assert!(verify(&proof, &pct, &delta, &claimed, max_value).is_ok());

        // each of these fields is sent by the prover; each must move the transcript
        for mutated in [
            proof.with_c_max_proof(proof.c_max_proof() + Scalar::ONE),
            proof.with_z_max(proof.z_max() + Scalar::ONE),
            proof.with_z_x(proof.z_x() + Scalar::ONE),
            proof.with_z_delta(proof.z_delta() + Scalar::ONE),
            proof.with_z_claimed(proof.z_claimed() + Scalar::ONE),
        ] {
            assert!(
                verify(&mutated, &pct, &delta, &claimed, max_value).is_err(),
                "a prover-chosen scalar is not absorbed into the transcript"
            );
        }
    }

On the June pre-fix tree the `c_max_proof` row fails — the forged proof in episode 3 is exactly a mutated
`c_max_proof`. On the April pre-fix tree every row fails. The same test written generically over the proof structs
(a loop over serialized scalar fields, mutate one, expect rejection) needs no knowledge of the algebra, which is
what makes it worth writing before you understand the protocol.

Two cheap static checks to run alongside it:

  - **grep for the ordering.** In every `verify`, the last `challenge_scalar(...)` used as a batching weight must
    appear after the last `append_scalar(...)`. A reviewer can eyeball seven functions in ten minutes; the fix
    itself is the evidence that eyeballing is what happened, and that it stopped at six.
  - **count the fields.** `struct PercentageWithCapProof { percentage_max_proof, percentage_equality_proof }` →
    `PercentageMaxProof { Y_max_proof, z_max_proof, c_max_proof }` + `PercentageEqualityProof { Y_delta,
    Y_claimed, z_x, z_delta, z_claimed }`: five scalars, five appends needed. April added four.

================================================================================
§6  Auditing the fix for completeness
================================================================================

I enumerated the scalar fields of every proof struct in the crate and compared them with the appends in the
patched verifiers. Result, at the April fix:

    proof struct                                  prover-sent scalars        appended in April fix
    ZeroCiphertextProof                           z                          z                        ✓
    CiphertextCommitmentEqualityProof             z_s, z_x, z_r              all three                ✓
    CiphertextCiphertextEqualityProof             z_s, z_x, z_r              all three                ✓
    GroupedCiphertext2HandlesValidityProof        z_r, z_x                   both                     ✓
    GroupedCiphertext3HandlesValidityProof        z_r, z_x                   both                     ✓
    PercentageWithCapProof                        z_max, z_x, z_delta,       four of five             ✗
                                                  z_claimed, c_max_proof
    RangeProof (IPP)                              a, b                       both, new weight `d`     ✓

Six complete, one short by a single scalar — and that one scalar is a *challenge*, not a response, which is why
it does not look like the others in a diff. This is the concrete, checkable lesson of the entry: a fix applied by
pattern is only as good as the enumeration behind the pattern, and the enumeration lives in the type definitions,
not in the functions you are editing.

Episode 3 is what that missing line cost: a second report, a second emergency, and this time the program itself
switched off at epoch 805.
