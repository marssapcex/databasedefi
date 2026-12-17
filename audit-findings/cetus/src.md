Cetus — the guard, the consumer, and the two fixes, with provenance stated line by line

Provenance, and the one gap in it.

  primary (fetched from GitHub, verbatim):
    `CetusProtocol/integer-mate`, `sui/sources/math_u256.move` at `4d3200b6603c00fed885b6356a0426b282654dd2`
    and at `585f17eb3085c283e06ca229c6b6fc4fc2939e57` — §1
    `CetusProtocol/integer-mate`, PR #6 and PR #7 (`06660f704c4ac1d443ab62346a46b5b60d49df33`) diffs — §4
    `CetusProtocol/cetus-contracts`, `packages/cetus_clmm/sources/math/clmm_math.move` at `main` — §3(a), the
    post-incident source

  secondary (quoted by a third party, not fetched from the pre-incident tree):
    the pre-fix `get_delta_a` body — §3(b), as reproduced by Dedaub and SlowMist

The reason for the split: `CetusProtocol/cetus-contracts`' history for `clmm_math.move` begins on 2025-09-12
("upload cetus clmm package source code") — four months *after* the exploit — and the earlier repository layout is
not public. The deployed bytecode is on Sui mainnet, not on GitHub, and this workspace has no Sui RPC access. So the
guard (§1) and the fixes (§4) are quoted from source; the consumer is quoted from the post-incident source plus the
analysts' reproduction, and marked as such wherever it appears.

================================================================================
§1  The guard, pre-fix — verbatim
================================================================================

`integer-mate/sui/sources/math_u256.move` at `4d3200b6`, the whole module, 49 lines:

    module integer_mate::math_u256 {
        const MAX_U256: u256 = 0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff;

        public fun div_mod(num: u256, denom: u256): (u256, u256) {
            let p = num / denom;
            let r: u256 = num - (p * denom);
            (p, r)
        }

        public fun shlw(n: u256): u256 {
            n << 64
        }

        public fun shrw(n: u256): u256 {
            n >> 64
        }

        public fun checked_shlw(n: u256): (u256, bool) {
            let mask = 0xffffffffffffffff << 192;
            if (n > mask) {
                (0, true)
            } else {
                ((n << 64), false)
            }
        }

        public fun div_round(num: u256, denom: u256, round_up: bool): u256 {
            let p = num / denom;
            if (round_up && ((p * denom) != num)) {
                p + 1
            } else {
                p
            }
        }

        public fun add_check(num1: u256, num2: u256): bool {
            (MAX_U256 - num1 >= num2)
        }

        #[test]
        fun test_div_round() {
            div_round(1, 1, true);
        }

        #[test]
        fun test_add() {
            1000u256 + 1000u256;
        }
    }

A later pre-fix state, `585f17eb`, is the same function with the constants replaced by `MASK_U128` / `MASK_U64` and
the two tests dropped — the mask and the comparison are unchanged:

    const MASK_U128: u256 = 0x00000000000000000000000000000000ffffffffffffffffffffffffffffffff;
    const MASK_U64: u256  = 0x000000000000000000000000000000000000000000000000ffffffffffffffff;
    ...
    public fun checked_shlw(n: u256): (u256, bool) {
        let mask = 0xffffffffffffffff << 192;
        if (n > mask) {
            (0, true)
        } else {
            ((n << 64), false)
        }
    }

What `0xffffffffffffffff << 192` actually is: the literal is 64 bits wide (`2⁶⁴ − 1`), shifted into bits 192–255,
so the u256 value is `2²⁵⁶ − 2¹⁹²`. In decimal that is

    115,792,089,237,316,195,423,570,985,008,687,907,853,269,984,665,640,564,039,457,584,007,913,129,639,936

minus

    6,277,101,735,386,680,763,835,789,423,207,666,416,102,355,444,464,034,512,896

The intended guard is a *lower* bound: the shift is safe iff `n < 2¹⁹²`. The written guard is an *upper* bound near
the top of the word: it rejects only `n > 2²⁵⁶ − 2¹⁹²`. Between `2¹⁹²` and `2²⁵⁶ − 2¹⁹² − 1` — almost the entire
space where the shift is unsafe — the function answers `false` (no overflow) and returns the truncated value.

Note also the shape of the return: `checked_shlw` returns `(0, true)` on the branch it *believes* is overflow. The
caller is expected to check the flag. §3 shows what the caller did with it.

================================================================================
§2  Where the guard came from — the Aptos audit, and the port
================================================================================

The library has an `aptos/` sibling with the same module (`aptos/sources/math_u256.move`; both PR #6 and PR #7
patch it with the same two characters). The historical sequence, as reported:

  - **2023, Aptos version, OtterSec audit.** The numerator was not validated before an unchecked wide shift, so
    non-zero bytes could be dropped and the computed value could be wrong. OtterSec's recommendation, in the
    wording reproduced by Dedaub's write-up: "The numberator value is not validated before running `u256::shlw` on
    it. As a result, the non-zero bytes might be removed, which leads to an incorrect calculation of the value."
    Recommended remediation: use `checked_shlw` and detect overflow. Applied.
  - **Port to Sui.** Sui has native `u256`, so the hand-rolled wide-integer arithmetic was simplified — and
    `checked_shlw` was rewritten, with the mask above.
  - **Sui audits** (OtterSec, MoveBit) did not flag it; **Zellic**, April 2025, informational only.

The name `checked_shlw` travelled across the port intact, which is exactly why reviewers had a reason to trust it:
the function is the 2023 remediation, and it reads like the 2023 remediation. Only the constant is wrong.

