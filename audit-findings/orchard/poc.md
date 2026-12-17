Zcash Orchard — the PoC, and what is public

================================================================================
§1  Status of the PoC
================================================================================

  There is no published counterfeiting PoC, and no transaction to point at. This is a responsible
  disclosure, not an exploited incident: Hornby's exploit ran only against a local regtest node, was
  never broadcast to testnet or mainnet, and was not released. What exists publicly is (a) the
  prover's algorithm as stated in the Zcash Foundation advisory, quoted in §2, (b) a regression test
  shipped with the fix that mechanically proves the missing constraints, quoted in §3, and (c) the
  outcome the disclosure reports for the regtest run, in §4.

================================================================================
§2  The prover's side, as stated in GHSA-ww9q-8r59-xv46
================================================================================

  From the advisory's exploitability section, verbatim:

    1. The prover picks a fresh, incorrect nk for the note being spent. Since nk feeds the
       nullifier computation, a wrong nk yields a different nullifier for the same note.
    2. Other circuit constraints still force the prover to derive ivk honestly from that wrong nk,
       producing a wrong ivk for the note — which would normally be caught by the integrity check.
    3. The prover uses the under-constrained base to satisfy pk_d = [ivk] g_d anyway, defeating
       the check.
    4. Each distinct wrong nk produces a distinct valid nullifier, allowing the note to be spent
       repeatedly.

  And the pre-condition that makes step 3 possible, also verbatim:

    The existing q_mul_2 constraint forces the base values used *across* the incomplete-addition
    loop to be equal to one another, but nothing forces them to equal the actual base. A malicious
    prover therefore has complete freedom to choose the base used by the loop.

  In one line: `B' = [ivk⁻¹] · pk_d`, computed by the prover, assigned where `g_d` should have been,
  and propagated by `q_mul_2` to all eleven incomplete-addition rows.

================================================================================
§3  The public artifact: the fix's regression test, verbatim
================================================================================

The patch ships a test that drives the real `mul::Config` synthesis through a copy-recording
`Assignment` and asserts the difference between the two circuits. It does not counterfeit anything;
it demonstrates the gap and locks it shut.

    /// Test for the variable-base scalar-mul base-anchoring fix.
    ///
    /// This drives the real `Circuit::configure` + `FloorPlanner::synthesize` (so
    /// that the production `mul::Config` / `incomplete::Config::double_and_add` runs)
    /// through a copy-recording `Assignment`, and asserts that the fixed circuit
    /// emits extra copy (equality) constraints relative to the insecure one. The
    /// extra constraints are exactly the base anchors — `base.{x,y}` copied into the
    /// incomplete-addition `x_p`/`y_p` columns. If the anchor is removed, the two
    /// circuits emit identical copies and this fails. Copies are structural, so the
    /// witness is left unknown (no malicious-witness construction needed).

    #[test]
    fn fixed_circuit_anchors_incomplete_base() {
        let insecure: BTreeSet<_> = record(CircuitVersion::InsecureUnanchoredBase)
            .copies
            .into_iter()
            .collect();
        let fixed_recorder = record(CircuitVersion::AnchoredBase);
        let fixed: BTreeSet<_> = fixed_recorder.copies.iter().cloned().collect();

        // The fix only adds copy constraints; it changes no layout. So every copy the
        // insecure circuit emits must still be present in the fixed circuit.
        assert!(
            insecure.is_subset(&fixed),
            "the fixed circuit must retain every copy constraint of the insecure circuit"
        );
        …
        let extra: BTreeSet<_> = fixed.difference(&insecure).cloned().collect();
        assert_eq!(
            extra,
            [
                (x_p, first_incomplete_row, x_p, 0),
                (y_p, first_incomplete_row, y_p, 0),
            ]
            .into_iter()
            .collect()
        );
    }

Two assertions matter. The first: the fixed circuit keeps every constraint the old one had — the fix
adds, it does not relax. The second: the *entire* difference between the deployed Orchard circuit and
the fixed one is **two copy constraints**, `x_p` and `y_p` anchored at the first incomplete-addition
row. That is the vulnerability's exact size, machine-checked. The test also explains why the anchor
must be on that row and not one earlier: the `q_mul_1` doubling row is not reached by the `q_mul_2`
constancy chain.

================================================================================
§4  The reported run
================================================================================

  Shielded Labs' disclosure: a proof-of-concept built against the real Orchard circuit, tested on a
  local regtest node, "doubled the value of a note until the balance was over 10 million ZEC", under
  the same consensus rules mainnet enforces. The same tool, run against mainnet, would have produced
  unlimited undetectable counterfeit ZEC in the researcher's wallet.

  Reported discovery context, as disclosed: Taylor Hornby, engaged by Shielded Labs since April 2026
  for protocol-level security research, was running an AI-assisted audit framework over the Orchard
  circuit; a candidate under-constraint was flagged within a day of a new model release on 2026-05-28,
  and he confirmed it against the real code and built the exploit the same night.

================================================================================
§5  Why this is the hard case
================================================================================

  Nothing about an exploit of this bug is visible from outside. An Orchard Action with a forged base
  is a well-formed Action: the proof verifies, the nullifier is fresh, the note commitment is
  consistent, the encrypted note is indistinguishable from any other. There is no anomalous calldata,
  no unusual gas, no oversized proof — the only thing wrong with it is a witness that the verifier
  never constrained.

  Which is why the response had two halves. The patch closes the hole going forward; the proposed
  network upgrade — a new pool with turnstile accounting on every coin leaving Orchard — is an attempt
  to make the *past* auditable, because four years of exposure cannot be resolved by cryptography
  alone. Both are in the record for a reason, and neither substitutes for the other.
