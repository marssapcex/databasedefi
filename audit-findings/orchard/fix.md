Zcash Orchard — the patch, verbatim

================================================================================
Commit
================================================================================

  repository  zcash/halo2
  commit      d8e48efddbe4746d76eb2c8a843a6ddc2b9a727a
  subject     halo2_gadgets: Anchor variable-base scalar-mul incomplete-addition base
  author      Daira-Emma Hopwood <daira@jacaranda.org>, 2026-05-31 03:29:04 UTC
  committer   Kris Nuttycombe, 2026-05-31 17:34:05 UTC
  parent      c87f5d74e7f85c55ad3a42569aeeb0ab5ea5d678
  stats       392 additions, 24 deletions across halo2_gadgets

The commit message is the clearest statement of the bug and the fix that exists, so it is quoted in
full length (minus the trailer):

  The incomplete double-and-add loop in `ecc::chip::mul` kept the per-iteration base `(x_p, y_p)`
  constant across loop rows via `q_mul_2`, but never tied it to the real base: the coordinates were
  written with `assign_advice`, and the constancy chain reached neither the doubling-row nor the
  complete-addition base anchors. A prover could therefore run the incomplete loop against a free
  constant `B' != base`, making the gadget output `[a] base + [b] B'` rather than `[scalar] base`.
  Anchor the base by `copy_advice`-ing it into the first incomplete row; `q_mul_2` then propagates the
  equality to every loop row. The `hi` and `lo` halves share the `x_p`/`y_p` columns and run on the
  same rows, so the single anchor covers both.

  The fix changes the verifying key, so introduce `CircuitVersion` (`AnchoredBase` /
  `InsecureUnanchoredBase`): one binary can build both the fixed VK and the prior unanchored VK, the
  latter only to verify proofs created before the fix. `EccChip::construct` now takes the version
  explicitly.

  Co-Authored-By: Claude Opus 4.8

================================================================================
§1  halo2_gadgets/src/ecc/chip/mul/incomplete.rs — the security-relevant hunk
================================================================================

