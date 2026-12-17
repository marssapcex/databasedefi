Zcash Orchard — the gadget code, verbatim

Provenance. zcash/halo2, file halo2_gadgets/src/ecc/chip/mul/incomplete.rs, at the pre-fix commit
32a87582dfb0ad9364ef3ffe71751ceab2a502ea (the revision cited by CVE-2026-54496 as "affected source,
L309-L310"). Orchard has no trusted setup, so this file is the whole of the Orchard circuit's
elliptic-curve multiplication — there is no per-deployment ceremony to blame, only code that shipped
in NU5. Unmodified, no paraphrase.

  §1  configure — where equality is enabled
  §2  the q_mul_2 gate — constancy, and only constancy
  §3  the loop — assign_advice for the base
  §4  what the caller believed it was proving

================================================================================
§1  configure — equality enabled on two columns, neither of them x_p / y_p
================================================================================

impl<const NUM_BITS: usize> Config<NUM_BITS> {
    pub(super) fn configure(
        meta: &mut ConstraintSystem<pallas::Base>,
        z: Column<Advice>,
        x_a: Column<Advice>,
        x_p: Column<Advice>,
        y_p: Column<Advice>,
        lambda_1: Column<Advice>,
        lambda_2: Column<Advice>,
    ) -> Self {
        meta.enable_equality(z);
        meta.enable_equality(lambda_1);
        …

Only `z` and `lambda_1` have equality enabled. The base columns `x_p` and `y_p` are plain advice
columns: a value can sit in them, but no copy constraint can be written to them. Whatever else the
circuit did, it had no mechanism at all to say "this cell equals the base point".

================================================================================
§2  q_mul_2 — the gate that checked the wrong invariant
================================================================================

        // q_mul_2 == 1 checks
        // https://p.z.cash/halo2-0.1:ecc-var-mul-incomplete-main-loop?partial
        meta.create_gate("q_mul_2 == 1 checks", |meta| {
            let q_mul_2 = meta.query_selector(self.q_mul_2);

            let y_a_next = y_a(meta, Rotation::next());

            // x_{P,i}
            let x_p_cur = meta.query_advice(self.double_and_add.x_p, Rotation::cur());
            // x_{P,i-1}
            let x_p_next = meta.query_advice(self.double_and_add.x_p, Rotation::next());
            // y_{P,i}
            let y_p_cur = meta.query_advice(self.y_p, Rotation::cur());
            // y_{P,i-1}
            let y_p_next = meta.query_advice(self.y_p, Rotation::next());

            // The base used in double-and-add remains constant. We check that its
            // x- and y- coordinates are the same throughout.
            let x_p_check = x_p_cur - x_p_next;
            let y_p_check = y_p_cur - y_p_next;

            Constraints::with_selector(
                q_mul_2,
                std::iter::empty()
                    .chain(Some(("x_p_check", x_p_check)))
                    .chain(Some(("y_p_check", y_p_check)))
                    .chain(for_loop(meta, y_a_next)),
            )
        });

Read the comment against the code: *"The base used in double-and-add remains constant. We check that
its x- and y- coordinates are the same throughout."* It does check that. It does not check that the
constant is the base. `x_p_cur - x_p_next` is a difference of two witness cells, both prover-chosen;
"constant" is a weaker property than "correct", and the gap between the two is the vulnerability.

================================================================================
§3  The loop — the two lines, with their surroundings
================================================================================

        // Incomplete addition
        for (row, k) in bits.iter().enumerate() {
            // z_{i} = 2 * z_{i+1} + k_i
            // https://p.z.cash/halo2-0.1:ecc-var-mul-witness-scalar?partial
            let z_val = z
                .value()
                .zip(k.as_ref())
                .map(|(z_val, k)| pallas::Base::from(2) * z_val + pallas::Base::from(*k as u64));
            z = region.assign_advice(|| "z", self.z, row + offset, || z_val)?;
            zs.push(Z(z.clone()));

            // Assign `x_p`, `y_p`
            region.assign_advice(|| "x_p", self.double_and_add.x_p, row + offset, || x_p)?;
            region.assign_advice(|| "y_p", self.y_p, row + offset, || y_p)?;

            // If the bit is set, use `y`; if the bit is not set, use `-y`
            let y_p = y_p
                .zip(k.as_ref())
                .map(|(y_p, k)| if !k { -y_p } else { y_p });
            …

`x_p` and `y_p` on line 309-310 are `Value<…>` — the plain field values of `base.x` and `base.y`,
carried in from `double_and_add(…, base: &NonIdentityEccPoint, …)`. The witness is the *correct* value
for an honest prover, which is exactly why nothing breaks in testing. For a dishonest prover the cell
accepts anything, and every constraint downstream (the gradient and secant-line equalities, the
`q_mul_2` constancy) is satisfied by choosing the rest of the witness to match the chosen base.

The fix, verbatim (also in fix.md), is the first iteration becoming a copy:

    match circuit_version {
        CircuitVersion::AnchoredBase if row == 0 => {
            base.x.copy_advice(
                || "anchor x_p to base",
                region,
                self.double_and_add.x_p,
                row + offset,
            )?;
            base.y
                .copy_advice(|| "anchor y_p to base", region, self.y_p, row + offset)?;
        }
        _ => { …assign_advice, as before… }
    }

================================================================================
§4  What the caller believed it was proving

`halo2_gadgets::ecc::chip::mul` is the implementation behind every variable-base scalar
multiplication in Orchard, including the diversified-address integrity condition:

    pk_d = [ivk] · g_d

`g_d` is per-address (derived from the diversifier), so it cannot be a fixed constant; the circuit has
to carry it in as a witness and then constrain the computation to it. The only mechanism for "constrain
to a witnessed value" is a copy constraint against an already-assigned cell. With none present, the
statement the verifier accepted was:

    ∃ B' : pk_d = [ivk] · B'

which is satisfied by `B' = [ivk⁻¹] pk_d` for *any* `ivk` the prover likes — including one derived
from a nullifier key that is not the note's. Since `nk` feeds the nullifier, each such choice yields a
distinct nullifier for the same note, and the note can be spent repeatedly.

The doc comment on the fixed code names the historical version for what it was:

    /// The original circuit, in which the incomplete-addition base is **not** anchored to the
    /// real base.
    ///
    /// This circuit is insecure. Use it only to rebuild the original verifying key in order to
    /// verify proofs produced by that circuit — never to prove, and never to verify
    /// newly-produced proofs.
    InsecureUnanchoredBase,
