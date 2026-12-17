Qubic — the recovery PoC, and the 104 minutes it enabled

**No public exploit repository exists.** SlowMist published a postmortem describing a locally reproduced
Z3 model; the code is not on GitHub. Everything below is reconstructed from that write-up. Treat the
numbers as SlowMist's, and the code shape as ours.

================================================================================
§1  The observation stage (described)
================================================================================

    1. sit on the path between the wallet and its peer: the bridge at wss://webbridge.qubic.li
       terminates TLS and forwards raw Qubic packets over plaintext TCP on port 21841 — the bridge
       itself, the peer, or anything on that link sees the same bytes
    2. record the 4-byte little-endian `dejaVu` field from consecutive request headers. The wallet
       rewrites it every 2 s on tick requests and every 30 s on balance requests
    3. keep the cadence and alignment straight — this is what limits the attack in practice

Each sample is `Math.floor(random * 2^32)`-shaped: a truncated output of `xorshift128+`. Truncation is
what the solver has to absorb.

================================================================================
§2  The solver (reconstructed)
================================================================================

    variables     the 128-bit xorshift128+ state (two 64-bit words)
    constraints   for each observed dejaVu value d_i:
                      next_state = shift(state)
                      d_i        = truncate_to_32_bits(output(next_state))
                  plus the ordering/interval constraints implied by the call cadence
    solver        Z3

SlowMist's reported results:

    4 or 5 consecutive samples   several state models satisfy the constraints — underdetermined
    6 consecutive samples        a unique 128-bit state
    solve time                   ~15 ms (excluding sampling and offset handling)

With the state in hand the generator is no longer random at all: it is a counter. Walk it forward to the
55 values that `seedGen()` will consume for a vault created after the observation; walk it backward for
seeds created before.

================================================================================
§3  Candidate verification (the part that makes it a sweep)
================================================================================

    candidate seed  →  `seedToBytes`  →  `privateKey(seed, 0, K12)`  →  public key
    compare against the public keys carried in observed `REQUEST_ENTITY` (balance) requests

No transaction is needed to test a guess, so there is nothing to see on chain until the attacker is
already correct. That is why 1,404 wallets could be checked and drained in 104 minutes rather than
probed one at a time.

The mapping rule SlowMist gives for the seed characters — *"the same `Math.floor(random * 26)` rule as
the wallet"* — is quoted as their description; we have not seen the bundle.

================================================================================
§4  The drain, as it happened (fact, not reconstruction)
================================================================================

    window          2026-10-17 23:42 UTC → 2026-10-18 01:26 UTC  (104 minutes)
    wallets         1,404
    amount          ~2.94 trillion QU, ~$1.3-1.4M
    destination     a handful of collector wallets; eight attacker-controlled wallets held the bulk
    split           87.1% (~2.56T QU) never left the network — frozen by the halt at tick 85,371,949
                    12.9% (~379.04B QU) → one MEXC deposit address in two transactions;
                    MEXC froze the account ~01:52 UTC (~1h after deposit) and later returned the funds
    response        developers reproduced the attack, then scanned the network: every affected seed
                    plus a few hundred weak identities not yet touched, frozen ~10 hours in

================================================================================
§5  What the PoC does and does not prove

  proves     the information-theoretic path: truncated observations → state → predicted seeds →
             derived keys consistent with published public keys. Locally, on a single machine.

  does not   give a success rate. SlowMist is explicit that real exploitation depends on the bridge/peer
             trust boundary, on the continuity and alignment of `dejaVu` calls, and on whether other
             `Math.random()` consumers interleave with the header writes.

The incident is the proof of the rest: someone had all three conditions.
