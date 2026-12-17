Solana ZK ElGamal, part two — `PercentageWithCapProof` pre-fix, the prover's own challenge, and the one-line close

Provenance. Pre-fix excerpts are verbatim from `anza-xyz/agave`,
`zk-sdk/src/sigma_proofs/percentage_with_cap.rs` at
`c3509de5be7c6697e7fb5b5c3ccc71b88473abab` — the commit the ZK Security write-up links to for line 59 — fetched
2026-12-16 via `api.github.com`: 756 lines. §1 is `verify`, §2 the honest prover, §3 serialization, §5 the
comparison with the April state, §6 where the crate went.

The fix (§4) is quoted from the public write-up and marked as such, because I could not obtain a commit for it:
`agave v2.2.16` and `v2.3.7` do **not** contain it (0 matches for `append_scalar(b"c_max_proof"`), and by
`v3.0.0` the crate is no longer in the repository (§6). This is stated plainly rather than papered over — the
deployed mitigation was the program disablement, not this line.

================================================================================
§1  `verify` — pre-fix, verbatim
================================================================================

        pub fn verify(
            self,
            percentage_commitment: &PedersenCommitment,
            delta_commitment: &PedersenCommitment,
            claimed_commitment: &PedersenCommitment,
            max_value: u64,
            transcript: &mut Transcript,
        ) -> Result<(), PercentageWithCapProofVerificationError> {
            transcript.percentage_with_cap_proof_domain_separator();

            // extract the relevant scalar and Ristretto points from the input
            let m = Scalar::from(max_value);

            let C_max = percentage_commitment.get_point();
            let C_delta = delta_commitment.get_point();
            let C_claimed = claimed_commitment.get_point();

            transcript
                .validate_and_append_point(b"Y_max_proof", &self.percentage_max_proof.Y_max_proof)?;
            transcript
                .validate_and_append_point(b"Y_delta", &self.percentage_equality_proof.Y_delta)?;
            transcript
                .validate_and_append_point(b"Y_claimed", &self.percentage_equality_proof.Y_claimed)?;

            let Y_max = self.percentage_max_proof.Y_max_proof.decompress()...;
            let z_max = self.percentage_max_proof.z_max_proof;

            let Y_delta_real = self.percentage_equality_proof.Y_delta.decompress()...;
            let Y_claimed = self.percentage_equality_proof.Y_claimed.decompress()...;
            let z_x = self.percentage_equality_proof.z_x;
            let z_delta_real = self.percentage_equality_proof.z_delta;
            let z_claimed = self.percentage_equality_proof.z_claimed;

            let c = transcript.challenge_scalar(b"c");
            let c_max_proof = self.percentage_max_proof.c_max_proof;
            let c_equality = c - c_max_proof;

            transcript.append_scalar(b"z_max", &z_max);
            transcript.append_scalar(b"z_x", &z_x);
            transcript.append_scalar(b"z_delta_real", &z_delta_real);
            transcript.append_scalar(b"z_claimed", &z_claimed);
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
                ],
                vec![
                    C_max,
                    &G,
                    &(*H),
                    &Y_max,
                    &G,
                    &(*H),
                    C_delta,
                    &Y_delta_real,
                    &G,
                    &(*H),
                    C_claimed,
                    &Y_claimed,
                ],
            );

            if check.is_identity() {
                Ok(())
            } else {
                Err(SigmaProofVerificationError::AlgebraicRelation.into())
            }
        }

The whole bug is visible in seven consecutive lines:

    let c = transcript.challenge_scalar(b"c");
    let c_max_proof = self.percentage_max_proof.c_max_proof;      <- read here
    let c_equality = c - c_max_proof;

    transcript.append_scalar(b"z_max", &z_max);                    <- four appends
    transcript.append_scalar(b"z_x", &z_x);
    transcript.append_scalar(b"z_delta_real", &z_delta_real);
    transcript.append_scalar(b"z_claimed", &z_claimed);
    let w = transcript.challenge_scalar(b"w");                     <- challenge derived

`c_max_proof` is used at the top of the coefficient list with two coefficients of its own — and it is not among
the four things appended. Everything the prover sends *after* `c` is hashed except the one value the prover
actually wants to choose.

================================================================================
§2  Where `c_max_proof` comes from — the honest prover, verbatim
================================================================================

`create_proof_percentage_below_max` is the branch a normal client takes when the fee is below the cap. It
simulates the *other* branch, which is what an OR proof requires:

        // simulate max proof
        let m = Scalar::from(max_value);
        let C_percentage = percentage_commitment.get_point();

        let z_max_proof = Scalar::random(&mut OsRng);
        let c_max_proof = Scalar::random(&mut OsRng); // random challenge

        // solve for Y_max in the verification algebraic relation
        let Y_max_proof = RistrettoPoint::multiscalar_mul(
            vec![z_max_proof, -c_max_proof, c_max_proof * m],
            vec![&(*H), C_percentage, &G],
        )
        .compress();

        let percentage_max_proof = PercentageMaxProof {
            Y_max_proof,
            z_max_proof,
            c_max_proof,
        };

