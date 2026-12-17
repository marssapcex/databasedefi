Cetus — step by step, with the intermediate values computed and checked

No exploit code was published, and none is needed: the attack is a sequence of ordinary CLMM calls with chosen
arguments, and the interesting part is the arithmetic that picks them. §1-§4 reconstruct the path from the public
analysis (Dedaub, SlowMist) and the library source; every number in §3 is recomputed here with exact integer
arithmetic and is reproducible with any big-integer tool. §5 is a Move unit test — **ours**, labelled, and not run
in this workspace.

================================================================================
§1  The attacker's problem, stated as an inequality
================================================================================

`get_delta_a` returns the token A the pool charges for `liquidity` over `[sqrt_price_0, sqrt_price_1]`:

    numerator   = checked_shlw(L × Δ)            Δ = sqrt_price_1 − sqrt_price_0
    denominator = sqrt_price_0 × sqrt_price_1
    charged     = div_round(numerator, denominator, round_up) as u64

With the pre-fix guard, `checked_shlw` truncates instead of aborting when

    2^192  ≤  L × Δ  ≤  2^256 − 2^192

and the *returned* value is `(L × Δ mod 2^192) × 2^64` — the product minus its top bits, shifted. The attacker
wants that value small compared to `denominator`, so that the quotient — and therefore the charge — is 0 or 1,
while `L` stays as large as possible because `L` is what the position is credited with.

Two knobs: `Δ` (via the tick range) and `L` (via the position size). Both are inputs to the call.

================================================================================
§2  Choosing the knobs
================================================================================

  - **Narrow tick range.** `Δ` is fixed by the two ticks; a narrow range makes `Δ` small (a few `2⁷⁹`–`2⁸⁰`), which
    keeps `L × Δ` just barely over `2^192` rather than far over it. Far over it is *bad* for the attacker: the
    returned value is `(L × Δ − k·2^192)·2^64`, and if the product is large the residue after the shift is large
    too, so the quotient stops rounding to 1.
  - **`L` from the contract's own inverse.** `get_liquidity_from_a` maps a token amount to a liquidity value over a
    range; running it on the amount the attacker is willing to pay (one base unit, in the extreme case) gives the
    `L` that the pool will compute for that payment — and the attacker then adds *that* `L` directly, bypassing
    the forward computation's sanity. Dedaub's write-up notes the attacker used "some existing functions in the
    contract to compute these, notably `get_liquidity_from_a`".
  - **One bit over.** The target is a product 193 bits long: large enough that the guard should abort, small enough
    that the truncation leaves almost nothing.

================================================================================
§3  The numbers, end to end
================================================================================

Tick range from the public analysis: `[300000, 300200]`, which the pool's `tick_math` maps to

    sqrt_price_0  = 60,257,519,765,924,248,467,716,150
    sqrt_price_1  = 60,863,087,478,126,617,965,993,239
    Δ             =    605,567,712,202,369,498,277,089            (≈ 2^80)

Liquidity the attacker adds:

    L             = 10,365,647,984,364,446,732,462,244,378,333,008  (≈ 2^113)

Step 1 — the product:

    L × Δ         =  6,277,101,735,386,680,763,835,789,423,207,666,908,085,499,738,337,898,853,712
    2^192         =  6,277,101,735,386,680,763,835,789,423,207,666,416,102,355,444,464,034,512,896
    difference    =                                            491,983,144,293,873,864,340,816

`L × Δ = 2^192 + 491,983,144,293,873,864,340,816`. It is a 193-bit number, and the excess over 2^192 is a 79-bit
number — the attacker cleared the boundary by a factor of `2^-114`.

Step 2 — the guard:

    mask (buggy)  = 0xffffffffffffffff << 192 = 2^256 − 2^192
    L × Δ > mask? = false                          → checked_shlw returns "no overflow"

For scale: `2^256 − 2^192` is ~1.15 × 10^77 and `L × Δ` is ~6.28 × 10^57 — the guard was asked whether a number
roughly 10^19 times smaller than its threshold exceeded it. With `L` and `Δ` both `u128`, the product can only
reach `2^256 − 2^192` if both operands are within a relative whisker of their maximum; for any input a real pool
can produce, the pre-fix `checked_shlw` **could not return `true` at all**. It was dead code standing where a
check belonged.

Step 3 — the truncated numerator:

    (L × Δ << 64) mod 2^256
                  = 9,075,487,151,368,008,912,317,032,979,326,758,767,558,656   (≈ 2^142)

