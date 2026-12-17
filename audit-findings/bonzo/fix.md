Bonzo Lend / Supra — what was changed

No diff exists to quote. Supra's verifier is closed source; the fix was deployed to 0.0.4323006's
successor and described in the post-mortem in prose. What follows is that description, and the
Bonzo-side timeline, with nothing invented.

================================================================================
1. Supra: the three checks added to the verifier
================================================================================

  (a) Range and key-presence check on the committee ID
      A caller-named committee ID must exist in the populated map. Before: an unknown ID produced a
      zero-filled key. After: a missing or out-of-range ID is rejected before any cryptographic work.

  (b) Rejection of the identity element
      A signature equal to (0, 0) or a public key equal to (0, 0) fails verification. This is the
      single check the post-mortem calls decisive:

          "The identity-element check alone would have prevented this attack."

  (c) On-curve and subgroup validation of both points
      The public key must decode to a point on BN254 and lie in the subgroup of the correct order,
      and the same for the signature. This closes the wider family of small-subgroup and
      invalid-curve inputs, of which the zero key was one instance.

  Two further checks are the standard companion set, and are listed here as the shape of the class
  rather than as claims about Supra's exact deployment: verify the decoded point is not the encoding
  of a different group's identity, and bind the committee hash to the committee ID so that a caller
  cannot pair the hash of one committee with the key set of another.

================================================================================
2. The invariants behind them
================================================================================

  every point accepted by a pairing check is validated before the check
      non-zero, on curve, in subgroup, and — for keys — present for the identifier claimed

  verification answers a question about inputs, never about the world
      "this signature verifies under this key" is not "Supra published this price"

  a consumer of an oracle needs its own sanity bounds
      a floor and a ceiling on a single update, or a TWAP, or a second source, or all three

================================================================================
3. Bonzo: the response
================================================================================

  01:41 UTC  LendingPool paused
  05:50 UTC  Points programme paused
  after      price repaired by the next honest update (SAUCE ~0.1964 HBAR); loss booked at
             ~$9,050,000; ~$5.25M of it bridged to Ethereum over LayerZero and never returned;
             the ~$1M taken by a second wallet was repaid by its operator, who claimed white-hat

The lasting change on the lending side is not in a patch: a single-source, unbounded price update is
no longer acceptable as the sole input to loan-to-value, and the deviation guard the incident report
calls for — reject any update that moves a price by more than a small multiple — is now the default
expectation for every protocol reading a pull-oracle.
