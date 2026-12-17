Qubic — a seed built from the same random stream the network could see

name  : Qubic web wallet / iOS app — seed generation — folder qubic
date  : drained 2026-10-17 23:42 UTC → 2026-10-18 01:26 UTC (104 minutes); chain halted at tick 85,371,949; wallet 4.26.4 released 2026-10-19
impact: 1,404 wallets drained of ~2.94 trillion QU (~$1.3-1.4M). 87.1% (~2.56T QU) never left the network and sits frozen on eight attacker wallets; 12.9% (~379.04B QU) reached MEXC, whose account was frozen ~01:52 UTC and the funds returned. The whole layer 1 was halted — no transactions — while the operators decided what to do next
type  : non-cryptographic PRNG for key material, compounded by reusing the *same* stream for a protocol header field that peers receive in plaintext. Recovering the generator state from six observations recovers every seed it produced
src   : reconstructed from SlowMist's postmortem — the wallet's JavaScript is shipped minified and no source repository with `seedGen()` is public. The named symbols (`seedGen`, `randomizeDejaVu`, `seedToBytes`, `privateKey(seed, 0, K12)`, `QubicConnector`) are theirs, not ours. See src.md for what is quoted vs described
        fix: Qubic web wallet 4.26.4 — `Math.random()` replaced by `crypto.getRandomValues()`; plus a network halt, an escrow recovery vote and a full cluster scan for weak seeds (fix.md)

## What broke

The wallet turned a 55-letter account seed into a private key with a fixed, public derivation
(`seedToBytes` maps letters to 0-25, K12 hashes, SchnorrQ signs) and **no user password, device key or
extra randomness mixed in**. A seed is not a password here; it *is* the key. So the only defence is
that the 55 letters must be unguessable.

They were generated with `Math.random()`.

Nominal entropy of 55 lowercase letters is `26^55 ≈ 2^258`. Actual entropy of V8's generator, in the
path the wallet used, is bounded by its state: `xorshift128+`, seeded from a **single 64-bit** OS value
through `MurmurHash3(seed)` / `MurmurHash3(~seed)`. SlowMist's figure: at most `2^64` outcomes for a
given call, and far fewer than that once the state is pinned by observation.

## What made it worse than an ordinary weak PRNG

The same stream produced a second value: `dejaVu`, a 4-byte field inside the 8-byte Qubic request
header, rewritten by `randomizeDejaVu()` every 2 seconds on tick requests and every 30 seconds on
balance requests.

The wallet talks to `wss://webbridge.qubic.li`. After TLS terminates, the bridge forwards raw Qubic
packets over **plaintext TCP on port 21841** to a peer. So the `dejaVu` bytes are visible to the
bridge, to the peer, and to anyone on that link — and each one is a truncated output of the same
generator that produced the seeds.

Six consecutive `dejaVu` values pin the 128-bit state of `xorshift128+`. SlowMist encoded the interval
constraints and the state transition equations into Z3 and solved it in **~15 ms** (sample collection
excluded). From a recovered state the attacker walks the stream forward to seeds created after the
observation, or backward for seeds created before.

## Why it turned into a sweep, and not a targeted theft

Verification is free and public. A balance request (`REQUEST_ENTITY`) carries the user's **public key**,
so a candidate seed can be checked offline: derive the key, compare. No failed transaction, no nonce,
no on-chain trace until the actual transfer.

So the attack is: collect six samples, solve for state, enumerate candidate seeds, keep the ones whose
public key appears in observed traffic, sign, sweep. That is what ran for 104 minutes across 1,404
identities.

## The response

    containment        Computors voted a protective halt at tick 85,371,949. Because Qubic's ledger
                       stops, the drained QU on eight attacker wallets (~2.56T, 87.1%) could not move
    4.26.4 (Oct 19)    seed generation now uses `crypto.getRandomValues()`; no new weak seeds
    cluster scan       developers reproduced the attack and scanned the whole network: every affected
                       seed, plus a few hundred weak identities the attacker had not touched yet —
                       frozen before anyone emptied them, ~10 hours after the drain
    recovery           a quorum decision between resuming in a recovered state (attacker balances →
                       escrow identity → verified claims) and resuming as-is; escrow movements public
    user advice        any wallet created on the affected paths is insecure **even if untouched** —
                       create a new seed on 4.26.4 and move the funds

Affected generation paths: any browser on iPhone/iPad before 2026-10-18, Safari on macOS before the
same date, and the Qubic iOS app before July 2025. Android wallets were checked and are not affected.

## Three lessons worth keeping

  **A PRNG's entropy is the state, not the output format.** 55 letters looked like 258 bits and were
  worth at most 64, because the generator behind them never held more than that.

  **Key material must not share a stream with anything an observer sees.** The seed generator was fine
  in the sense that mattered least (it produced plausible letters) and catastrophic in the sense that
  mattered most (its state leaked through a header field a remote party receives). This is the same
  trust-boundary error as a pool trusting a rate it let an attacker move.

  **Fixing generation does not fix keys.** Every seed made before 4.26.4 stays weak forever; the only
  remedy is a new seed and a migration, which is exactly what every case in this folder has had to say.
