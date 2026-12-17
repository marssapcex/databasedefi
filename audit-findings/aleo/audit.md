Aleo / snarkVM — arbitrary proof forgery: the batch verifier squeezes randomness without absorbing the witness

name  : Aleo (snarkVM, Varuna + SonicKZG10) — folder aleo
date  : found 2026-04-29 · PoC + report 2026-04-30 · verified + patched 2026-05-01 · rolled out 2026-05-03 · bounty 2026-05-05 ($65,000, maximum)
impact: anyone can send any transaction from any known wallet address — drain every wallet holding any token; no exploitation found on mainnet/testnet
type  : weak Fiat-Shamir transcript (missing absorb) in the batched polynomial-commitment check
src   : https://github.com/ProvableHQ/snarkVM
        vulnerable commit : 51dca64857c08d33489b3255e3c908cde82651a6
        vulnerable files  : algorithms/src/polycommit/sonic_pc/mod.rs (batch_open, batch_check, accumulate_elems) · algorithms/src/snark/varuna/varuna.rs (verify_batch caller)
        full source: src.md
        fix       : commit d8cd2684a5ce9bdcdb40be6cc05e004cbf0cbc1a "Update sponge usage" (2026-05-01) — fix.md
        PoC       : poc.md (Rust test, transcribed verbatim from the write-up)
        write-up  : https://verialabs.com/blog/forging-transactions-on-aleo/


How Veria AI Found an Arbitrary Proof Forgery in Aleo

How a weak Fiat-Shamir transcript allowed arbitrary transaction forgery on Aleo, and earned us a $65,000 bounty.

In blockchain, a single vulnerability can drain funds in seconds with no way to recover them. That sets the security bar extremely high, and regular pentests and audits are mandatory.

This blog covers how our AI agent found a critical vulnerability in Aleo’s snarkVM that put the entire value of the chain at risk, and a full technical breakdown of how the forgery actually works. It is one of two vulnerabilities we responsibly disclosed; a separate writeup covers the second (an infinite mint).

This disclosure awarded us the maximum possible bug bounty of $65,000 for the responsible disclosure of this critical vulnerability.

TL;DR

- We pointed Veria AI at Aleo’s snarkVM and it autonomously found a way to siphon every token held on the chain.
- The root cause: a missing Fiat-Shamir absorb caused arbitrary proof forgery.
- The issue: anyone could send any transaction from any known wallet address.
- The result: Veria alerted core developers who immediately rolled out a fix to validators.
- The Aleo team was able to scan all mainnet and testnet transactions and conclude that the vulnerability had not been exploited.

The Veria Labs AI Agent

From the beginning of the company, our mission has focused on building an AI agent that can find vulnerabilities no human security engineer has found before, inside extremely dense and large codebases. What better proving ground than a zkVM?

zkVMs are among the hardest codebases to audit in all of security, for three main reasons:

1. **Abstract algebra & pairings:** The core of a zkVM is built on polynomials, commitment schemes, and bilinear pairings. This math demands heavy specialization to audit correctly.
2. **The SNARK protocol:** Above all the classical cryptography sits the SNARK itself. It contains multiple rounds of polynomial commitments, stitched together by a Fiat-Shamir transform to make it non-interactive.
3. **The VM:** The virtual machine itself is another vector, responsible for generating proofs and verifying state changes.

An agent capable of finding vulnerabilities in a zkVM must handle all three factors simultaneously and reason precisely about where a vulnerability does (and does not) exist.

What is Aleo?

Aleo is a privacy-preserving Layer 1 blockchain with a native token (ALEO). By using zero-knowledge proofs, it lets transaction data stay completely private while remaining verifiable on chain.

Every transaction on Aleo is a zk proof. Whether it’s an interaction with a smart contract or a normal transfer, the user proves authorization of the transfer, the total amount of tokens, and that no new money was created, all without revealing who sent what to whom. To make this work, Aleo built their own zkVM (snarkVM) as a general library for arbitrary zk proof generation and verification. snarkVM is then wired into the consensus layer (snarkOS) so every validator on the network runs the same verification logic for every transaction.

Aleo’s snarkVM has gone through multiple rounds of audits from top-tier auditing and pentesting firms, plus continuous internal security review, tooling, and a live bug bounty. That made it the perfect place to stress-test our agent. If you can forge one of these proofs, you don’t just break the zkVM, you break the entire chain.

