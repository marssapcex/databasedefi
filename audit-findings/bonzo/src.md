Bonzo Lend / Supra — the deployed contracts, and what their verifier must have done

Provenance. There is no source to quote. Supra's verifier is not open source, no repository or
verified source was published after the incident, and Bonzo's adapter is a thin proxy around it.
What follows is therefore of two kinds, and the difference is marked in every section:

  §1  deployed identifiers, taken from the incident reports (facts, no code)
  §2  the verification equation and the two spec-mandated facts it rests on — EIP-197, quoted
  §3  the vulnerable verifier, reconstructed from Supra's post-mortem. This is NOT verbatim source.
      The shape is fixed by the post-mortem's own description of what was missing; the exact
      identifiers inside Supra are unknown. Nothing here is presented as Supra's code.
  §4  the caller's side of the attack, reconstructed from the on-chain calldata in the reports

================================================================================
§1  What was deployed
================================================================================

  chain                Hedera mainnet (EVM equivalence; HTS + precompiles)
  Supra pull-oracle    0.0.4323024
  Supra verifier       0.0.4323006
  BN254 pairing        0.0.8  — EIP-197 alt_bn128 pairing check, 1 = product of pairings is 1
  Bonzo LendingPool    0.0.7308459  (proxy)
  Bonzo price adapter  0.0.7308480
  S-Value storage      0xd02cc7a6…
  attack transaction   0.0.995584-1783731093-686041919
                       = EVM 0xd50c55e24eb8483ec55bf74e84fc9853d0f0fe36f64abdb812a2d9afa2a10a60
  committeeHash used   0xd4e6b48aef731cc8cd74b25fbaec267ff8a6269aea1f4be4ee19dda5ecbf3f7f
  committee ID used    2   (only committee 1 was populated on chain)
  signature supplied   [0, 0]          — the G1 point at infinity
  public key resolved  all zeros       — the G2 point at infinity, returned by the lookup
  price written        1 followed by thirty zeros (10^30), for SAUCE/wHBAR (real rate ~0.2)

The verifier's input surface, as described in both post-mortems, is the standard Supra one:

    verify(committeeId, messageHash, signature /* 64 bytes: x,y */, publicKey /* 128 bytes: x0,x1,y0,y1 */)

================================================================================
§2  The two facts the verifier relied on — EIP-197, verbatim
================================================================================

From the EIP-197 specification of the alt_bn128 pairing precompile:

    "If the input is not a valid encoding of points in G1/G2, the call fails."

and, on the identity:

    "The point at infinity is encoded as (0, 0)."

The pairing is bilinear and non-degenerate, so for the identity O of either group:

    e(O, Q) = 1        e(P, O) = 1        e(O, O) = 1

A verifier that checks only "the pairing product equals 1" therefore accepts, with no secret and no
committee involvement, the four zero words of a signature together with the eight zero words of a
public key. This is the whole vulnerability in one line of algebra.

================================================================================
§3  The vulnerable verifier — reconstruction, not source
================================================================================

The post-mortem's description of the missing checks fixes this shape. Read it as pseudocode that
matches the deployed behaviour, not as Supra's file.

    // 1. caller names the committee; nothing constrains the name
    pubkey = committees[committeeId]        // committeeId == 2, committees has only index 1
                                            //   -> missing entry yields 0x00…00, no revert

    // 2. points are used as decoded, without rejecting the identity
    if signature == (0, 0):                 // absent in the deployed verifier
        revert
    if pubkey == (0, 0):                    // absent in the deployed verifier
        revert

    // 3. on-curve and subgroup membership are not established
    //    (both are also absent; a zero key passes neither test if it were present)

    // 4. the pairing check itself — correct, and correctly answered
    ok = precompile_0x08(signature, G2, H(message), pubkey)   // e(sig,G2) * e(-H(m),pk) == 1

    // 5. the boolean is returned as "the committee signed this message"
    return ok                               // with sig = O and pk = O, ok == 1
                                            //   e(G,O) = 1 = e(O,H(m))

Three separate reasons the answer 1 is meaningless here, and the verifier checked none of them:
the key does not exist, the key is the identity, the signature is the identity.

================================================================================
§4  The caller's side — how the forged update reached the lending pool
================================================================================

Restated from the on-chain calldata in the reports; see poc.md for the timeline.

    // the attacker is the caller of the pull-oracle, so the attacker chooses the committeeId
    function updatePrice(
        uint256 committeeId,      // 2
        bytes32 committeeHash,    // 0xd4e6b48a…3f7f
        bytes32 messageHash,      // hash of the price payload below
        bytes   signature,        // 0x00…00 (64 bytes, the point at infinity)
        bytes   pricePayload      // { pair: SAUCE/wHBAR, price: 1e30 }
    )

    // oracle: verifySignature(...) -> true  (see §3)
    // oracle: S-Value storage written with the payload
    // adapter 0.0.7308480: getPrice(SAUCE) -> 1e30, no deviation check, no second source
    // LendingPool 0.0.7308459: collateralValue = amount * 1e30 -> borrow up to LTV

The adapter is the part that turned a cryptographic failure into a solvency failure. It had one
input, it read it, and nothing in it could tell 10^30 from 0.1964.
