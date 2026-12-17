Cetus — the one-character fix, the fix before it that was wrong, and the invariant that states both

The patch history here is unusually instructive: the library was fixed twice within a day, the first fix was
incomplete by exactly one input value, and the property that separates the two is a one-line assertion that a
prover can check over all `u256`. §1 is the deployed sequence, §2 the counterexample that shows why PR #6 failed,
§3 the formal rule and what it says about "narrowing" a bug, §4 what the correct guard looks like in three
equivalent forms, §5 the operational response and where the money went, §6 what a team should take from it.

================================================================================
§1  What was changed, and when
================================================================================

    2025-05-22  PR #6 — `let mask = 1 << 192;` replaces `let mask = 0xffffffffffffffff << 192;`,
                comparison stays `n > mask`
    2025-05-22  PR #7 — comparison becomes `n >= mask`; `sui/Move.toml` bumps `IntegerMate` 1.1.1 → 1.1.2
                and republishes at a new package address (`0x991a8ab5…`); merge `06660f70`
    same day    Cetus's own `cetus_clmm::clmm_math::get_delta_a` gains three layers it did not have:
                `abort EMULTIPLICATION_OVERFLOW` on the flag, an `assert!(quotient <= u64::max)` before the
                cast, and a zero-input early return (src.md §3(a), post-incident source)

The package-address change is the part that is easy to miss. `integer-mate` is a Move *package* published on
chain; a fix means a new version at a new address, and every dependent package has to be upgraded to point at it.
That is why a one-character change is not a one-character deployment.

================================================================================
§2  Why PR #6 was not enough
================================================================================

PR #6 fixed the mask and left the comparison. The pair `mask = 2^192`, `n > mask` rejects `n > 2^192` and accepts
`n = 2^192`. And:

    n      = 2^192
    n << 64 = 2^256  ≡ 0        (u256 wrap-around, no abort)

So the function returns `(0, false)` — "no overflow, here is your numerator" — for a numerator of zero, which is
precisely the wrong answer that made the exploit work. The interval of exploitable inputs went from

    [2^192, 2^256 − 2^192 − 1]        (pre-fix: essentially everything that truncates)

