Solana ZK ElGamal — how to forge a proof in one division, and what is missing from the public record

**There is no published PoC.** The postmortem says the report "contained a proof of concept for the
vulnerability"; nothing from that report has been released, and no exploit transaction exists. Everything below
is therefore **reconstructed by us from the verifier's own code** — marked as ours, not presented as the
finder's, and not presented as run against a live cluster. The algebra is small enough to check by hand, and §1
does exactly that.

================================================================================
§1  The whole attack, worked on `ZeroCiphertextProof`
================================================================================

The pre-fix verifier (src.md §1) computes one group element and requires it to be the identity:

    check = z·P − c·H − Y_P + w·z·D − w·c·C − w·Y_D

where `P` is the ElGamal public key point, `C`/`D` the ciphertext's commitment and handle, `Y_P`/`Y_D` two points
the prover sends, `c` and `w` two scalars the verifier derives from the transcript, and `z` the single scalar
response. `H` is the Pedersen/ElGamal base.

The honest protocol intends: `z = c·y + y_randomizer`, and the equation holds *because* the prover knows the
discrete-log relation between the `Y`s and the ciphertext — i.e. because the plaintext is zero.

Nothing in the equation forces that. Set `check = O` and solve for `z`:

    z·P + w·z·D = c·H + Y_P + w·c·C + w·Y_D
    z·(P + w·D)  = c·H + Y_P + w·c·C + w·Y_D

    z = (c·H + Y_P + w·c·C + w·Y_D) · (P + w·D)⁻¹

`(P + w·D)` is a scalar multiple of a group element; inverting it is a field inversion, not a discrete log. So:

  1. pick any ciphertext `(C, D)` — a real one, encrypting a real non-zero amount, or one the attacker minted;
  2. pick `Y_P`, `Y_D` at random (they are unconstrained);
  3. build the transcript exactly as the verifier does, read `c` and `w` — **this is the step that only works
     because the transcript stopped before `z`**;
  4. compute `z` with the division above;
  5. send `{Y_P, Y_D, z}`.

The verifier's `check` is the identity. The relation "this ciphertext encrypts zero" is true of nothing.

Two details worth stating because they are where a reader gets stuck:

  - If `P + w·D` is the identity for the `w` you drew, the inversion fails; pick different `Y`s (which changes
    `w`) and retry. The probability is negligible for a random `w`, and the loop is free.
  - The transcript is deterministic from the proof bytes and the instruction inputs, so step 3 can be computed
    entirely offline. No interaction, no timing, no oracle.

================================================================================
§2  The same move on the three-response proofs
================================================================================

`CiphertextCommitmentEqualityProof` (src.md §2) verifies one combined equation in three unknowns `z_s`, `z_x`,
`z_r`:

    Σ = z_s·P − c·H − Y_0 + w·(z_x·G + z_s·D − c·C_ct − Y_1)
          + ww·(z_x·G + z_r·H − c·C_commit − Y_2)

One equation, three free scalars, weights known in advance. Fix `z_x` and `z_r` at random, then solve for `z_s`:

    z_s·(P + w·D) = c·H + Y_0 + Y_1 + w·c·C_ct − w·z_x·G + ... 

— the point is not the closed form, it is the count. The protocol wants three relations to hold; the verifier
checks their weighted sum; the prover has as many degrees of freedom as the weights it knows. Every proof in
the seven-file set has this shape, which is why the fix is mechanical and why it was applied by pattern.

================================================================================
§3  From a forged proof to money: what is claimed, what is verifiable
================================================================================

The postmortem's sentence is the authoritative claim about impact, and it is deliberately short:

    This vulnerability only affects Token-22 confidential tokens and allows an attacker to perform unauthorized
    actions such as minting unlimited tokens or withdrawing tokens from any account.

What can be *checked* from the outside:

  - The confidential-transfer instructions on Token-2022 require proofs from this program for exactly the
    assertions an attacker would want to make falsely: that a ciphertext and a commitment open to the same
    value, that a grouped ciphertext's handles agree across sender/receiver/auditor, that a balance is
    non-negative, that a fee is within the configured rate.
  - Those proofs are verified by a **native program** in the validator, not by an on-chain program with an
    admin key. A forged proof accepted by a validator is accepted by the cluster; there is no per-mint circuit
    breaker.
  - Confidential amounts are encrypted, so a forged state is not self-announcing — but account writes, ciphertext
    growth, instruction sequences and fee records are all public. An "unlimited mint" leaves a mint supply that
    can be decrypted by the mint's auditor key.

What cannot be checked from the outside, and is therefore not claimed here:

  - which specific instruction each forged proof would have unlocked in the Token-2022 version deployed in
    April 2025 — the postmortem does not enumerate it, the Token-2022 source is versioned independently, and
    guessing would be exactly the kind of invention this corpus avoids;
  - that any forgery was ever attempted. The postmortem says "no known exploit", and there is no on-chain
    artefact to look for beyond the accounts that would show it.

================================================================================
§4  What the finder's PoC probably looked like
================================================================================

Inferred from the fix's shape, and offered only as inference: a Rust test in `zk-sdk` that constructs a proof
struct by hand, mimics `verify`'s transcript to obtain `c` and `w`, solves for the response scalar(s), and
asserts `verify(...).unwrap()` for a statement that is false. The June bug's published PoC (episode 3) is exactly
that pattern — `zk-sdk/src/sigma_proofs/percentage_with_cap.rs::test::test_fake_proof`, run with
`cargo test --package solana-zk-sdk --lib -- sigma_proofs::percentage_with_cap::test::test_fake_proof --exact`
— which is strong evidence that the April report was written the same way: no validator, no cluster, a unit test
that makes a verifier accept a lie.

That is also why the April PoC has never surfaced in a usable form: it is a test in a crate, not an exploit
against a bank. The exploitability argument lives at the cluster level ("this program is native and runs
everywhere"), not in the code.

================================================================================
§5  What a defender could have detected
================================================================================

Not much, and that is the point of the entry. There is no anomalous calldata — a forged proof is well-formed
bytes of the right length that verify. There is no reentrancy pattern, no flash loan, no price manipulation.

The only observable would be the *consequence*: a confidential balance that grows without a matching transfer, or
a withdrawal from an account whose encrypted balance was never funded. Both require the auditor key to read, and
both require someone to be watching a feature that in April 2025 had no meaningful user base. The mitigation that
was actually used — patch every validator within 30 hours, tell nobody — was the only one available, because the
program has no pause and no upgrade authority in the usual sense.
