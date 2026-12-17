FoomCash — what a fix looks like when the verifier cannot be patched

There is no patch to quote. Both verifiers are deployed, immutable, and were never replaced; the
protocol's own post-mortem attributes the incident to an incomplete Phase 2 trusted setup. What
follows is therefore the check that was missing, expressed as the three assertions a deployment
script should have made — none of which requires touching the Groth16 verifier, the circuit or the
lottery contract.

================================================================================
1. Assert the key is not the placeholder
================================================================================

    require(gamma2X1 != delta2X1 || gamma2X2 != delta2X2 || gamma2Y1 != delta2Y1 || gamma2Y2 != delta2Y2,
            "gamma2 == delta2: Phase 2 setup was never contributed");

    // and, separately, that neither is the bare generator the snarkjs template starts from
    //   snarkjs initialises gamma2 = G2 generator and delta2 = G2 generator as placeholders;
    //   a contributed key has both randomised.

  Confirmed independently by two post-mortems and by the fact that anyone could read the constants
  out of the deployed contract: on both chains, `gamma2 == delta2 == ` the BN254 G2 generator.

================================================================================
2. Submit a fabricated proof to the live verifier, and require that it reverts
================================================================================

The strongest form of the check, because it tests the deployment rather than the intent:

    - read alpha, beta, gamma, delta and the IC points from the deployed verifier
    - pick arbitrary public inputs (root = 0, nullifier = 0, recipient = deployer, denomination = 7)
    - compute vk_x, set A = alpha, B = beta, C = -vk_x
    - call the verifier through the real lottery contract and assert the call fails

  With an honest key the forged proof fails; with `gamma == delta` it succeeds. This is exactly what
  the PoC does, run as a deployment gate instead of as an attack — and it would also have caught the
  same defect in the six days between Veil Cash's post-mortem and FoomCash's drain.

================================================================================
3. Verify the ceremony transcript, not just the zkey file
================================================================================

  `snarkjs zkey verify` against the published Phase 1 (Powers of Tau) transcript, with the Phase 2
  contribution record: who contributed, in what order, and the hash chain of the zkey at each step.
  A zkey that cannot be reproduced from a transcript is a zkey whose parameters must be assumed
  compromised — which, for `gamma` and `delta`, is the same thing as forged proofs being free.

================================================================================
4. What the incident cost, and how it was resolved

  2026-02-26  Base: 10 iterations, 99.97% of the pool, ~$320K — a researcher acting under the
              protocol's own published bounty terms ("THE ONLY RULE IS CODE. If your code can take the
              funds, YOU'VE WON."), settled at $320,000 after SEAL mediation
  2026-02-26  Ethereum: 30 iterations, 99.99% of the pool; Defimon/Decurity executed the same forgery
              into a rescue address and returned $1.84M to the project at 10:11 UTC the same day
  2026-03-01  FoomCash's post-mortem: root cause the unfinished Phase 2 setup; $1.84M recovered, $100K
              security fee, $420K net loss against a $2.26M gross event
  after       Dedaub and ZKSecurity scanned EVM chains for other live verifiers with `delta2 == gamma2`;
              none with significant value was found, but the pattern survives in public repositories —
              including a Tornado Cash rebuild — which is the part that is not fixed by this incident

================================================================================
5. The invariant, for the README of any Groth16 deployment
================================================================================

    A verification key is not configuration. It is the security parameter of the proof system.
    If gamma and delta are equal — and especially if both are the group generator — the pairing
    equation collapses to e(alpha, beta) = e(alpha, beta), which is true for every input, and the
    verifier will accept a proof assembled entirely from public constants.

  Two checks belong in every deploy pipeline, in this order: assert the parameters are distinct and
  non-generator, then try to cheat your own verifier. If the cheat succeeds, the deployment is the
  vulnerability — no circuit change will help.
