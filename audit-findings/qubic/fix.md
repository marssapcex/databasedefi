Qubic — the two-line patch, and the four things it cannot fix

================================================================================
1. The generation fix (web wallet 4.26.4, released 2026-10-19)
================================================================================

Qubic's own description of the change: version 4.26.4's code "replaces JavaScript's `Math.random()`
function with `crypto.getRandomValues()`, an interface built to produce cryptographically strong random
values." That is the whole code fix, and it is correct as far as it goes:

    -    const seed = Array.from({ length: 55 }, () => ALPHABET[Math.floor(Math.random() * 26)]).join("");
    +    const bytes = new Uint8Array(55);
    +    crypto.getRandomValues(bytes);                     // full-entropy source
    +    const seed = Array.from(bytes, b => ALPHABET[b % 26]).join("");

(the shape above is reconstructed from the description — the bundle is minified and no source is
public. Two details matter and are not cosmetic: draw from `crypto.getRandomValues`, and avoid modulo
bias by rejection-sampling the alphabet rather than `% 26`, or by drawing enough bytes and discarding
out-of-range values.)

================================================================================
2. What no patch can fix
================================================================================

Every seed generated on the affected paths is **still weak**, and the affected paths are wide:

    any browser on iPhone / iPad            before 2026-10-18
    Safari on macOS                         before 2026-10-18
    the Qubic iOS app                       before July 2025
    Android app                             checked, not affected

Qubic's instruction is unambiguous: if you created a web wallet before 4.26.4, "treat it as insecure,
even if your funds were never touched." Update, create a **new** wallet with a fresh seed, move the
funds. There is nothing to rotate, because the seed is not a credential stored somewhere — it *is* the
private key, derived by a public function with no salt and no password.

================================================================================
3. Containment: the halt, the freeze, the vote
================================================================================

    halt            Computors coordinated a protective halt at tick 85,371,949. With the ledger
                    stopped, the ~2.56T QU (87.1%) sitting on eight attacker wallets could not move
    exchanges       MEXC froze the receiving account ~01:52 UTC (~1h after the deposit) and has since
                    returned the frozen funds to Qubic; MEXC and XT suspended QU deposits/withdrawals
    cluster scan    developers reproduced the attack, then scanned the whole network: they found every
                    affected seed plus a few hundred weak identities the attacker had not touched, and
                    froze those too — ~10 hours after the drain
    restitution     a Computor-quorum decision, not a team decision. Two published options:
                      (a) resume in a recovered state — attacker balances move to a recovery identity
                          controlled by core developers, then to users through a verified claims process
                      (b) resume as-is — the attacker keeps the drained QU
                    Under (a): drained QU from listed attacker identities plus at-risk identities move to
                    a secured escrow identity, affected identities are frozen protectively, open QX
                    orders on them are cancelled, and every escrow movement is public on chain

Freezing is not returning, and Qubic says so: no restitution mechanism had been approved and no tokens
had gone back to victims at the time of writing.

================================================================================
4. What the fix should have been, in the general case
================================================================================

    one CSPRNG, used for keys only
        never let the generator that makes key material also produce values that leave the device.
        `dejaVu` and the seed came from the same stream; that is what turned a weak PRNG into a remote
        key-recovery oracle

    no protocol field may leak generator output
        a request header is a public channel. Anything written into it must come from a generator that
        has nothing to do with secrets — or, better, be a counter, a timestamp or a random value drawn
        from an independent source

    seed ≠ output of a PRNG
        a 55-character seed deserves at least 128 bits of *state* behind it, mixed with device- or
        user-supplied entropy (a passphrase, a device key, an OS CSPRNG) so that a single generator
        failure is not a total loss

    key derivation with a salt
        `privateKey(seed, 0, K12)` being a fixed, unsalted function means a recovered seed is instantly
        a recovered key with no work factor to slow the attacker down

================================================================================
5. The meta-lesson, which is the one worth carrying

Qubic's consensus was not broken, its cryptography was not broken, and its signatures were not forged.
Every transfer was an ordinary signed transaction by a key that was, technically, correct. The failure
was that the wallet asked a general-purpose function for a number and treated the width of the *output*
(55 letters, 258 bits) as the width of the *secret* (64 bits, then observed to zero). That confusion —
format mistaken for entropy — is the same one behind Coldcard, Profanity and CryptoJS, and it survives
every audit that only looks at how the key is stored.
