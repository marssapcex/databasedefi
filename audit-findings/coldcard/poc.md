Coldcard — how 1,367 BTC was taken without touching a device

**No public exploit code.** Galaxy Research published on-chain clustering; Block published the root-cause
analysis and the entropy ceilings. Neither released a seed-generation tool, and this file does not
contain one. What follows is the method as they describe it, reconstructed.

================================================================================
§1  The search (reconstructed from Block's analysis)
================================================================================

The Yasmarang state is four 32-bit words, seeded from the chip UID and boot-timing registers at first
use and never refreshed. An attacker who can *constrain* those inputs can regenerate streams offline:

    unknown / narrowable        device unique ID (often derivable — it appears in backups, in device
                                fingerprints, in some vendor tooling)
                                timer state at the moment of seed generation (bounded by an approximate
                                first-boot or setup time)
                                the number of PRNG calls made before seed generation (bounded by what
                                the setup flow does)

    given a guess at those      run the same generator, take the same number of words, build the
                                BIP-39 phrase, derive addresses
    compare                     against public chain data — an address with a balance is a hit

Block's estimate of the ceilings: below `2^240.7` and `2^273.3` in the conditional sense, with the
explicit warning that the second figure "is not equivalent to 73-bit cryptographic security" — the
remaining state is correlated timer values, not free entropy. Coinkite's own numbers, which are the ones
to quote: ~**40 bits** effective on Mk2/Mk3, ~**72 bits** on Mk4/Mk5/Q, against a 128-bit design target.
Block published no brute-force benchmark, and none is needed: 40 bits is a laptop-week, amortised
across every device of that model.

================================================================================
§2  How the sweep was found (Galaxy Research, fact)
================================================================================

    wave 1   2026-07-30 01:10 UTC, 41 minutes   1,082.65 BTC from ~1,195 addresses (median 0.270 BTC)
    wave 2   2026-07-31                           76.16 BTC from 1,478 addresses (median 0.010)
    wave 3   2026-08-01                          207.73 BTC from 1,912 addresses (median 0.013)

    total (2026-08-02)                          1,367.05 BTC, ~$88.6M, 4,585 addresses
    update (2026-08-14)                         1,778.84 BTC high-confidence, ~$112.7M, 8,600+ addresses
                                                at least 33 further attacker footprints, unattributed
                                                no confirmed activity after 2026-08-06

The dating is the strongest evidence in the whole case: **not one stolen coin was created before block
674,951** — the block mined when the March 2021 firmware shipped. Galaxy's own caveat, which should be
repeated whenever the number is quoted: this is on-chain clustering, and it has not computationally
confirmed that every address came from weak Coldcard entropy. Wave 1 and 2 share a transaction
fingerprint; wave 3 does not, which may mean a second operator.

Almost all of it is still unspent: 1,366.39 BTC sits on 596 addresses, watched. Spending a vault reveals
its script, so the coins are frozen by the attacker's own caution.

================================================================================
§3  What a holder could have done — and what the PoC-adjacent facts say

    dice            a seed built from ≥50 fair, independent, private rolls is the SHA-256 of the rolls;
                    the device PRNG never enters it. This is the one construction that was immune.
    passphrase      a strong, unique BIP-39 passphrase puts the funded wallet behind a secret the weak
                    seed cannot reach. Coinkite still advises replacing the seed.
    multisig        safe only if the quorum is not entirely affected devices.

And the anti-lesson: **no output test catches this.** A 40-bit seed expands into addresses that are
unique, well-distributed, and indistinguishable from good ones. Every test suite that ran against
Coldcard's seed output for five years passed. Detecting it required reading the *link graph* — asking
whether the RNG object that exists is the one that gets called.
