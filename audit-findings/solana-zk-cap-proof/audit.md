Solana ZK ElGamal, part two — the OR-proof's own challenge was the one scalar nobody hashed

name  : Solana `ZK ElGamal Proof` program — `PercentageWithCapProof` in `solana-zk-sdk`, the fee proof of Token-2022 confidential transfers
date  : reported 2025-06-10 by **suneal_eth** (ZK Security). Confidential transfers disabled on Token-2022 by multisig upgrade on 2025-06-11; the ZK ElGamal Proof program itself switched off at **epoch 805, 2025-06-19 06:00 UTC**; postmortem 2025-06-25; technical write-up 2025-06-26
impact: **the transfer fee becomes whatever the attacker says it is.** A forged `PercentageWithCapProof` removes the only check that ties a confidential transfer's fee to the configured rate — so a transfer can pay 0, or pay an arbitrary amount that is burned from the receiver's balance or minted to the fee authority. Actual loss: **$0**; the program was switched off before any exploit is known
type  : Fiat–Shamir transcript under-binding, again, in the same file the April patch had already touched. `PercentageWithCapProof` compiles "fee is exactly rate × amount" OR "fee is the cap" into one sigma proof by splitting the challenge: the prover sends `c_max_proof`, the verifier computes `c_equality = c − c_max_proof` and checks the weighted sum with `w`, `ww`. The verifier absorbed the four `z` responses into the transcript before deriving `w` — and did **not** absorb `c_max_proof`. The prover therefore chooses `c_max_proof` after learning `w`, and a value that satisfies the final equation always exists, in closed form
src   : `anza-xyz/agave`, `zk-sdk/src/sigma_proofs/percentage_with_cap.rs` — **pre-fix** at `c3509de5be7c6697e7fb5b5c3ccc71b88473abab` (the commit the ZK Security write-up cites), verbatim in src.md §1-§3; the one-line fix in src.md §4
        fix: `transcript.append_scalar(b"c_max_proof", &c_max_proof);` between `z_x` and `z_delta_real`, before `w` is derived. In production, however, the fix that shipped was not this line: the program was disabled at epoch 805. I checked `agave v2.2.16` and `v2.3.7` — the append is **not** in either (0 occurrences), which means the 2.x line never carried the code fix, and the mitigation was the switch. fix.md §1-§3
        PoC: **public**, unlike episode 2 — `github.com/randomsleep/agave@04a9559880b216311067833b45ed3d8bdc132ae5`, commit message "add poc", which turns `Pedersen::new`'s opening into a known zero and adds `sigma_proofs::percentage_with_cap::test::test_fake_proof`. Reproduced verbatim in poc.md §2, with the closed-form derivation in §3

## The proof that was supposed to bound the fee

A confidential transfer moves an encrypted amount and charges a transparent fee, expressed in basis points of the amount. Token-2022 will not accept the transfer unless a proof certifies that the fee is at most the configured percentage of the amount. The proof is `PercentageWithCapProof`, and its statement is a disjunction:

    fee = rate × amount        (the ordinary case)
    OR
    fee = max_fee              (the fee hit the absolute cap)

Sigma protocols prove *linear* relations natively, so an OR needs the Fiat–Shamir trick: run two proofs, give the honest branch a real challenge and the simulated branch a made-up one, and force the two challenges to sum to the verifier's challenge. In this implementation the prover sends `c_max_proof`, the verifier derives `c` from the transcript and sets

    c_equality = c − c_max_proof

so that `c_max_proof + c_equality = c` holds by construction. `c_max_proof` is thus a scalar the **prover** chooses — the simulator's half of the split — and it appears directly in the final multiscalar equation with coefficients `c_max_proof`, `−c_max_proof·m` (src.md §1).

That is legitimate, and it is exactly the kind of value the Fiat–Shamir rule is about. The verifier's equation depends on `c_max_proof`; therefore `c_max_proof` must be in the hash before any challenge that equation depends on. It was not.

## The missing line, and why it is the whole bug

Pre-fix verifier (src.md §1), verbatim:

    let c = transcript.challenge_scalar(b"c");
    let c_max_proof = self.percentage_max_proof.c_max_proof;
    let c_equality = c - c_max_proof;

    transcript.append_scalar(b"z_max", &z_max);
    transcript.append_scalar(b"z_x", &z_x);
    transcript.append_scalar(b"z_delta_real", &z_delta_real);
    transcript.append_scalar(b"z_claimed", &z_claimed);
    let w = transcript.challenge_scalar(b"w");
    let ww = w * w;

Four appends — the four `z` values, exactly the ones the April patch added (episode 2, src.md §6 of that folder). `c_max_proof` is read into a local variable two lines above them and used in the equation below, and never enters the transcript.