Step 4 — the charge:

    denominator   = sqrt_price_0 × sqrt_price_1
                  = 3,667,458,696,728,391,302,600,574,219,683,293,121,734,460,671,109,850  (≈ 2^171)
    quotient      = floor(2^142 / 2^171) = 0
    round_up      → 1
    charged       = 1 base unit of token A

A position of `10,365,647,984,364,446,732,462,244,378,333,008` liquidity units — roughly `10^34`, and about
`2^113` — cost **one unit** of the pair's token A.

================================================================================
§4  The five steps on chain
================================================================================

    1  flash swap      Borrow size (reports cite ~10M haSUI on one leg, ~56,700 SUI on another) so the
                       attack has capital without owning any. Cetus pools support flash swaps, so this is
                       a normal instruction, not a loan against collateral.
    2  open position   Create/add on a narrow range, e.g. [300000, 300200] — the ticks are part of the
                       attacker's chosen inputs, and the range must straddle the current price to be
                       active for both tokens.
    3  add liquidity   Call the add-liquidity entry point with L = 10,365,647,984,364,446,732,462,244,
                       378,333,008. The pool computes token A owed via get_delta_a → 1 unit, and token B
                       owed via get_delta_b (a different code path, ~1 unit for the same reason on a
                       narrow range). The position's liquidity accounting records L in full.
    4  remove          Remove the position. Payout is computed from L and the range — the same formulas,
                       used in the direction where a large L means "pay out a lot" — so the pool hands
                       over its real reserves.
    5  repay + repeat  Repay the flash swap, keep the rest. Repeat on other pools with the same library.

SlowMist's write-up tracks one of the transactions:
`DVMG3B2kocLEnVMDuQzTYRgjwuuFSfciawPvXXheB3x` (suiscan.xyz, Sui mainnet). The extraction ran from 10:30:50 UTC
until the core pools were disabled at 10:57:47 UTC.

The generalisation is the reason the loss is a nine-figure number rather than a pool-sized one: the flaw is in
`integer-mate`, so every pool whose math path calls `checked_shlw` inherits it. Cetus disabled the pools; other Sui
protocols with the same primitive were reported and addressed in the aftermath.

================================================================================
§5  A unit test that would have caught it (ours, not run)
================================================================================

Pseudo-Move, written against the pre-fix module; it needs no pool, no flash swap, and no attacker:

    #[test]
    fun shlw_must_report_truncation() {
        // the exact product from the exploit: 2^192 + 491983144293873864340816
        let n = 6277101735386680763835789423207666908085499738337898853712u256;

        let (shifted, overflow) = math_u256::checked_shlw(n);

        // pre-fix: overflow == false and the top bits are simply gone
        // fixed:   overflow == true and the caller aborts
        assert!(overflow, ETRUNCATION_NOT_REPORTED);
        assert!((shifted >> 64) == n, EBITS_LOST);
    }

The second assertion is the property that matters, and it is the one Certora later expressed as a formal rule for
the Sui Prover (fix.md §3): **if `checked_shlw` reports no overflow, then shifting the result back must return the
input.** On the pre-fix code the counterexample is the product above (as computed in §3, `shifted >> 64` is
`9,075,487,151,368,008,912,317,032,979,326,758,767,558,656 >> 64` ≈ `2^78`, not a 193-bit number). On PR #6's
intermediate state the counterexample is `n = 2^192`, and on PR #7 there is none.

Not run here: this workspace has no Sui toolchain and no `integer-mate` checkout, and a test that has not run must
not be presented as if it had. The arithmetic in §3 was computed exactly, and that is what the assertions rest on.

================================================================================
§6  What is verified, and what is not
================================================================================

    verified from source     the guard's text and its two fix states (§1, src.md §1, §4)
    verified by computation  every number in §3, from the tick range and L quoted in the public analyses
    verified from reporting  the tick range, L, the transaction digest, the timeline, the loss figures
    not verified here        that the deployed bytecode's get_delta_a was textually identical to the pre-fix
                             source shape in src.md §3(b); that this exact L was used on every pool rather than
                             recomputed per pool; the per-pool amounts

The three "not verified" items do not change the mechanism — the guard is wrong, the product in the reported range
truncates, and the charge collapses to 1 — but they are the difference between reading an analysis and replaying
it, and this folder is the former.
