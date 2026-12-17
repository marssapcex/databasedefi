CryptoJS — the weak random, verbatim, and when it appeared and disappeared

Quoted unmodified from brix/crypto-js, commit `ff1f0032ff58aedfcc44eb6aa7b2c78207a98009`
("Implement a secure random as suggested by @KenanSulayman in issue #7", 2014-06-19), `src/core.js`.

================================================================================
§1  WordArray.random() — before and after the 2014 commit
================================================================================

Before (3.1.1 and earlier):

    random: function (nBytes) {
        var words = [];
        for (var i = 0; i < nBytes; i += 4) {
            words.push((Math.random() * 0x100000000) | 0);
        }
        return new WordArray.init(words, nBytes);
    }

After — the commit that was supposed to make it secure:

    random: function (nBytes) {
        var words = [];

        var r = (function (m_w) {
            var m_w = m_w;
            var m_z = 0x3ade68b1;
            var mask = 0xffffffff;

            return function () {
                m_z = (0x9069 * (m_z & 0xFFFF) + (m_z >> 0x10)) & mask;
                m_w = (0x4650 * (m_w & 0xFFFF) + (m_w >> 0x10)) & mask;
                var result = ((m_z << 0x10) + m_w) & mask;
                result /= 0x100000000;
                result += 0.5;
                return result * (Math.random() > .5 ? 1 : -1);
            }
        });

        for (var i = 0, rcache; i < nBytes; i += 4) {
            var _r = r((rcache || Math.random()) * 0x100000000);

            rcache = _r() * 0x3ade67b7;
            words.push((_r() * 0x100000000) | 0);
        }

        return new WordArray.init(words, nBytes);
    }

The change is worse than the code it replaced, in an instructive way. It added a Multiply-With-Carry
generator — Marsaglia's construction, the `0x9069` / `0x4650` constants — seeded from `Math.random()`
and then **re-seeded from `Math.random()` on every iteration**, with the sign of each word decided by
another `Math.random() > .5`. The apparent aim was to hide the plain `Math.random()` dependency; the
effect was to wrap a 53-bit float source in a deterministic recurrence whose state is small enough to
enumerate, and to keep the same non-cryptographic source underneath.

Coinspect's measured reduction: a 128-bit request yields roughly **2^39** distinguishable outputs, a
256-bit request roughly **2^47** — enumerable on commodity hardware, which is exactly what happened to
every BIP-39 phrase generated through this function.

================================================================================
§2  The version history that made it worse
================================================================================

    3.1.2 - 3.1.x        weak MWC generator introduced (this commit)
    3.2.0, 3.2.1         switched to the platform's native cryptographic randomness
    3.3.0                weak generator restored, because the fix "was considered a breaking change"
    4.0.0 (2020-02)      native CSPRNG, permanently

So `crypto-js < 4.0.0` is not a monotonic risk: 3.2.x is safe, 3.3.0 is not, and a 3.2 → 3.3 upgrade
*reintroduces* the vulnerability. That is the shape of the advisory (GHSA-rg76-677x-56q9, Critical,
CVSS 9.0): the package field lists every release below 4.0.0, and the practical advice is not "avoid one
version" but "audit whether this function produced any secret you still rely on".

================================================================================
§3  How it reached wallets

The library is generic — `WordArray.random()` is just "give me random bytes" to most callers. The
documented entry point into wallet software is `ferrumnet/bip39`, a React Native fork of the `bip39`
package that replaced upstream's secure entropy source with CryptoJS. Any app that used that fork to
build a mnemonic inherited the 2^39 space, with the mnemonic — and therefore the seed — looking perfectly
normal.

An application is affected only if it used this function for security-sensitive values. Merely depending
on `crypto-js < 4.0.0` is not exploitable on its own, and several of the five wallets Coinspect named
were confirmed by their own maintainers (NanChat) rather than inferred.

================================================================================
§4  The fix, such as it is

    4.0.0 +        WordArray.random() draws from `crypto.getRandomValues` / Node's `crypto.randomBytes`.

and the part that no library upgrade can do: a phrase already generated through 3.x stays a 2^39
secret. Coinspect's guidance and the maintainer's advisory agree — create a new phrase from a confirmed
secure source, do not transform, hash, extend or re-import the old one, and treat the old addresses as
burned.