So the prover's freedom is: choose everything except `c_max_proof`, read `c`, `w`, `ww` off the transcript, then solve for `c_max_proof`. The verifier's check is one group equation, linear in `c_max_proof`:

    check(c_max_proof) = c_max_proof·C_max − c_max_proof·m·G + (terms independent of c_max_proof)

Setting `check = O` gives a single scalar equation, and the coefficient of `c_max_proof` in it is invertible except with negligible probability. The published PoC does exactly that, in one line of Rust (poc.md §2):

    let c_max_proof = - (w * (z_x - c * Scalar::from(delta_amount)) + ww * (z_x - c * Scalar::from(claimed_amount)))
        * (Scalar::from(percentage_amount) - m + w * Scalar::from(delta_amount) + ww * Scalar::from(claimed_amount)).invert();

with the author's own comment: "Forge the proof by choosing a value for `c_max_proof` to satisfy the verification equation. This is dobale because changing `c_max_proof` does not change the `w` value. (i.e., `c_max_proof` is not absorbed into the transcript)". That sentence is the vulnerability report condensed to two lines.

## What a forged fee does

The fee proof is not a proof about the attacker's own balance; it is the constraint that stands between a transfer and its fee. Break it and the fee becomes an input the attacker sets:

  - **fee = 0** — every confidential transfer is free, and the fee authority collects nothing. The mint's configured rate stops being enforced for anyone who cares to forge.
  - **fee = anything else** — the fee is debited from the receiver's incoming amount or credited to the fee authority, depending on how the transfer instruction is parameterised. A fee larger than the amount is supposed to be impossible; with an unbound `c_max_proof`, the only things stopping it are the range proofs on the resulting ciphertext (which are separate and, after the April patch, sound) and the arithmetic of the balance update.

What the write-up demonstrates is the *first* half — a proof that verifies while the claimed commitment opens to `delta − 10` instead of `delta` (poc.md §2: `let claimed_amount = delta_amount - 10;` and the assert on the equality is commented out). That is a fee that does not match the amount by ten units, accepted by the verifier. The economic value of that depends on the mint's rate and the amounts moved; the structural value is that the only check on the fee is gone.

The honest bound on impact: this needs a confidential-transfer mint with a fee configured, a client capable of constructing the forged proof, and a transfer to submit it with. It does not mint from nothing by itself. The postmortem's own scoping is that confidential transfers were not yet enabled for end users on the mints that had initialised them (PYUSD, AUSD, USDG).

## The response: flip the switch

This is the part that makes the episode different from episode 2. In April the cluster patched the verifier. In June the mitigation was to remove the feature:

    2025-06-10  report by suneal_eth (ZK Security)
    2025-06-11  Token-2022 confidential transfers disabled by a multisig upgrade of the Token-2022 program
    2025-06-19  ZK ElGamal Proof program disabled at epoch 805, 06:00 UTC
                (Agave/Jito v2.2.16, Firedancer v0.505.20216)
    2025-06-25  postmortem published
    2025-06-26  technical write-up and public PoC

And the code fix — one line — did **not** go into the 2.x line. I grepped `zk-sdk/src/sigma_proofs/percentage_with_cap.rs` at `agave v2.2.16` and at `v2.3.7`: zero occurrences of `append_scalar(b"c_max_proof"`. Both trees still have the vulnerable ordering. By 3.0 the crate had been moved out of the agave repository entirely (`zk-sdk/README.md` at `agave@v3.0.0`, verbatim: "This repo no longer contains the Solana ZK-SDK — The solana-zk-sdk is currently developed at https://github.com/solana-program/zk-elgamal-proof"), and that repository's history was not reachable from here.

So the accurate statement about the fix is: **the program was switched off, and the vulnerable code was left in the released 2.x tree.** That is defensible as an emergency measure — a disabled native program cannot be reached — but it means anyone who later re-enables the ZK ElGamal program on a 2.x-derived validator, or who builds a client from `solana-zk-sdk 2.x`, is running the vulnerable ordering. Turning something off is not the same as fixing it, and the difference is exactly the kind of thing an entry like this should record.

## Honest assessment

No exploit, no loss, and a bug that a careful reader of the April patch should have caught: the April fix enumerated four `z` values in this very file and added appends for all four. The fifth prover-chosen scalar sits in a sibling struct (`PercentageMaxProof::c_max_proof`), is not named `z`, and is a challenge rather than a response, so a pattern-based sweep passed over it. Ten weeks later it was a second emergency in the same file.

Three things make this the best episode of the three for teaching. First, the bug is *one missing argument to a hash*, and the fix is one line — no crypto background needed to see the shape, only the rule. Second, the PoC is public and runnable as a unit test, so the claim "this forges a proof" is not a story: `cargo test ... test_fake_proof` either passes or it does not. And third, the response is the honest picture of a native-program bug in a decentralised system: when the verifier lives inside the validator, the only kill switch is the cluster, and the only fast kill switch is the feature.
