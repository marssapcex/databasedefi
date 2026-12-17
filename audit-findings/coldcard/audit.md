Coldcard — the hardware RNG was present in every binary and never called

name  : Coinkite Coldcard Mk2/Mk3/Mk4/Mk5/Q — BIP-39 seed generation — folder coldcard
date  : bug shipped 2021-03-17 (around block 674,951); exploited in three waves 2026-07-30 → 2026-08-01; emergency firmware 2026-07-31
impact: wave 1 (2026-07-30, 41 minutes): 1,082.65 BTC from ~1,195 addresses. wave 2 (07-31): 76.16 BTC / 1,478 addresses. wave 3 (08-01): 207.73 BTC / 1,912 addresses. Galaxy Research's running total 1,367.05 BTC (~$88.6M) across 4,585 addresses; its 2026-08-14 report raises high-confidence losses to 1,778.84 BTC (~$112.7M) across 8,600+ addresses. Nearly all of it still unspent and watched
type  : build/link integration error in the RNG path — a config macro set to 0 plus a guard that tested for the macro's *existence*, so seed generation silently linked MicroPython's Yasmarang toy PRNG instead of the STM32 hardware TRNG
src   : micropython/micropython `extmod/modrandom.c` (Yasmarang, quoted verbatim), switck/libngu — Coinkite's RNG wrapper (post-fix `random_backend.h` and `ngu/random.c` quoted verbatim). The pre-fix guard is documented by Coinkite and Block but its exact text is described, not quoted — see src.md
        fix: firmware 4.2.0 (Mk3), 5.6.0 (Mk4/Mk5), 1.5.0Q; upstream fallback compiled from /dev/null; build-time `nm` symbol check; seeds must be regenerated, not updated (fix.md)

## The bug

Coldcard's board config sets `MICROPY_HW_ENABLE_RNG` to **0** on purpose — Coinkite supplies its own
hardware-TRNG wrapper and does not want MicroPython's. Their wrapper library, libNgU, guarded its
implementation with a check on whether the macro was *defined*:

    #ifndef MICROPY_HW_ENABLE_RNG      // "is the macro absent?" — not "is it enabled?"

`#define MICROPY_HW_ENABLE_RNG 0` passes that test. The build then linked MicroPython's fallback
`rng_get()`, i.e. Yasmarang — a generator written for boards that have no hardware entropy source at
all, seeded once from the chip UID and boot-timing registers and never refreshed.

Nothing failed at runtime. The hardware TRNG was fine, the wrapper was present and correct in every
affected binary, and no test looking at *outputs* could tell the difference: a 40-bit seed still
produces well-distributed, unique-looking addresses. Entropy is a property of the process, and the
process left no trace in the bytes.

## What that costs

    Mk2 / Mk3, firmware 4.0.1 - 4.1.9         ~40 bits effective entropy
    Mk4 / Mk5 / Q                             ~72 bits (a 2022 partial rescue: 32-bit reseed from
                                              the secure elements — Block's warning: "this is not
                                              73-bit cryptographic security", because the rest of the
                                              state is correlated timer values)
    design target, 12-word BIP-39             128 bits

Block puts conditional ceilings below `2^40.7` and `2^73.3`. The same generator also fed paper-wallet
keys, ephemeral seeds, the masks of a random Seed XOR split, and some session keys — the seed was the
loudest victim, not the only one.

## How it was found and taken

Nobody attacked the devices. No device was touched, no firmware was pushed. The attacker reproduces
candidate output streams **offline** — the PRNG's inputs are the device UID, the timer state at
generation and the history of prior RNG calls — derives addresses, compares them against public
blockchain data, and signs. Galaxy Research tied the sweeps to Coldcard by on-chain clustering, and
noted the pattern: **not one stolen coin was created before block 674,951**, the block mined when the
regression shipped.

The wave shapes read like a bot sweeping by balance: wave 1 averaged nearly a full coin per address
(median 0.270 BTC), wave 2 and 3 were dust (medians 0.010 and 0.013) — the same key space, walked in
descending value order.

## Who was safe, and who was told to migrate anyway

    seeds made with ≥50 fair, independent, private dice rolls     safe from this bug alone (the dice
                                                                  hash is the seed; the device
                                                                  generator never enters it)
    seeds with a strong, unique BIP-39 passphrase                 exposure reduced, but Coinkite still
                                                                  recommends replacing the seed
    multisig with a quorum that is not all affected devices       survives
    TAPSIGNER / OPENDIME / SATSCARD                               different codebase, unaffected

And the rule that governs every case in this folder: **updating the firmware does not repair a seed.**
Restoring an old seed on patched hardware preserves the weakness, because the weakness was decided at
generation time.

## Why this case belongs next to the software ones

The marketing claim for a hardware wallet is that key generation happens inside a trusted boundary.
Here the boundary was real and the *call into it* was missing — an eleven-file, sixty-line fix, one
macro, and five years of releases, reviews and reproducible builds that confirmed the RNG object
existed without anyone confirming it was reachable from seed generation. Coinkite's own wording:
reviews "did not verify end-to-end symbol resolution and call reachability".

A backup you never restore is not a backup. An RNG you never call is not entropy.