Cetus's public explanation is that the bug sits in the open-source `integer-mate` dependency, which auditors may
have treated as out of scope (or as already reviewed). That is plausible and consistent with the availability of
the library as a separate package with its own published address (§4) — a shared dependency, not a contract-local
helper.

================================================================================
§3  The consumer
================================================================================

(a) **Post-incident source, verbatim** — `cetus-contracts`, `packages/cetus_clmm/sources/math/clmm_math.move`,
commit `a477627b92` (2025-09-12 upload) / `main`. Imports first, because they show the dependency:

    use integer_mate::full_math_u128;
    use integer_mate::full_math_u64;
    use integer_mate::math_u128;
    use integer_mate::math_u256;

and the function:

    public fun get_delta_a(
        sqrt_price_0: u128,
        sqrt_price_1: u128,
        liquidity: u128,
        round_up: bool,
    ): u64 {
        let sqrt_price_diff = if (sqrt_price_0 > sqrt_price_1) {
            sqrt_price_0 - sqrt_price_1
        } else {
            sqrt_price_1 - sqrt_price_0
        };
        if (sqrt_price_diff == 0 || liquidity == 0) {
            return 0
        };

        let (numberator, overflowing) = math_u256::checked_shlw(
            full_math_u128::full_mul(liquidity, sqrt_price_diff),
        );
        if (overflowing) {
            abort EMULTIPLICATION_OVERFLOW
        };
        let denominator = full_math_u128::full_mul(sqrt_price_0, sqrt_price_1);
        let quotient = math_u256::div_round(numberator, denominator, round_up);
        assert!(quotient <= std::u64::max_value!() as u256, EAMOUNT_CAST_TO_U64_OVERFLOW);
        (quotient as u64)
    }

Three hardening layers are visible and were not all present before the incident: `abort EMULTIPLICATION_OVERFLOW`
on the flag, the `quotient <= u64::max` assertion before the cast, and the zero-input early return.

(b) **Pre-fix shape, secondary** — as reproduced by Dedaub and SlowMist, the call was the same two lines without
those layers:

    let (numberator, overflowing) = math_u256::checked_shlw(
        full_math_u128::full_mul(liquidity, sqrt_price_diff)
    );
    let denominator = full_math_u128::full_mul(sqrt_price_0, sqrt_price_1);
    let quotient = math_u256::div_round(numberator, denominator, round_up);
    (quotient as u64)

Read that against §1 and the failure is complete: the flag comes back `false` for a value that will truncate, and
`(quotient as u64)` is a Move cast — truncating, not checked. The single guard is the broken one, and there is no
second line of defence between it and the pool's accounting.

================================================================================
§4  The two fixes, verbatim hunks
================================================================================

**PR #6** ("Fix checked_shlw"): the mask, and only the mask.

    --- a/aptos/sources/math_u256.move
    +++ b/aptos/sources/math_u256.move
         public fun checked_shlw(n: u256): (u256, bool) {
    -        let mask = 0xffffffffffffffff << 192;
    +        let mask = 1 << 192;
             if (n > mask) {
                 (0, true)
             } else {
                 ((n << 64), false)
             }

**PR #7**, merge `06660f704c4ac1d443ab62346a46b5b60d49df33`, message "Merge pull request #7 from
CetusProtocol/fix-checked_shlw" / "Fix checked_shlw": the comparison, one character.

    --- a/sui/sources/math_u256.move        (and the aptos sibling identically)
    +++ b/sui/sources/math_u256.move
         public fun checked_shlw(n: u256): (u256, bool) {
             let mask = 1 << 192;
    -        if (n > mask) {
    +        if (n >= mask) {
                 (0, true)
             } else {
                 ((n << 64), false)
             }

    --- a/sui/Move.toml
    +++ b/sui/Move.toml
     name = "IntegerMate"
    -version = "1.1.1"
    -published-at = "0xdd45037f3f99cb2e43b94599777c50db5f8c44b6657ed1d2f9b227115d29edef"
    +version = "1.1.2"
    +published-at = "0x991a8ab5ccc7af04c5d1327aaff520a074e1444bf7fcde2fcfcb0ad58b9c2af4"

The two published addresses are the important line in the second hunk: this is a *library package*, and the fix
therefore required a new package version and a new on-chain address, not a patch to an existing module. Every
consumer that pinned 1.1.1 had to migrate.

Why PR #6 was insufficient — the counterexample, in full:

    n = 2^192
    buggy guard (PR #6)   n > 2^192        -> false, "no overflow"
    n << 64               = 2^256          -> truncated to 0 in a u256
    returned              (0, false)

Exactly one input value passes PR #6's guard and truncates to zero, and `get_delta_a` divides it by the denominator
to get 0 — then `round_up` makes it 1. The hole was narrowed from an interval to a single point, and a single point
was enough to be an exploit primitive. PR #7 closes it with `>=`.

================================================================================
§5  The language property the guard existed for
================================================================================

Move's arithmetic is checked and its shifts are not:

    +   aborts on overflow
    -   aborts on underflow
    *   aborts on overflow
    /   aborts on division by zero
    <<  keeps the low bits; does not abort on lost bits
    >>  likewise
    as  truncates; does not abort

For a `u256` shifted by the constant 64, the shift amount is `64 < 256`, so the VM has no reason to abort and does
not. The only defence is a guard the programmer writes, and the guard must be right.

This is the general form of the Cetus bug, and the reason it is worth a folder rather than a line in a news recap:
a checked language gives a reviewer a false sense of a closed world, and the one operation outside the checks is
the one that arithmetic-heavy code uses for fixed-point scaling. Every `<<` in a Move contract is a trust boundary.
