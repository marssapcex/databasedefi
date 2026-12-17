CryptoJS (Ill Bloom) — the library fix, the wallet fixes, and the phrase that cannot be fixed

================================================================================
1. The library
================================================================================

`crypto-js` 4.0.0 (February 2020) replaced the Multiply-With-Carry generator with the platform's
cryptographic API. Everything below 4.0.0 is covered by GHSA-rg76-677x-56q9 — Critical, **CVSS 9.0** —
published by maintainer Evan Vosberg on 2026-08-05, six years after the fix existed and fifteen days
after the last named wallet shipped its patch.

    -    // 3.1.2-4 … 3.3.0: hand-rolled MWC seeded from Math.random()
    -    var r = (function (m_w) { ... Math.random() ... });
    +    // 4.0.0+: platform CSPRNG
    +    if (typeof crypto !== 'undefined' && crypto.getRandomValues) { ... }
    +    else { /* node: crypto.randomBytes */ }

The advisory's package field lists **every release below 4.0.0**, which is deliberately blunt: 3.2.0 and
3.2.1 were not vulnerable, but the range is the safe way to express "anything in 3.x may or may not be,
depending on which patch level a lockfile resolved to". 3.3.0 restoring the weak code — because the fix
"was considered a breaking change" — is the detail that makes an exact-version allowlist untenable.

================================================================================
2. The application-level fix, per wallet
================================================================================

    NanChat           1.3.0, deployed 2026-06-12, two days after Coinspect's report; ships a migration
                      tool that generates a new seed and moves funds. The only first-party advisory.
    Bexo Wallet       20.1.0 (Coinspect's report; public reporting on 2026-08-06 could not confirm the
                      updated store builds were live)
    Bitcoin Libre     version 4, released 2024-07 — fixed long before anyone knew it mattered
    RRWallet / Milo   discontinued. No fix, no path. Users must migrate with outside tooling.

The engineering fix in every case is the same: stop routing entropy through
`CryptoJS.lib.WordArray.random()`; call the platform CSPRNG directly (`crypto.getRandomValues` in the
browser, `crypto.randomBytes` in Node, the OS API in React Native). The library function is retained for
non-security use, and that is fine — the advisory is explicit that depending on `crypto-js < 4.0.0` is
not exploitable by itself. What is not fine is a mnemonic generated through it.

================================================================================
3. The part that no upgrade touches
================================================================================

    "Updating an affected library or wallet does not strengthen a previously generated secret."
    "Importing the same recovery phrase into an updated software or hardware wallet does not
     remediate the issue."

A phrase generated in 2017 through crypto-js 3.1.3 is a 2^39 secret today, in 2026, on whatever device
it is restored to. Coinspect's migration guidance is the one to follow:

    1. determine **where and when** the phrase was generated — current app version, current library
       version, or a later import into a hardware wallet does not answer this
    2. if the phrase came from an affected version, or its origin is uncertain, treat it as compromised
    3. obtain migration instructions only from the wallet project's verified channels
    4. generate a completely new seed from a confirmed CSPRNG — do not transform, hash, extend or
       re-import the old phrase
    5. verify the new receive address on a trusted display, test small, then move everything on every
       supported chain
    6. update counterparties, recurring payments, allowlists and logins that depend on the old address

And the operational rule that came out of the Tron loss: **a flagged balance is not a protected
balance.** Coinspect identified ~$2.1M at risk on 2026-06-10 and could not reach the owner; it was taken
on 2026-07-04. Disclosure has a clock, and the clock is the attacker's.

================================================================================
4. For projects, the durable lessons
================================================================================

    entropy is a dependency, and it must be audited like one
        not "do we use crypto-js" but "does any code path that produces a secret call a function whose
        implementation we have read". `WordArray.random()` is named like an API and behaved like a toy

    never trust a patch level inside a major version
        3.2.0 fixed it, 3.3.0 un-fixed it. A lockfile that floats within 3.x could have moved a project
        from safe to vulnerable without a single line of its own code changing

    the exploitable set is larger than the victim list
        the third wave — 81 Chinese-mnemonic seeds, $38,563 — is the proof. Assume the attacker
        enumerates every wordlist, entropy size, language and derivation path, and that anything you
        did not count is equally guessable

    cost of the fix vs cost of the delay
        the correct implementation has existed since 2020. The five wallet apps that mattered shipped
        their fixes between 2024-07 and 2026-06 — and the drains started 2026-05-27, three weeks before
        the report that named the library