@@ -305,9 +306,35 @@ impl<const NUM_BITS: usize> Config<NUM_BITS> {
             z = region.assign_advice(|| "z", self.z, row + offset, || z_val)?;
             zs.push(Z(z.clone()));

-            // Assign `x_p`, `y_p`
-            region.assign_advice(|| "x_p", self.double_and_add.x_p, row + offset, || x_p)?;
-            region.assign_advice(|| "y_p", self.y_p, row + offset, || y_p)?;
+            // Assign `x_p`, `y_p`.
+            //
+            // The `q_mul_2` gate only constrains `(x_p, y_p)` to be *constant* across the
+            // incomplete-addition rows; it does not by itself tie them to the real `base`.
+            // The fixed circuit therefore `copy_advice`s `base` into the first loop row, so
+            // the `q_mul_2` constancy propagates the equality to every loop row, forcing the
+            // per-iteration base to equal `base`. `InsecureUnanchoredBase` reproduces the prior
+            // behaviour (no anchor) and exists only to rebuild the historical verifying key.
+            match circuit_version {
+                CircuitVersion::AnchoredBase if row == 0 => {
+                    base.x.copy_advice(
+                        || "anchor x_p to base",
+                        region,
+                        self.double_and_add.x_p,
+                        row + offset,
+                    )?;
+                    base.y
+                        .copy_advice(|| "anchor y_p to base", region, self.y_p, row + offset)?;
+                }
+                _ => {
+                    region.assign_advice(
+                        || "x_p",
+                        self.double_and_add.x_p,
+                        row + offset,
+                        || x_p,
+                    )?;
+                    region.assign_advice(|| "y_p", self.y_p, row + offset, || y_p)?;
+                }
+            }

and the signature that carries the choice down:

         base: &NonIdentityEccPoint,
         bits: &[Value<bool>],
         acc: (X<pallas::Base>, Y<pallas::Base>, Z<pallas::Base>),
+        circuit_version: CircuitVersion,
     ) -> Result<(X<pallas::Base>, Y<pallas::Base>, Vec<Z<pallas::Base>>), Error> {

Four lines of new logic: two `copy_advice` calls, a `match`, a parameter. Everything else in the
392-line commit is plumbing for the second circuit version and the regression test.

================================================================================
§2  halo2_gadgets/src/ecc/chip.rs — the version switch
================================================================================

+/// Selects which version of the variable-base scalar-multiplication subcircuit the chip
+/// synthesizes.
+///
+/// The two versions differ only in witness assignment (a single `copy_advice` that anchors
+/// the incomplete-addition base to the real base), so they share an identical
+/// `ConstraintSystem`/`configure`; only the permutation argument — and hence the verifying
+/// key — differs. A single binary can therefore build, and verify against, both the
+/// historical and the fixed verifying keys.
+#[derive(Clone, Copy, Debug, Eq, PartialEq)]
+pub enum CircuitVersion {
+    /// The original circuit, in which the incomplete-addition base is **not** anchored to the
+    /// real base.
+    ///
+    /// This circuit is insecure. Use it only to rebuild the original verifying key in order to
+    /// verify proofs produced by that circuit — never to prove, and never to verify
+    /// newly-produced proofs.
+    InsecureUnanchoredBase,
+    /// The fixed circuit, which anchors the incomplete-addition base to the real base.
+    AnchoredBase,
+}

================================================================================
§3  Why a copy constraint is a hard fork
================================================================================

  A copy constraint is not a gate; it is an entry in the permutation argument that ties two cells
  together. Adding one changes the permutation, changes the commitment to the circuit, and therefore
  changes the verifying key — and in Zcash the verifying key for Orchard is part of consensus. That is
  why a four-line security fix arrived as a `CircuitVersion` enum and two network upgrades:

    InsecureUnanchoredBase   rebuilds the pre-fork verifying key bit-for-bit, so a node syncing from
                             genesis can still verify the Orchard proofs already in the chain
    AnchoredBase             the only version used for proving, and the only one used to verify new
                             proofs after NU6.2

  NU6.2 routes Orchard proofs to a per-circuit verifying key (`InsecurePreNu6_2` /
  `FixedPostNu6_2`). There is no client-side workaround for the soundness flaw: the interim mitigation
  was a soft fork that rejected every Orchard-containing transaction and block until the corrected
  circuit activated.

================================================================================
§4  Affected and fixed versions, as published
================================================================================

  affected   halo2_gadgets < 0.5.0 · orchard < 0.14.0 · zcash_primitives < 0.28.0
             zcashd < 6.20.0 · zebrad < 5.0.0
  interim    Zebra 4.5.3 — soft fork at block 3,363,426 (2026-06-02) rejecting Orchard transactions
  fixed      NU6.2 at block 3,364,600 (2026-06-03) — zebrad 5.0.0 and the versions above
  advisory   GHSA-ww9q-8r59-xv46 / CVE-2026-54496, CVSS 9.3, CWE-345 (Improper Verification of
             Cryptographic Signature — in substance: the verifier accepted a statement weaker than
             the one it was believed to enforce)

================================================================================
§5  The generalisable patch
================================================================================

  The fix is one substitution, and it is worth stating in the form other circuits can be audited
  against:

    assign_advice(value)     a witness, constrained by nothing, correct only by the prover's honesty
    copy_advice(value)       the same witness plus an equality constraint to the cell that value came
                             from — correct because the circuit says so

  Two rules follow, and they are the durable output of this case:

    every value a prover supplies must be tied to a committed cell, or to a constant, before any
    constraint reasons about it

    enumerate every assign_advice in a circuit and ask, for each, "what forbids this from being
    something else?" If the answer is "the honest prover", it is a soundness bug — functional tests
    cannot see it, because valid witnesses still produce valid proofs