to

    {2^192}                            (PR #6: exactly one value)

A single point is not a safe residual. In `get_delta_a`, a zero numerator divided by the denominator gives 0, and
`round_up` turns that into a charge of 1 — the same outcome as the exploit, for a position whose liquidity the
attacker chooses through the other input. Whether that specific value is reachable for a given pool is a question
about `L × Δ` being exactly `2^192`; `Δ` is tick-determined and `L` is attacker-chosen, and a 79-bit quantity times
a 113-bit quantity hits an exact target often enough that relying on "nobody will land on it" is not a security
argument.

PR #7 changed one character and closed it. There is no smaller diff in this corpus and no better illustration that
a fix must be checked against its own intent rather than committed when the tests pass: the existing tests were
`div_round(1, 1, true)` and `1000u256 + 1000u256`, neither of which touches the guard.

================================================================================
§3  The rule that states it
================================================================================

Certora published a Sui Prover rule for exactly this bug, and its shape is the one I would copy into any Move
codebase with a shift helper. The property:

    if checked_shlw(n) reports no overflow, then shifting its result back by 64 must return n

which is the definition of "no bits were lost". Certora's rule, as published (their run, their prover):

    public fun p1_shlw_first_patch(n: u256) {
        let (r, overflow) = shlw_versions::checked_shlw_first_patch(n);
        if (!overflow) {
            cvlm_assert_msg((r >> 64) == n, b"bits lost with no overflow flag");
        };
    }

Their result is the same story PR #7 tells, in reverse: the rule is violated on the original version and on the
first patch, and verified on the final version; on the first patch the counterexample is `n = 2^192`, and excluding
that value makes the rule pass — i.e. the residual hole is one point. This is what "narrowed" looks like when it is
stated as a property instead of a diff review: not "better", just provably one value away from correct.

Why the property and not the mask: the mask is an implementation, the round-trip is the specification. A reviewer
who reads `if (n > mask)` has to reason about the width of `0xffffffffffffffff`; a reviewer who reads
`(r >> 64) == n` knows immediately what is being claimed.

================================================================================
§4  The correct guard, three equivalent forms
================================================================================

    // (a) threshold, the shipped fix
    public fun checked_shlw(n: u256): (u256, bool) {
        let mask = 1 << 192;
        if (n >= mask) { (0, true) } else { ((n << 64), false) }
    }

    // (b) mask and test the low bits
    public fun checked_shlw(n: u256): (u256, bool) {
        let mask = 0xffffffffffffffffffffffffffffffffffffffffffffffff;
        if ((n & mask) != n) { (0, true) } else { ((n << 64), false) }
    }

    // (c) round-trip, the specification
    public fun checked_shlw(n: u256): (u256, bool) {
        let shifted = n << 64;
        if ((shifted >> 64) != n) { (0, true) } else { (shifted, false) }
    }

(a) and (b) are the same predicate written two ways; (c) is the property from §3 evaluated at runtime, and it is
the only one that stays correct if the shift width ever changes from 64. It costs one extra shift and one compare.

Three further lessons from the consumer side (src.md §3(a), all present in the post-incident source):

  1. **Abort on the flag, do not hope.** `if (overflowing) { abort EMULTIPLICATION_OVERFLOW }` — the pre-fix code
     read the flag and continued.
  2. **Check the cast.** `(quotient as u64)` truncates in Move; the hardened source asserts the bound first.
     A `u256` result that has been divided back down to a plausible range is not automatically a `u64`.
  3. **Guard the degenerate inputs.** `sqrt_price_diff == 0 || liquidity == 0` returns early. Zero is where
     truncating arithmetic and division collide, and it is cheap to exclude.

================================================================================
§5  The response, and where the money is
================================================================================

    10:30:50 UTC 2025-05-22   first exploit transaction
    10:40:00                  monitoring detects abnormal activity
    10:53:00                  Cetus identifies the source, alerts the ecosystem
    10:57:47                  core CLMM pools disabled — extraction stops at ~$223M
    12:50:00                  Sui validators begin voting to refuse service to attacker addresses; ~$162M
                              frozen once the vote exceeds 33% of stake
    2025-05-29                governance vote concludes: 90.9% of stake yes, 1.5% abstain, 7.2% not voting;
                              frozen funds move to a multisig trust (Cetus, OtterSec, Sui Foundation)
    2025-05-30                upgraded CLMM restarts; recovery via the frozen funds, Cetus treasury, and an
                              emergency loan from the Sui Foundation; a compensation contract goes to audit

Of the ~$223M, ~$162M never left Sui and was returned. The remainder (~$60M) had been bridged to Ethereum before
the freeze and was covered by treasury + loan rather than recovered on-chain.

Two things to say plainly about the freeze. It preserved the majority of user funds, which is the outcome users
care about. It also demonstrated that a supermajority of stake can make balances at chosen addresses unspendable,
and that the precedent now exists — the argument for it is this recovery, and the argument against it is the next
recovery, which will not necessarily be for a victim. Both belong in the record; the code fix is in §4, and no code
fix touches that question.

================================================================================
§6  What to take out of it
================================================================================

For the library, not the pool. The bug was one comparison in a shared dependency, and every pool that imported it
was exposed. The remediation was a package version bump and a migration for every consumer — which is the real cost
of shared math: it amortises the bug as well as the code.

For ports. The 2023 Aptos audit found this class and its remediation was to introduce `checked_shlw`; the 2024 port
rewrote the function and inverted the threshold. A port is a rewrite with a diff that looks reassuringly small, and
the tests that come with a port are usually the tests from before. When behaviour must be preserved across
languages, the artefact to preserve is the *property* — `(r >> 64) == n` — not the function name.

For audits. Three audit engagements (OtterSec and MoveBit on the Sui version, Zellic weeks before) and a prior
finding on the same path in the other dialect did not stop it. The scoping explanation is plausible: the library is
a dependency, and a finding that named the function made the function look reviewed. When a library function is
the remediation for an earlier finding, it deserves more scrutiny than the code around it, not less — and a
one-line property test over all `u256` inputs costs less than the meeting that decided it was out of scope.
