Jolt / Dory — the real fix, verbatim

Two layers: the Dory library fix (merged) and the Jolt-side binding of the point into the transcript.
Shipped as dory-pcs 0.4.0 (PR #23) plus Jolt bumping its dependency to dory-pcs 0.4.0 (PR #1664).

  https://github.com/a16z/dory/pull/23   fix: bind opening point in ZK evaluation proofs   (merged 2026-07-03, 2,159-line diff)
  https://github.com/a16z/jolt/pull/1664 chore(deps): bump dory-pcs to 0.4.0               (merged 2026-07-03)
================================================================================
1. The real patch — dory-pcs 0.4.0 CHANGELOG, Security section (verbatim)
================================================================================

### Security

- **Fixed a critical soundness bug in ZK mode: the evaluation opening point was
  not bound by the verifier.** A ZK evaluation proof created for a point `P`
  verified at *any* point `P'`, letting a malicious prover open a committed
  polynomial to a forged evaluation at an attacker-chosen point. Transparent
  mode was unaffected.

  Root cause: the 0.3.0 ZK final check was a collapsed 1-pairing scalar-product
  argument over the *pre-fold* statement `(C, D₁, D₂)`. The opening point
  reaches the verifier only through the folded scalars `s1_acc`/`s2_acc`, and
  that check never read them — it dropped the point-binding terms (transparent
  Pairs 2 & 3 and the `s1_acc·s2_acc·HT` term) with no zero-knowledge
  replacement.

  Fix: ZK mode now follows the original Dory construction (eprint 2020/1274,
  §4.1 Fold-Scalars then §3.1 Scalar-Product). The prover applies the
  Fold-Scalars reduction to its witness (`v₁ ← v₁ + γ·s₁·H₁`,
  `v₂ ← v₂ + γ⁻¹·s₂·H₂`, `r_C ← r_C + γ·r_E2 + γ⁻¹·r_E1`) *before* running the
  scalar-product Σ-argument, so the argument now opens the point-dependent
  *folded* statement `(C′, D₁′, D₂′)`. The verifier reconstructs `(C′, D₁′, D₂′)`
  from its own point-derived `s1_acc`/`s2_acc` and the E-accumulators, batched
  into the final multi-pairing check. This pins the point coefficient to the
  committed witness while the folded coordinates `v₁[0]`/`v₂[0]` stay hidden.


================================================================================
2. The Jolt-side patch — bind the opening point into the transcript (verbatim from the write-up)
================================================================================

--- a/crates/jolt-dory/src/scheme.rs
+++ b/crates/jolt-dory/src/scheme.rs
@@ fn open_zk(poly, point, _eval, setup, hint, transcript) {
         let ark_point: Vec<ArkFr> = point.iter().rev().map(jolt_fr_to_ark).collect();
+        // Bind the opening point before Dory derives its challenges.
+        transcript.append(&LabelWithCount(b"zk_dory_point_bind", point.len() as u64));
+        for p in point {
+            p.append_to_transcript(transcript);
+        }
         let mut dory_transcript = JoltToDoryTranscript::new(transcript);

--- a/crates/jolt-dory/src/scheme.rs
+++ b/crates/jolt-dory/src/scheme.rs
@@ fn verify_zk(commitment, point, proof, setup, transcript) {
         let ark_commitment = jolt_gt_to_ark(&commitment.0);
+        // Mirror the prover: bind the same point before verification draws challenges.
+        transcript.append(&LabelWithCount(b"zk_dory_point_bind", point.len() as u64));
+        for p in point {
+            p.append_to_transcript(transcript);
+        }
         let mut dory_transcript = JoltToDoryTranscript::new(transcript);

With this in place an honest proof still verifies, and a proof produced at a different point is rejected:

verify at correct point = Ok(...)
verify at wrong point   = Err(VerificationFailed)


================================================================================
3. Why this fix is sufficient
================================================================================

The point: the proof has to be bound to the exact point the verifier checks.
- Jolt-side: append the point to the transcript before Dory draws its challenges -> a proof produced at a
  different point drifts from the transcript and is rejected.
- Dory-side (0.4.0): the ZK final check is redone the original Dory way (Fold-Scalars §4.1 then
  Scalar-Product §3.1), so the point coefficients (s1_acc/s2_acc) are pinned into the committed witness, and
  the blinds r_final1/r_final2 — the remaining degrees of freedom — are dropped.
