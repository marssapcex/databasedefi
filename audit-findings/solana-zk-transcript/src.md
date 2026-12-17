Solana ZK ElGamal — every verifier, pre-fix, and the seven hunks that put the answers back into the hash

Provenance. All pre-fix excerpts are verbatim from `anza-xyz/agave` at
`51e2e037904784e9bc6e8fe639b326a0b5982fe1`, the parent of the fix commit, fetched 2026-12-16 through
`api.github.com`:

    zk-sdk/src/sigma_proofs/zero_ciphertext.rs                        (310 lines)  §1
    zk-sdk/src/sigma_proofs/ciphertext_commitment_equality.rs         (462 lines)  §2
    zk-sdk/src/sigma_proofs/grouped_ciphertext_validity/handles_3.rs  (507 lines)  §3
    zk-sdk/src/sigma_proofs/percentage_with_cap.rs                    (749 lines)  §4
    zk-sdk/src/range_proof/mod.rs                                     (546 lines)  §5

The fix is `anza-xyz/agave@8a085eebcb901b6846d1f82f4636667742146545`, "v2.1: ZK Fix - hash the scalar proof
components into the transcript (backport of #5883) (#5884)", cherry-picked from
`77516250030aff19abc81a1e74d848b0b6d57df7` (#5883) — §6, the hunks verbatim.

Nothing below is reconstructed. The verifiers are quoted as they were, with the line numbers of the fetched
files, because the entire bug is visible in the ordering of six to ten lines.

================================================================================
§1  `zero_ciphertext.rs` — one response, one weight, in the wrong order
================================================================================

Verbatim, `ZeroCiphertextProof::verify`:

        pub fn verify(
            self,
            elgamal_pubkey: &ElGamalPubkey,
            ciphertext: &ElGamalCiphertext,
            transcript: &mut Transcript,
        ) -> Result<(), ZeroCiphertextProofVerificationError> {
            transcript.zero_ciphertext_proof_domain_separator();

            // extract the relevant scalar and Ristretto points from the input
            let P = elgamal_pubkey.get_point();
            let C = ciphertext.commitment.get_point();
            let D = ciphertext.handle.get_point();

            // record Y in transcript and receive challenge scalars
            transcript.validate_and_append_point(b"Y_P", &self.Y_P)?;
            transcript.append_point(b"Y_D", &self.Y_D);

            let c = transcript.challenge_scalar(b"c");
            let w = transcript.challenge_scalar(b"w"); // w used for batch verification

            let w_negated = -&w;

            // decompress Y or return verification error
            let Y_P = self
                .Y_P
                .decompress()
                .ok_or(SigmaProofVerificationError::Deserialization)?;
            let Y_D = self
                .Y_D
                .decompress()
                .ok_or(SigmaProofVerificationError::Deserialization)?;

            // check the required algebraic relation
            let check = RistrettoPoint::multiscalar_mul(
                vec![
                    &self.z,            // z
                    &(-&c),             // -c
                    &(-&Scalar::ONE),   // -identity
                    &(&w * &self.z),    // w * z
                    &(&w_negated * &c), // -w * c
                    &w_negated,         // -w
                ],
                vec![
                    P,     // P
                    &(*H), // H
                    &Y_P,  // Y_P
                    D,     // D
                    C,     // C
                    &Y_D,  // Y_D
                ],
            );

`c` is derived after two points — correct. `w` is derived immediately after `c`, from a transcript that contains
nothing but the domain separator and two points. `self.z` is the only prover scalar, it appears in the combined
sum with weight `w`, and at the moment `w` was fixed nothing about `z` was known to the verifier — or, which is
the same thing, `z` was free to be chosen after `w`.

The correct order, from the fix (§6): `c`, then `z`, then `w`.

================================================================================
§2  `ciphertext_commitment_equality.rs` — three responses
================================================================================

Verbatim, `CiphertextCommitmentEqualityProof::verify`, the same block:

            transcript.validate_and_append_point(b"Y_0", &self.Y_0)?;
            transcript.validate_and_append_point(b"Y_1", &self.Y_1)?;
            transcript.validate_and_append_point(b"Y_2", &self.Y_2)?;

            let c = transcript.challenge_scalar(b"c");
            let w = transcript.challenge_scalar(b"w"); // w used for batch verification
            let ww = &w * &w;

            let w_negated = -&w;
            let ww_negated = -&ww;

            // check that the required algebraic condition holds
            let Y_0 = self.Y_0.decompress().ok_or(...)?;
            let Y_1 = self.Y_1.decompress().ok_or(...)?;
            let Y_2 = self.Y_2.decompress().ok_or(...)?;

            let check = RistrettoPoint::vartime_multiscalar_mul(
                vec![
                    &self.z_s,           // z_s
                    &(-&c),              // -c
                    &(-&Scalar::ONE),    // -identity
                    &(&w * &self.z_x),   // w * z_x
                    &(&w * &self.z_s),   // w * z_s
                    &(&w_negated * &c),  // -w * c
                    &w_negated,          // -w
                    &(&ww * &self.z_x),  // ww * z_x
                    &(&ww * &self.z_r),  // ww * z_r
                    &(&ww_negated * &c), // -ww * c
                    &ww_negated,         // -ww
                ],
                vec![
                    P,            // P
                    &(*H),        // H
                    &Y_0,         // Y_0
                    &(*G),        // G
                    D,            // D
                    C_ciphertext, // C_ciphertext
                    &Y_1,         // Y_1
                    &(*G),        // G
                    &(*H),        // H
                    C_commitment, // C_commitment
                    &Y_2,         // Y_2
                ],
            );

Three relations, two weights (`w`, `ww`), three free responses (`z_s`, `z_x`, `z_r`). Under-binding `w` gives
the prover one equation in three unknowns; the honest protocol intends three equations.

================================================================================
§3  `handles_3.rs` — the shape the write-up of the fix would have caught by eye
================================================================================

Verbatim, `GroupedCiphertext3HandlesValidityProof::verify`:

            transcript.validate_and_append_point(b"Y_0", &self.Y_0)?;
            transcript.validate_and_append_point(b"Y_1", &self.Y_1)?;
            transcript.validate_and_append_point(b"Y_2", &self.Y_2)?;
            // the point `Y_3` is defined with respect to the third public key and can be zero if the
            // third public key is zero
            transcript.append_point(b"Y_3", &self.Y_3);

            let c = transcript.challenge_scalar(b"c");
            let w = transcript.challenge_scalar(b"w");
            let ww = &w * &w;
            let www = &w * &ww;

`www = w · w²` — three weights, and (after the fix) two responses `z_r`, `z_x`. The `handles_2` sibling is
identical with one weight less. Both are used by `Transfer` to prove that the three ciphertext handles are
consistent with one commitment, i.e. that sender, receiver and auditor all see the same encrypted amount.

================================================================================
§4  `percentage_with_cap.rs` — four responses, and the scalar that is not a `z`
================================================================================

Verbatim, `PercentageWithCapProof::verify`, April pre-fix:

            let z_x = self.percentage_equality_proof.z_x;
            let z_delta_real = self.percentage_equality_proof.z_delta;
            let z_claimed = self.percentage_equality_proof.z_claimed;

            let c = transcript.challenge_scalar(b"c");
            let c_max_proof = self.percentage_max_proof.c_max_proof;
            let c_equality = c - c_max_proof;

            let w = transcript.challenge_scalar(b"w");
            let ww = w * w;

            let check = RistrettoPoint::vartime_multiscalar_mul(
                vec![
                    c_max_proof,
                    -c_max_proof * m,
                    -z_max,
                    Scalar::ONE,
                    w * z_x,
                    w * z_delta_real,
                    -w * c_equality,
                    -w,
                    ww * z_x,
                    ww * z_claimed,
                    -ww * c_equality,
                    -ww,
                ], ...);

This is the fee proof: it is satisfied when either the fee equals `rate × amount` or the fee equals the cap. The
OR is flattened by a prover-chosen challenge split, `c = c_max_proof + c_equality`, and **`c_max_proof` is a
value the prover sends**, not a value the verifier derives. In April the verifier looked at neither the four
`z` values nor `c_max_proof` before deriving `w`. In June (episode 3) it looked at the four `z` values and still
not at `c_max_proof`.

================================================================================
§5  `range_proof/mod.rs` — the inner-product responses
================================================================================

Verbatim, `RangeProof::verify`, April pre-fix (the relevant span):

            transcript.append_scalar(b"e_blinding", &self.e_blinding);

            let w = transcript.challenge_scalar(b"w");
            let c = transcript.challenge_scalar(b"c"); // challenge value for batching multiscalar mul

            // verify inner product proof
            let (x_sq, x_inv_sq, s) = self.ipp_proof.verification_scalars(nm, transcript)?;
            let s_inv = s.iter().rev();

            let a = self.ipp_proof.a;
            let b = self.ipp_proof.b;

            ...
            let basepoint_scalar =
                w * (self.t_x - a * b) + c * (delta(&bit_lengths, &y, &z) - self.t_x);
            let value_commitment_scalars = util::exp_iter(z).take(m).map(|z_exp| c * zz * z_exp);

`a` and `b` are the inner-product proof's final responses, and `a * b` appears in the batched basepoint scalar
while `b` also appears in the `g`-vectors. Both challenges — `w`, which weights the blinding check, and `c`,
which weights the commitment/bit checks — are derived *before* `verification_scalars` walks the IPP and before
`a`,`b` exist in the transcript. Same omission, one level down: the bulletproof's own batching weights.

The fix does not just add two appends; it introduces a third challenge (`d`) and keeps `c` alive only to preserve
the transcript's byte sequence (§6).

================================================================================
§6  The patch, verbatim hunks
================================================================================

`anza-xyz/agave@8a085eeb`, files and hunks (a `+` line is added by the fix):

`zk-sdk/src/range_proof/mod.rs`:

            let w = transcript.challenge_scalar(b"w");
    -       let c = transcript.challenge_scalar(b"c"); // challenge value for batching multiscalar mul
    +
    +       // this variable exists for backwards compatibility
    +       let _c = transcript.challenge_scalar(b"c");

            let (x_sq, x_inv_sq, s) = self.ipp_proof.verification_scalars(nm, transcript)?;
            let a = self.ipp_proof.a;
            let b = self.ipp_proof.b;
    +
    +       transcript.append_scalar(b"ipp_a", &a);
    +       transcript.append_scalar(b"ipp_b", &b);
    +
    +       let d = transcript.challenge_scalar(b"d"); // challenge value for batching multiscalar mul
    ...
            let basepoint_scalar =
    -           w * (self.t_x - a * b) + c * (delta(&bit_lengths, &y, &z) - self.t_x);
    -       let value_commitment_scalars = util::exp_iter(z).take(m).map(|z_exp| c * zz * z_exp);
    +           w * (self.t_x - a * b) + d * (delta(&bit_lengths, &y, &z) - self.t_x);
    +       let value_commitment_scalars = util::exp_iter(z).take(m).map(|z_exp| d * zz * z_exp);

    -               .chain(iter::once(c * x))
    -               .chain(iter::once(c * x * x))
    -               .chain(iter::once(-self.e_blinding - c * self.t_x_blinding))
    +               .chain(iter::once(d * x))
    +               .chain(iter::once(d * x * x))
    +               .chain(iter::once(-self.e_blinding - d * self.t_x_blinding))

`zk-sdk/src/sigma_proofs/ciphertext_ciphertext_equality.rs` (and identically
`ciphertext_commitment_equality.rs`):

            let c = transcript.challenge_scalar(b"c");
    +
    +       transcript.append_scalar(b"z_s", &self.z_s);
    +       transcript.append_scalar(b"z_x", &self.z_x);
    +       transcript.append_scalar(b"z_r", &self.z_r);
            let w = transcript.challenge_scalar(b"w"); // w used for batch verification
            let ww = &w * &w;
            let www = &w * &ww;

`zk-sdk/src/sigma_proofs/grouped_ciphertext_validity/handles_2.rs` and `handles_3.rs`:

            let c = transcript.challenge_scalar(b"c");
    +
    +       transcript.append_scalar(b"z_r", &self.z_r);
    +       transcript.append_scalar(b"z_x", &self.z_x);
            let w = transcript.challenge_scalar(b"w");

`zk-sdk/src/sigma_proofs/zero_ciphertext.rs`:

            let c = transcript.challenge_scalar(b"c");
    +
    +       transcript.append_scalar(b"z", &self.z);
            let w = transcript.challenge_scalar(b"w"); // w used for batch verification

`zk-sdk/src/sigma_proofs/percentage_with_cap.rs` (April version):

            let c_max_proof = self.percentage_max_proof.c_max_proof;
            let c_equality = c - c_max_proof;
    +
    +       transcript.append_scalar(b"z_max", &z_max);
    +       transcript.append_scalar(b"z_x", &z_x);
    +       transcript.append_scalar(b"z_delta_real", &z_delta_real);
    +       transcript.append_scalar(b"z_claimed", &z_claimed);
            let w = transcript.challenge_scalar(b"w");

Read the last hunk carefully. Four lines, and none of them is `c_max_proof` — which is why episode 3 exists.

================================================================================
§7  The same file, three states
================================================================================

    state                                             transcript before `w`                 verdict
    April pre-fix (`51e2e037`)                        domain, Y's                            forgeable (§4)
    April fix (`8a085eeb`)                            domain, Y's, z_max, z_x, z_delta,      still forgeable
                                                      z_claimed                              through c_max_proof
    June pre-fix (`c3509de5`)                         same as above                          the six-week-old
                                                                                            bug episode 3 reports
    June fix                                          + c_max_proof                          the one-line close

The June patch adds exactly one line to §4's function:

            transcript.append_scalar(b"c_max_proof", &c_max_proof);

between `z_x` and `z_delta_real`. It is the last prover-chosen input in the proof, and the last one to be hashed.
