Qubic — what is quoted, and what is not

**There is no quotable source here.** The Qubic web wallet ships bundled/minified JavaScript; there is no
public repository containing `seedGen()` in the form SlowMist analysed. Everything below is either
(a) mathematics that follows from the Qubic seed format, or (b) **reconstructed from SlowMist's
postmortem** — function and field names are theirs, the code shape is inferred, and none of it should be
cited as Qubic's source text.

================================================================================
§1  The derivation path (reconstructed — names from SlowMist, code inferred)
================================================================================

    55 lowercase letters                       the account seed, the single secret of a Qubic identity
    seedToBytes(seed)                          letters → bytes, value 0-25 each
    privateKey(seed, 0, K12)                   deterministic: K12 hash, no password, no device key,
                                               no OS randomness, no salt
    SchnorrQ                                   signature scheme over that key

The important property is not the hash. It is that the mapping is **fixed and public**: anyone who has
the 55 letters has the key, and there is nothing else to guess. So "how were the 55 letters chosen"
is not a UI detail — it is the entire security of the account.

    26^55  ≈  2^258.5            nominal space of 55 lowercase letters
    2^64   (and much less)       what the generator behind them actually offered

================================================================================
§2  The generator (described — V8's `Math.random`, as SlowMist characterises it)
================================================================================

SlowMist's account of the path the wallet used:

    - `Math.random()` is not a CSPRNG. In V8 it is `xorshift128+`, with a 128-bit state.
    - That state is seeded from a **single 64-bit** OS entropy value, expanded through
      `MurmurHash3(seed)` and `MurmurHash3(~seed)`.
    - Per call the output is bounded by the state, so at most `2^64` distinct outcomes exist for a
      given call — and once the state is *observed*, one outcome.

Nothing in the wallet mixed in a password, a device key, or any second source. `seedGen()` consumed 55
consecutive values from that stream when a vault or account was created.

================================================================================
§3  The leak (described — Qubic request header, `dejaVu` field)
================================================================================

    header length            8 bytes
    dejaVu                   4 bytes, little-endian, inside that header
    written by               `randomizeDejaVu()`
    cadence                  every 2 s on tick requests, every 30 s on balance requests
    transport                wallet → wss://webbridge.qubic.li (TLS terminates at the bridge)
                             bridge → peer: raw Qubic packets over **plaintext TCP, port 21841**

So each `dejaVu` is a truncated sample of the same stream that produced the seeds, and it is delivered
to a remote party — the bridge, the peer, or anything on the link between them. This is the step that
turns "a weak PRNG" into "a remotely exploitable key-recovery oracle":

    seed generation and protocol nonces shared one generator
    the protocol half of that generator was broadcast in the clear

================================================================================
§4  The observation channel that closes the loop (described)
================================================================================

`REQUEST_ENTITY` (a balance request) carries the **public key** of the identity being queried. That is
an offline oracle: for any candidate seed, derive the key and compare — no transaction, no signature, no
fee, no trace. The attacker never needs to touch a wallet to know whether it is his.

================================================================================
§5  What we deliberately did not write

    - no invented `seedGen()` body — the exact expression `Math.floor(random * 26)` is SlowMist's
      description of the rule, and is quoted as such in poc.md, not presented as source
    - no invented wallet bundle paths or versions beyond the ones Qubic published (4.26.4, and the
      device/time conditions for affected seeds)
    - no claim about how many `dejaVu` samples an attacker needs *in the wild*. Six is the PoC's
      result under ideal alignment; real success depends on bridge trust boundaries, continuity of the
      call cadence, and whether other `Math.random()` consumers interleave with it — SlowMist says the
      same