How Our AI Found It

We left our agent to look through the codebase and ping us whenever it found a bug.

After four hours, it came back with a vulnerability in the polynomial commitment scheme implementation inside snarkVM. Coming from a deep cryptography background, I of course hopped on it immediately to fully confirm and validate the bug. After skimming through snarkVM and cross-referencing how it was used in snarkOS, it was clear the agent had found a critical vulnerability affecting the entire value of the chain.

In short, here’s how it got there:

The agent first spread throughout the codebase, mapping areas likely to contain bugs. On one of its paths, it walked through Varuna, Aleo’s SNARK algorithm. Going through the algorithm round by round, it traced the Fiat-Shamir sponge across all five rounds of the protocol.

When the agent arrived at the last round of Varuna, it found that the very last check (the batched polynomial commitment verification) had a vulnerability: the verifier was squeezing random batch weights without absorbing the witness values they were supposed to bind.

With the bug identified, the agent was tasked to extrapolate it to the entirety of the zkVM. It walked the call graph upward from the vulnerable function all the way to the entrypoint where a user inputs data, and constructed a full PoC to prove it worked. Completely autonomously.

It went from a 400,000-line codebase, to a single vulnerable function, to a full end-to-end program capable of draining every wallet on the chain. In a single run.

The rest of this post is the deep technical breakdown of exactly how that forgery works.

The Longggggg Background

This will get quite math-heavy. Bear with us. Skip to the vulnerability section if this gets too boring.

KZG10

KZG10 is a polynomial commitment scheme that powers the snarkVM. It lets the prover commit to a polynomial p(x)∈𝔽[x] with an elliptic curve point, then prove the evaluation p(z)=v at any point z with a curve point as an opening proof. snarkVM uses KZG10 over the BLS12-377 pairing curve E with prime fields 𝔽r as its scalar field and 𝔽q as its base field.

The public parameters are 𝔾1,𝔾2, and 𝔾T, with generators G1∈𝔾1,G2∈𝔾2 and a bilinear pairing e:𝔾1×𝔾2→𝔾T.

Setup

KZG10 requires a trusted setup, which snarkVM implements with “powers of τ” in both source groups of pairings. Let d be the maximum degree of the committed polynomials (publicly chosen).

𝗌𝗋𝗌=([1]1,[τ]1,[τ2]1,…,[τd]1,[1]2,[τ]2,...)

where [x]1=x⋅G1∈𝔾1, [x]2=x⋅G2∈𝔾2, and the private value τ∈𝔽r is discarded after setup.

Commit & Open

A commitment to p(x)=∑icixi is p evaluated at τ “in the exponent”:

C=[p(τ)]1=∑ici⋅[τi]1∈𝔾1

To open at a point z, the prover constructs the quotient polynomial

q(x)=p(x)−vx−z

(which is a polynomial iff p(z)=v, by the factor theorem) and outputs the witness W=[q(τ)]1. Then, reveal (z,v,W).

Verify

Using the bilinear pairing e:𝔾1×𝔾2→𝔾T, the verifier checks:

e(C−[v]1,[1]2)=?e(W,[τ−z]2)

This holds iff p(τ)−v=(τ−z)⋅q(τ) i.e., iff z is genuinely a root of p(x)−v, which is the statement p(z)=v. KZG10’s soundness property rests on the prover not knowing τ. In order to forge a proof for a false evaluation v, the prover would need to compute [1τ−z]1 from 𝗌𝗋𝗌. This is assumed to be hard.

SonicKZG10 Batch Verification

In a zkSNARK, many polynomials must open at many different points. For example, a single Aleo transaction’s proof opens roughly a dozen Varuna polynomials at three different challenge points α,β,γ. Performing one pairing per opening would be horrendously slow in transaction verification, so the SonicKZG10 layer in `algorithms/src/polycommit/sonic_pc/mod.rs` compresses the batch into a single pairing equation.

Why does this matter so much? Pairings are among the most expensive operations the verifier performs. Every validator on the network must independently re-run this verification for every transaction before accepting it into a block. A naive scheme with one pairing per opening, dozens per transaction, and dozens of transactions per block would heavily inflate validation time. Batching amortizes all of those openings into a single pairing check, keeping Aleo fast.

