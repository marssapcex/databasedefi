Solana ZK ElGamal — the proofs hashed the commitments and forgot the answers, so the batch weights were predictable

name  : Solana `ZK ElGamal Proof` program and the `solana-zk-sdk` sigma proofs it verifies (Token-2022 confidential transfers)
date  : reported 2025-04-16 to Anza's GitHub security advisory by **LonelySloth**; first patch distributed to validator operators 2025-04-17 ~18:00 UTC, a second patch for "a similar issue in another area" ~23:00 UTC the same day; a supermajority of stake had adopted it by 2025-04-18 ~20:00 UTC; announced publicly 21:01 UTC that day; postmortem published 2025-05-02. Not a chain event: there is no transaction to trace, no attacker, no exploit
impact: **arbitrary proof forgery against every confidential-transfer instruction.** The postmortem's own words: the bug "allows an attacker to perform unauthorized actions such as minting unlimited tokens or withdrawing tokens from any account". Actual loss: **$0** — "There is no known exploit of the potential vulnerability"
type  : Fiat–Shamir transcript under-binding. Each proof's verifier batches several algebraic relations into one multiscalar multiplication with weights `w`, `ww`, `www` derived from the transcript — and those weights were derived **before** the prover's scalar responses (`z_s`, `z_x`, `z_r`, `z`, and the range proof's inner-product `a`,`b`) were absorbed. Knowing the weights in advance, a prover picks responses that satisfy the *combined* check while every individual relation is false. Seven files, one class
src   : `solana-zk-sdk` inside `anza-xyz/agave`, pre-fix at `51e2e037904784e9bc6e8fe639b326a0b5982fe1` (the parent of the fix): `zk-sdk/src/sigma_proofs/zero_ciphertext.rs`, `ciphertext_commitment_equality.rs`, `grouped_ciphertext_validity/handles_3.rs`, `percentage_with_cap.rs`, and `zk-sdk/src/range_proof/mod.rs` — src.md §1-§5, verbatim. The fix is `anza-xyz/agave@8a085eebcb901b6846d1f82f4636667742146545` ("v2.1: ZK Fix - hash the scalar proof components into the transcript (backport of #5883) (#5884)") and its master counterpart `77516250030aff19abc81a1e74d848b0b6d57df7` (#5883) — src.md §6, verbatim hunks
        fix: append the response scalars to the transcript *before* deriving `w`; in the range proof, append the inner-product `a`,`b` and derive a new weight `d` (the old `c` is still consumed as `_c` "for backwards compatibility"). Three years of public prior art in the same class — the 2022 SnarkJS / gnark / Dusk Fiat–Shamir failures — and one public OtterSec audit of this exact SDK (2023-11-04) that did not catch it
        PoC: **none published.** The report contained a proof of concept (postmortem: "The report contained a proof of concept for the vulnerability"), but it was never released. poc.md is therefore a labelled reconstruction of the forging equation from the verifier's own code, marked ours, not the finder's

## The program, and why a hash matters more than usual

A confidential transfer on Solana touches two programs. Token-2022 holds mints and accounts; the **ZK ElGamal Proof** program is a native program that verifies the zero-knowledge proofs Token-2022 asks for. Balances are ElGamal ciphertexts, amounts are Pedersen commitments, and every instruction that changes a balance carries a proof that the change is legal: the ciphertext encrypts what the commitment commits to, the new balance is old minus transfer, the fee is at most the configured rate of the amount, the remaining balance is not negative.

The proofs are sigma protocols, made non-interactive with Fiat–Shamir. The verifier reconstructs a transcript by absorbing every prover message into a hash, then derives the challenges from the hash instead of from an interactive verifier. The security argument is simple to state and easy to get wrong: **the transcript must contain everything the prover sends.** Leave a component out and the prover can choose it after learning the challenge — at which point the protocol is not a proof of anything.

There is a second layer in this SDK that makes the rule sharper. Sigma verification is expensive (a 10-generator multiscalar multiplication per proof), so each verifier checks several relations at once:

    check = RistrettoPoint::vartime_multiscalar_mul(coeffs, points)

with the relations mixed together using weights read off the transcript: `w`, `ww = w²`, `www = w³`. That is standard batch-verification practice and it is sound **only if the weights are unpredictable when the responses are chosen**. The weights are the verifier's own randomness substitute; if the prover knows them first, one combined equation with one unknown weight is not three equations, it is one equation with as many free variables as the prover has scalars.

Which is exactly what the pre-fix code handed over.

## The bug, in the pre-fix code

`ZeroCiphertextProof::verify` (src.md §1), verbatim:

    transcript.validate_and_append_point(b"Y_P", &self.Y_P)?;
    transcript.append_point(b"Y_D", &self.Y_D);

    let c = transcript.challenge_scalar(b"c");
    let w = transcript.challenge_scalar(b"w"); // w used for batch verification

    let w_negated = -&w;
    ...
    let check = RistrettoPoint::multiscalar_mul(
        vec![
            &self.z,            // z
            &(-&c),             // -c
            &(-&Scalar::ONE),   // -identity
            &(&w * &self.z),    // w * z
            &(&w_negated * &c), // -w * c
            &w_negated,         // -w
        ], ...);

`c` comes from the prover's two points. `w` comes from the transcript immediately after — nothing else was absorbed. Then the proof's only scalar response, `self.z`, is used **in the equation whose weights are now fixed**. The prover picks `Y_P`, `Y_D`, reads `c` and `w` from the transcript, and then chooses `z` (and, if it wants, it can iterate over `Y` choices) so that the combined check vanishes. The relation that `z` is supposed to witness — knowledge of the ElGamal plaintext being zero — is never verified as such.

The same shape repeats in the other six (src.md §1-§5, §6 for the patches):

    file                                   responses not absorbed before w
    sigma_proofs/zero_ciphertext.rs         z
    sigma_proofs/ciphertext_commitment_equality.rs   z_s, z_x, z_r
    sigma_proofs/ciphertext_ciphertext_equality.rs   z_s, z_x, z_r
    sigma_proofs/grouped_ciphertext_validity/handles_2.rs  z_r, z_x
    sigma_proofs/grouped_ciphertext_validity/handles_3.rs  z_r, z_x
    sigma_proofs/percentage_with_cap.rs     z_max, z_x, z_delta_real, z_claimed
    range_proof/mod.rs                      ipp_proof.a, ipp_proof.b  (weight `c` → `d`)

Seven files, 2 to 4 lines each, all the same omission. The range proof is the only one where the fix is structural rather than additive: the old batch weight `c` is still consumed for backwards compatibility but its value is discarded (`let _c = ...`), `a` and `b` are absorbed, and a **new** challenge `d` is derived and used as the batch weight in the final `mega_check`.

## What it buys an attacker, and what it does not

A forged `CiphertextCommitmentEqualityProof` says "this ciphertext encrypts the same value this Pedersen commitment commits to" without that being true. In the confidential-transfer flow that is the assertion that a balance is what you claim it is. A forged `ZeroCiphertextProof` says "this ciphertext is zero" about a ciphertext that is not zero. A forged `PercentageWithCapProof` says "the fee is within the cap" for any fee. The postmortem does not enumerate which instruction each forgery unlocks — it states the consequence at the level that matters: minting unlimited tokens, or withdrawing from any account.

Two honest limits on that sentence. First, the exploited surface is **only** Token-2022 mints that have confidential transfers enabled, and the effects are visible: amounts and fees are encrypted, but the accounts, the instructions and the ciphertext sizes are on-chain, and a balance that grows from nothing is a thing indexers can see. The postmortem's "no known exploit" is consistent with that — as is the quieter fact that confidential transfers were still, in April 2025, essentially a pilot feature. Second, none of this is a break of the cryptography. It is a break of the glue: the proofs are fine, the hash that was supposed to bind them together was not fed enough.

## The response, and what it says about response

The disclosure is the most interesting part for anyone who runs infrastructure. On 2025-04-17 the Foundation and Jito contacted validator operators **directly** and shipped a patch by hand; a second patch was needed the same night for "a similar issue in another area"; a supermajority adopted it within 30 hours; and the public announcement came only after the cluster was already patched — one Discord message, no CVE, no version numbers until the postmortem two weeks later. Agave `2.1.21` / `2.2.11`, Jito-Solana `2.1.21-jito` / `2.2.11-jito`, Firedancer `0.411.20121`.

That handling drew criticism — the argument being that a silent, coordinator-mediated patch is a trust assumption on the Foundation and on the three audit firms (Asymmetric Research, Neodyme, OtterSec) who reviewed it, and that nobody outside the room could tell whether their node was fixed. The counter-argument, from Anatoly Yakovenko and others, was that the alternative was telling the world where to point an exploit two days before it could be closed. Both are recorded in the press of early May 2025, and the vlog should put them side by side rather than pick.

The part that is not a matter of opinion: **the fix was incomplete in exactly one file.** `percentage_with_cap.rs` got four `append_scalar` lines in April and still did not absorb `c_max_proof`, the one prover-chosen scalar that was not a `z`. Ten weeks later, a second researcher (suneal_eth) reported that omission as its own vulnerability — episode 3 of this series — and this time the mitigation was to disable the ZK ElGamal program entirely at epoch 805. If you take one thing from this entry, take that: a fix applied by pattern across seven files fixed six of them, and the seventh was a live bug that had to be found separately.

## Honest assessment

There is no hack here, and the entry should not be told as one. No funds moved, no key was stolen, no transaction exists to replay. What exists is a two-day emergency patching operation by three organisations, a prior audit from 2023 that did not find the omission, and a fix that was correct in six files out of seven.

As a *class*, though, this is the highest-severity bug in the corpus that never produced a loss, because of what a proven forgery would have meant for Token-2022 confidential transfers as a product: not one mint drained, but the feature's entire premise. The program that verifies the proofs is native and non-upgradeable in the ordinary sense; fixing it required every validator in the cluster to upgrade. There is no admin key that could have paused it — and when the sequel in June did need a pause, the only tool available was to turn the whole program off.
