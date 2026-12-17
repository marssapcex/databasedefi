THORChain — one bad node, 864 failed rounds, and the vault key

name  : THORChain (cross-chain liquidity network; GG20 threshold-signature vaults) — folder thorchain
date  : 2026-05-15 (node churned in 2026-05-13; first post-mortem 2026-05-20, technical report 2026-07-03)
impact: ~$10.7M from one of five vaults — 36.75 BTC (~$3M) plus ~$7M on Ethereum, BNB Chain and Base; one transaction, signed with a reconstructed vault key
type  : threshold-signature key extraction — a permissionless validator planted a Paillier modulus that was not a biprime, and the MtA proofs it had to satisfy were too weak to notice; 864 deliberately failed signing rounds leaked a co-signer's key share until the vault key could be rebuilt
src   : tss-lib (THORChain's fork, pinned v0.1.6) — crypto/mta/proofs.go, ecdsa/keygen/round_2/3/4.go, crypto/paillier/paillier.go — src.md §1-6
        fixes: binance-chain/tss-lib v2.0.0 (3d95e54, 2023-08-10) and v3.0.0 (2024) — fix.md
        PoC: none public — poc.md

## The protocol, in one paragraph

THORChain holds user assets in vaults whose keys are never assembled in one place: they are generated and used
by a threshold signature scheme, GG20, in which each validator holds a share and a quorum produces a signature
without any single party ever seeing the key. The validator set is permissionless — anyone who bonds enough RUNE
can churn in and is assigned to a vault. That is the design's strength and, on 2026-05-15, its whole attack
surface. A vault is only as safe as its weakest participant's *key material*, and the protocol's job is to force
every participant to prove that its contribution to that key material is honest.

## The four steps

On 2026-05-13 a new node churned into the network with ~635,000 RUNE bonded across two addresses. It was assigned
to one of the five vaults. Over the next two days it did three things, per THORChain's July report:

1. **Join** — as a normal validator, indistinguishable from any other.
2. **Plant a flawed key** — at vault setup, it published a Paillier modulus that was *not* the product of two
   large primes but of several small ones. Its bit length was right, so the size check passed; its factors were
   all above the range the quasi-safe-prime proof trial-divides by, so that check passed; and there was no factor
   proof on the NTilde at all in the version the fork ran, so nothing else asked. In THORChain's phrasing, the
   attacker built key material "that looked valid but wasn't", and "the attacker's modulus passed every one of
   the tests".
3. **Leak** — in each signing ceremony, the attacker failed round 2 of MtA. Each failure was, on paper, routine
   node flakiness carrying a minor slash; the attacker absorbed the penalties. Each failure also surrendered a
   fragment of another validator's key share, because the MtA proof's masking values were sampled from ranges too
   small to hide the response and the verifier did not tie the two halves of the proof to the same statement.
   THORChain counted 864 failures across two and a half days.
4. **Sign alone** — with enough fragments, the attacker had the full vault private key, and signed and broadcast
   outbound transactions directly, bypassing the ceremony entirely.

The drain was one transaction moving everything the vault held. The malicious node was later named as
`thor16ucjv3v695mq283me7esh0wdhajjalengcn84q`, tied by on-chain forensics to the receiving wallets.

## Why the safety systems did not save it

THORChain's solvency checker is genuinely good: each node continuously compares what the network thinks a vault
holds against the on-chain balance, halts a chain when more than 66% of nodes report imbalance, and each node
simulates every outbound transaction before signing it. It fired within roughly 52 minutes and automatically
halted signing and trading on ETH, AVAX, BSC, BASE, DOGE and GAIA with no human input. It could not help. The
key was already in the attacker's hands and the transactions were signed outside the process the checker
observes. Node operators then voted network-wide halts — trading, signing, chain observation and churning — over
the following hour or so, pausing churn so the malicious node could not exit and no new one could enter.

What did limit the damage was architecture: one vault of five was hit, and the other four were unaffected.
EdDSA-signed chains, Solana among them, were never exposed because the vulnerable machinery is Paillier-based
ECDSA. THORChain's own assessment is that attacking more vaults would have required bonding more nodes, and the
attacker did not have the capital.

## The three library defects

The incident report names three weaknesses in `tss-lib`, the signing library THORChain inherited from Binance,
and groups them as "individually low-severity":

- **Key generation never checked that the Paillier modulus was a product of two primes** (§3, §4 of src.md). The
  only structural test in the verify path is trial division by the primes below 1000, plus a Fermat identity that
  any prime modulus satisfies.
- **Range proofs checked two halves separately and never tied them together** (§2). `S1` is bounded by q^3, `T1`
  is not bounded at all, and Z, ZPrm, T, W, U get no interval or coprimality check — so a prover can place half
  of its response anywhere.
- **A masking value came from too small a range** (§1): `tau` drawn from q·NTilde instead of q^3·NTilde, and
  `gamma` drawn from an N-coprime integer instead of q^7. Too small to blind what it masks, therefore each
  session leaks a sliver.

Combined, "they convert a slow statistical gamble into a deterministic leak". Upstream fixed two of them in
v2.0.0 (August 2023, commit 3d95e54 — factor proofs added, masks widened, bounds tightened) and the third in
v3.0.0 (2024). THORChain's deployed fork was v0.1.6, which predated all three. The report's blunt sentence is
that the bugs were in "no advisory, no CVE", and that audits did not find them because audits look for known
issues.

## The signal nobody aggregated

864 signing failures from a single node inside two and a half days is not normal, and it was visible in the
protocol's own data. Every failure was handled as designed — small slash, retry, continue — with no aggregate
view of *who* was failing and no rule that a validator causing a disproportionate share of failures is suspect.
THORChain lists validator-level monitoring of key-sign failures among the changes it is making, alongside a
possible minimum wallet age for validators and gradual access to larger vaults.

## Fix

THORChain's public patch is not available for quotation — v3.18.1 shipped on 2026-05-20 as a stopgap, v3.19.1 was
the version all validators had to run before signing resumed, and the code lives in `thornode`/`go-tss` on
GitLab. What is public is the upstream library work, quoted in fix.md: the factor proof and widened masks of
v2.0.0, the range-proof checks of v3.0.0, and the 2026 upstream commits that made the ModProof mandatory and
hardened `paillier.Proof.Verify` against the prime-modulus bypass. Beyond a version bump, THORChain rotated
vaults (KeyVerify over every node's keyshare, legacy vaults retired), and committed to leaving GG20 for DKLS,
which does not rely on Paillier at all. Recovery went to governance as ADR-028: absorb through protocol-owned
liquidity first, then spread the remainder across synth holders, replenish from protocol income, no RUNE minting
or selling.

The transferable lesson is in the threat model, not the patch: a permissionless signing set must assume one member
is hostile *at key generation*, because that is the one moment it controls the group's arithmetic. And a proof
that is optional, or that only divides by primes under 1000, is not a proof.

## Timeline (UTC)

    2026-05-13       malicious node churns in, ~635,000 RUNE bonded across two addresses; assigned to one of
                     five vaults
    2026-05-13..15   864 deliberately failed MtA signing rounds over ~2.5 days, each carrying a minor slash
    2026-05-15       vault key reconstructed; all assets moved out in a single transaction
    2026-05-15       solvency checker halts signing and trading on ETH, AVAX, BSC, BASE, DOGE, GAIA within
                     ~52 minutes, unattended
    2026-05-15 ~+1h  node operators vote global halts (trading, signing, chain observation, churning); churn
                     paused to keep the node from exiting
    2026-05-15 11:01  first public statement: ~$7.4M
    2026-05-15 19:10  loss revised to ~$10.7M; node identified and linked to receiving wallets; first estimate
                     $7.4M
    2026-05-16       recovery scams shut down; Chainalysis publishes weeks of preparatory on-chain activity
                     (funds routed through Monero, Hyperliquid and THORChain itself)
    2026-05-20       THORChain exploit report #1: GG20 TSS leading theory, patch v3.18.1, ADR-028 opened
    2026-05-20       upstream tss-lib commit 5946f07 adds an NTilde structure proof to keygen — the gap this
                     incident went through
    2026-06-17       upstream commit c487b67 removes the NoProofMod switch: the modulus proof is now mandatory
    2026-06-23       network restored — trading, signing, swaps and LP actions; vaults rotated and verified
    2026-07-03       technical report: the four steps, the three tss-lib weaknesses, v0.1.6 predating every fix