The verifier samples two kinds of random scalars:

- Combine all polynomials opened at the same point zj into one virtual polynomial. For a query group at point zj containing p1,j,…,pk,j with commitments Ci,j and evaluations vi,j, define:
  C~j=∑iξi,j⋅Ci,j,v~j=∑iξi,j⋅vi,j
- Combine the per-point checks across different points zj.

Then the full aggregated check becomes:

e(∑jρj⋅(C~j−[v~j]1+zj⋅Wj),[1]2)=?e(∑jρj⋅Wj,[τ]2)

Taking discrete logs through the pairing, this collapses to the scalar identity:

∑jρj⋅[(p~j(τ)−v~j)−(τ−zj)⋅wj]⏟=0for each honest opening=0

For each honest opening, the bracketed term is individually zero (that’s just the KZG identity), so the weighted sum is zero regardless of which ρj the verifier picked. The randomizers exist purely to prevent cancellation between malicious terms: if any opening were dishonest by amount δj, the sum would be ∑jρjδj, which is non-zero with overwhelming probability over random ρj.

Fiat-Shamir

The challenges ξi,j and ρj are derived non-interactively via the Fiat-Shamir transform. snarkVM uses a Poseidon sponge 𝒮 over the BLS12-377 base field 𝔽q (see `crypto_hash::PoseidonSponge`). Both parties update the sponge identically:

ρj+1←𝒮.squeeze_short_nonnative_field_element()

𝒮.absorb(all prover messages so far)

In order for this to satisfy the soundness property, every prover message that a challenge is meant to bind must be absorbed into the sponge before that challenge is squeezed.

If a prover can choose any message _after_ a challenge that the challenge was supposed to constrain, the randomness goes away and a false proof can be constructed by effectively predicting the random value.

The Vulnerability

Aleo’s snarkVM uses Varuna, a variant of Marlin. Each Aleo transaction carries a Varuna proof attesting that every transition (function call) inside the transaction satisfies its program’s R1CS constraint system.

Stripping out all blockchain-related code, the main zk function for attacking is `VarunaSNARK::verify_batch`.

VM::check_transaction

└── VM::check_execution_internal

    └── Process::verify_execution

        └── Trace::verify_execution_proof

            └── Trace::verify_batch

                └── VerifyingKey::verify_batch

                    └── VarunaSNARK::verify_batch

Inside this function, the verifier runs the Algebraic Holographic Proof (AHP) round-by-round, absorbing prover commitments and sampling challenges as it goes. The polynomials that ultimately get opened by SonicKZG10 include:

| Polynomial | AHP Round | Query Point | What it encodes |
| --- | --- | --- | --- |
| wi (one per batch instance) | 1 | β | The private witness for transition i |
| 𝗆𝖺𝗌𝗄𝗉𝗈𝗅𝗒 | 1 | β | Zero-knowledge masking (only in ZK mode) |
| h0 | 2 | α | Rowcheck quotient |
| g1,h1 | 3 | β | Univariate-sumcheck residual and quotient |
| ga,gb,gc (per circuit) | 4 | γ | Matrix-sumcheck residuals for A,B,C |
| h2 | 5 | γ | Matrix-sumcheck quotient |

These get reorganized into linear combinations (e.g. the rowcheck LC at α, the lineval LC at β, the matrix-sumcheck LC at γ) and handed to SonicKZG10 as a QuerySet with three distinct query points. On line 1057 of varuna.rs, the sponge has absorbed every commitment from rounds 1–5 plus all claimed evaluations. Then, it passes everything to `SonicKZG10::check_combinations` (which delegates to `batch_check`).

`batch_check` iterates over query groups (one per distinct evaluation point: α,β,γ). For each group j, it calls `accumulate_elems` and then squeezes the next randomizer ρj+1.