The honest prover picks `c_max_proof` uniformly at random and then **solves for `Y_max_proof`** so that the
max-branch relation holds. That is textbook: the simulated branch's commitment is computed backwards from a
random challenge, exactly as a simulator would. The verifier cannot tell a simulated branch from a real one —
which is the point — and therefore must not be able to *predict* the simulated challenge. It can, because
`c_max_proof` was never hashed: any `Y_max_proof` (including `H`, as the published PoC uses) is acceptable, and
`c_max_proof` is then free.

Note the asymmetry that makes this a one-variable problem for the attacker: the honest prover needs to solve for
a **point** (`Y_max_proof`) given a random scalar; the attacker, with `w` known in advance, solves for a
**scalar** (`c_max_proof`) given any points. A scalar equation with one unknown is cheaper than a discrete log.

================================================================================
§3  `c_max_proof` is on the wire, in a fixed slot
================================================================================

Verbatim, `to_bytes`:

        pub fn to_bytes(&self) -> [u8; PERCENTAGE_WITH_CAP_PROOF_LEN] {
            let mut buf = [0_u8; PERCENTAGE_WITH_CAP_PROOF_LEN];
            let mut chunks = buf.chunks_mut(UNIT_LEN);
            chunks
                .next()
                .unwrap()
                .copy_from_slice(self.percentage_max_proof.Y_max_proof.as_bytes());
            chunks
                .next()
                .unwrap()
                .copy_from_slice(self.percentage_max_proof.z_max_proof.as_bytes());
            chunks
                .next()
                .unwrap()
                .copy_from_slice(self.percentage_max_proof.c_max_proof.as_bytes());

and the matching `from_bytes` side reads it back with `canonical_scalar_from_optional_slice`, then builds
`PercentageMaxProof { Y_max_proof, z_max_proof, c_max_proof }`.

This matters for two reasons. First, the attacker does not need to compromise anything to set `c_max_proof`: it
is a 32-byte field in the proof blob passed to the program, and the PoC computes it and writes it there. Second,
it is *canonical*: the deserializer rejects non-canonical scalars, so the attacker cannot smuggle in a
representation trick — the freedom is purely the value, which is exactly what the missing hash leaves open.

================================================================================
§4  The fix — one line
================================================================================

As reported in ZK Security's write-up (quoted, not independently committed by me — see the provenance note at the
top), the fix inserts a single append before `w` is derived:

            transcript.append_scalar(b"z_max", &z_max);
            transcript.append_scalar(b"z_x", &z_x);
    +       transcript.append_scalar(b"c_max_proof", &c_max_proof);
            transcript.append_scalar(b"z_delta_real", &z_delta_real);
            transcript.append_scalar(b"z_claimed", &z_claimed);
            let w = transcript.challenge_scalar(b"w");

After that, `w` depends on `c_max_proof`, so the closed-form solve of poc.md §3 no longer has a fixed target: the
equation that determines `c_max_proof` contains `w(c_max_proof)`, which is a hash. The attacker would have to find
a fixed point of a cryptographic hash — the same standard reduction as any Fiat–Shamir argument.

Five scalars prover-sent after `c`; five appends. That is the entire correction, and it is the exact analogue of
the six hunks in episode 2 — the difference being that this scalar is not named `z` and lives in a sibling
struct.

================================================================================
§5  Three states of the same function
================================================================================

    commit / state                       appends before `w`                            forgeable via
    `51e2e037` (April pre-fix)           none                                           z's and c_max_proof
    `8a085eeb` (April fix)               z_max, z_x, z_delta_real, z_claimed            c_max_proof only
    `c3509de5` (June pre-fix)            same four                                      c_max_proof only
    fix (write-up, §4)                   + c_max_proof                                  nothing left

The April fix moved this function from "everything is free" to "one thing is free". The June report is the second
half of the same sentence, ten weeks later, in the same twenty lines.

================================================================================
§6  Where the code went, and what that means for "patched"
================================================================================

`anza-xyz/agave@v3.0.0`, `zk-sdk/README.md`, verbatim and complete:

    # PLEASE READ: This repo no longer contains the Solana ZK-SDK

    The solana-zk-sdk is currently developed at https://github.com/solana-program/zk-elgamal-proof.

So the crate that produces and verifies these proofs was extracted into its own repository during the 3.0 cycle.
The consequences for this entry:

  - `agave v2.2.16` and `v2.3.7` — the releases operators were told to run in June 2025 — still contain §1's
    ordering. The grep returns 0 for `append_scalar(b"c_max_proof"`. The code was never patched there.
  - The deployed mitigation was environmental: confidential transfers off on 2025-06-11, the ZK ElGamal Proof
    program off at epoch 805 on 2025-06-19.
  - A client built from `solana-zk-sdk 2.x` today produces proofs with the old transcript, and a validator
    running a 2.x binary verifies with the old transcript. Nothing in the 2.x line refuses the forged proof; only
    the absence of the program does.

Whether the one-line fix is present in the extracted repository at the commit that corresponds to a 2.x release is
a question I could not answer here — the repository was not reachable from this environment. This is recorded as
an open verification item, not as a claim.