for ((_query_name, (query, labels)), p) in query_to_labels_map.into_iter().zip_eq(&proof.0) {

14 collapsed lines

    let mut comms_to_combine: Vec<&'_ LabeledCommitment<_>> = Vec::new();

    let mut values_to_combine = Vec::new();

    for label in labels.into_iter() {

        let commitment =

            commitments.get(label).ok_or(PCError::MissingPolynomial { label: label.to_string() })?;

        let v_i = values

            .get(&(label.clone(), *query))

            .ok_or(PCError::MissingEvaluation { label: label.to_string() })?;

        comms_to_combine.push(commitment);

        values_to_combine.push(*v_i);

    }

    Self::accumulate_elems(

        &mut combined_comms,

        &mut combined_witness,

        &mut combined_adjusted_witness,

        vk,

        comms_to_combine.into_iter(),

        *query,

        values_to_combine.into_iter(),

        p, // <- contains W_j, Never absorbed into the sponge

        Some(randomizer),

        fs_rng,

    )?;

    randomizer = fs_rng.squeeze_short_nonnative_field_element::<E::Fr>();

}

Inside `accumulate_elems`, the per-query opening challenges ξi,j are squeezed before the bases `[vk.vk.g, -proof.w]` are folded into the pairing accumulator. The function reads `proof.w` (which is Wj) to update `combined_witness`, but at no point does any code path call `fs_rng.absorb(proof.w)`.

The mirror image of this bug exists on the prover side in `batch_open`. An attacker running an offline copy of the Aleo verifier can therefore compute every ρj and every ξi,j before picking a single witness. They can compute forged witness polynomials that perfectly balance the aggregated pairing equation, even if the individual statements being proved are completely false.

The Impact

Suppose an attacker wants to forge a proof that transfers tokens from a wallet they don’t own to their own wallet (stealing funds). They run the verifier’s AHP rounds against arbitrarily chosen commitments and evaluations, computing the residual the verifier would see for each query group.

In the PoC, we predicted the random values and constructed witness values that would satisfy the constraints of proof verification and the circuit.

let target = universal_verifier.vk.g * combined_value - combined_commitment;

let witness_0 = target * ((r_0 * (z_0 - z_1)).inverse().unwrap());

let witness_1 = -witness_0 * (r_0 / r_1);

let witness_2 = <Bls12_377 as PairingEngine>::G1Projective::zero();

Concretely, this bug lets anyone:

1. Pick any wallet on the chain.
2. Construct a transaction draining that wallet into one the attacker controls.
3. Generate a forged proof asserting “I am allowed to authorize this transaction and transfer all funds” (which is entirely false).
4. Broadcast the transaction to the chain and steal the funds.

A forged proof on Aleo doesn’t just mean “an invalid proof gets accepted,” it means “an invalid transaction is accepted and committed to the blockchain.” The signature checks, balance checks, and authorization checks are all bypassed by the forged proof. And because this is a blockchain, once the transaction is broadcast there is no recovery or rollback.

At the time of submission, Aleo’s snarkVM secured the full balance of every wallet on the network. This meant an attacker could submit arbitrary transactions that siphoned funds from every wallet holding any token, effectively the entire value of the chain.

Remediation & Thoughts

Because the vulnerability originated in batch verification rather than some other silently corruptible state-transition, every historical transaction on the chain still carries a proof that can be re-examined. Once the patch was in place, the Aleo team was able to scan all mainnet and testnet transactions and conclude that the vulnerability had not been exploited. No funds were stolen, and the integrity of the shielded pool remains intact.

Could this have been caught earlier? Up until this writeup, Aleo’s snarkVM had gone through multiple rounds of audits from multiple auditing firms. In this case, it seems the issue was missed during the auditing review period. It’s also worth mentioning that formal verification over the Varuna implementation would have caught this bug.

Timeline

- 04/29/2026 - Vulnerability was identified by our agent
- 04/30/2026 - Vulnerability was PoC’d and submitted to bug bounty
- 05/01/2026 - Vulnerability was verified by the Aleo team and patches were issued the same night
- 05/03/2026 - Patches were tested and rolled out to every validator on mainnet
- 05/05/2026 - Veria AI receives the maximum bounty

PoC

The Rust test that builds the forged transaction is in poc.md, nguyên văn.
Entry point: `forge_credits_transfer_public_from_context()` — a `#[test]` (ignored by default) that takes a
honest `credits.aleo transfer_public` transaction from a context JSON, rewrites its future output to pay the
attacker, forges the Varuna proof with `forge_varuna_proof_concrete()`, and writes a broadcastable forged
`Transaction` to disk.
