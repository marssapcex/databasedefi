Cetus — a mask that shifted itself out of existence, and $223M of concentrated liquidity priced at one base unit

name  : Cetus Protocol CLMM on Sui — the `checked_shlw` guard in the open-source `integer-mate` Move library (`CetusProtocol/integer-mate`, `sui/sources/math_u256.move`), consumed by `cetus_clmm::clmm_math::get_delta_a`
date  : 2025-05-22, first exploit transaction at 10:30:50 UTC; abnormal activity detected 10:40; core CLMM pools disabled 10:57:47 UTC. Frozen funds returned by on-chain validator vote concluding 2025-05-29
impact: **~$223M drained across multiple pools; ~$162M frozen on Sui by validator coordination, ~$60M had already been bridged out to Ethereum.** Largest DeFi exploit of 2025. Repaid in full through the frozen funds plus Cetus treasury and an emergency loan from the Sui Foundation
type  : broken overflow guard on a shift, in a *shared math library*, with the wrong primitive for the guard. `checked_shlw` returns `(n << 64, false)` when it believes the shift is safe, and Move's `<<` **never aborts on lost bits** — only `+`, `-`, `*`, `/` do. So the guard was the only thing standing between a 193-bit intermediate and silent truncation, and the guard read `if (n > 0xffffffffffffffff << 192)`, a mask that evaluates to `2²⁵⁶ − 2¹⁹²` and lets everything from `2¹⁹²` up to it through. The truncated numerator then priced a `2¹¹³` liquidity position at **1 base unit** of token A
src   : `CetusProtocol/integer-mate`, `sui/sources/math_u256.move` — pre-fix verbatim at `4d3200b6` and `585f17eb` (src.md §1); the consumer `cetus_clmm::clmm_math::get_delta_a` from `CetusProtocol/cetus-contracts` (src.md §3); the two fixes, PR #6 and PR #7, verbatim (src.md §4). The bytecode that ran on 2025-05-22 is not in either repository's history, so §3 marks which parts are primary and which are secondary quotations
        fix: `let mask = 1 << 192;` (PR #6) and then `if (n >= mask)` (PR #7, merge `06660f70`, released as `IntegerMate` 1.1.2). **PR #6 alone was not enough** — with `>`, the single input `n = 2¹⁹²` still passed and shifted to exactly 0. fix.md §2 for the counterexample, §3 for the Certora rule that states it as an invariant
        PoC: no attacker-published code; the exploit is an on-chain transaction against a public AMM, so poc.md does the arithmetic end to end (§1-§2), reproduces the exact intermediate values (§3), and gives a Move unit test as a labelled reconstruction (§4) that is **not** run here — there is no Sui node in this workspace, and no claim of a run is made

## One line of Move, and the reason it had to be right

`get_delta_a` answers a question the pool asks on every deposit: *how much token A must I take for this much liquidity, over this price range?* The answer is a fixed-point ratio, and one of its intermediate terms is

    numerator = (liquidity × (sqrt_price_1 − sqrt_price_0)) << 64

The product of two `u128` values can reach 256 bits, which is exactly the width of `u256` — so before the left shift by 64, the library must prove the product fits in the low 192 bits. If it does not and the shift happens anyway, the top 64 bits fall off the end. **Silently.**

That is the property of Move that makes this a bug rather than a nuisance. In Move, `+`, `-`, `*` abort on overflow, `/` aborts on zero, and casts truncate. `<<` **truncates and never aborts** — the Sui Move VM only aborts a shift when the shift *amount* is at least the type width, and the shift amount here is the constant 64 on a 256-bit type, so it can never abort. Everything the language does to protect integer arithmetic is absent at exactly the operation that needs it.

Hence `checked_shlw`:

    public fun checked_shlw(n: u256): (u256, bool) {
        let mask = 0xffffffffffffffff << 192;
        if (n > mask) {
            (0, true)
        } else {
            ((n << 64), false)
        }
    }

`0xffffffffffffffff` is a 64-bit constant. Shifted left by 192 in a 256-bit word, it occupies bits 192–255 and nothing else: the value is `2²⁵⁶ − 2¹⁹²`. That is not a threshold for "fits in 192 bits", it is the complement of one. The check `n > 2²⁵⁶ − 2¹⁹²` rejects only the very top of the range; everything from `2¹⁹²` up to `2²⁵⁶ − 2¹⁹² − 1` is declared safe and then mangled by the shift. The author presumably meant `n >= 1 << 192`, and wrote a mask whose meaning inverted when the seven `f`s were shifted past the top of the word.

## What that does to the price

The numbers are public and they reproduce exactly, which is why this entry can be arithmetic rather than narrative. For the tick range `[300000, 300200]`:

    liquidity L            10,365,647,984,364,446,732,462,244,378,333,008        (≈ 2^113)
    sqrt_price_0 (300000)  60,257,519,765,924,248,467,716,150
    sqrt_price_1 (300200)  60,863,087,478,126,617,965,993,239
    Δ = p1 − p0            605,567,712,202,369,498,277,089                      (≈ 2^80)

    L × Δ                  6,277,101,735,386,680,763,835,789,423,207,666,
                           908,085,499,738,337,898,853,712
                         = 2^192 + 491,983,144,293,873,864,340,816           (193 bits)

`L × Δ` is 193 bits: it clears the 192-bit ceiling by about 0.0000000000000000000008%. One bit. That is not an accident — the attacker used the contract's own inverse function (`get_liquidity_from_a`) to compute a range and an `L` that puts the product just over `2¹⁹²` and nowhere near `2²⁵⁶ − 2¹⁹²`, so the broken guard says "no overflow" and the shift runs.

The shifted value keeps only `(L × Δ − 2¹⁹²) × 2⁶⁴`:

    (L × Δ << 64) mod 2^256   9,075,487,151,368,008,912,317,032,979,326,758,767,558,656   (≈ 2^142)

divided by the denominator `sqrt_price_0 × sqrt_price_1` ≈ 2¹⁷², which floors to **0**. With `round_up = true`, `div_round` returns **1**. The pool charges one base unit of token A for a position whose liquidity the accounting then credits in full.

## The five steps

    1  flash swap        borrow ~10M haSUI (reports also cite ~56,700 SUI for other legs) to have size
    2  open a position   narrow tick range, e.g. [300000, 300200] — narrow means the product stays small
                         enough to be controllable, and the delta stays within a single word
    3  add liquidity     liquidity = 10,365,647,984,364,446,732,462,244,378,333,008; the pool's own
                         get_delta_a returns 1 for token A because the numerator truncated to 0
    4  remove liquidity  the position is credited at the real liquidity; withdrawal pays out real reserves
    5  repay flash swap  keep the difference; repeat across pools

SlowMist's analysis tracks one such transaction (`DVMG3B2kocLEnVMDuQzTYRgjwuuFSfciawPvXXheB3x`); Cetus disabled the core pools at 10:57:47 UTC, 27 minutes after the first exploit transaction, and the total taken across pools was ~$223M.

## Why audits did not catch it — the uncomfortable part

The history here is more damning than "they missed a bug", and it is worth laying out because it is the actual lesson:

  - **2023, Aptos.** OtterSec audited the same code base in its Aptos form. They found this *exact* class on this *exact* path — the numerator was not validated before an unchecked shift, so non-zero bytes could be dropped — and recommended replacing `shlw` with `checked_shlw` plus overflow detection. The fix that was applied was to add `checked_shlw`. (The finding is quoted in Dedaub's write-up and in OtterSec's report; src.md §2.)
  - **2023–2024, the port to Sui.** Sui has native `u256`; Aptos at the time did not, which is why the original code had hand-rolled wide arithmetic. When the code was ported, `checked_shlw` was rewritten — and the threshold came out wrong. The function that was *itself the remediation* for the 2023 finding became the vulnerability.
  - **Sui audits.** OtterSec and MoveBit reviewed the Sui version and did not find it.
  - **April 2025, Zellic.** An audit weeks before the exploit produced informational findings only.
  - **May 22, 2025.** Exploited.

The plausible explanation — Cetus's own, and it is reasonable — is that `integer-mate` is an open-source dependency, so it sat outside the audited scope or was treated as already-reviewed because the 2023 report had blessed `checked_shlw` by name. The deeper point is that the audited artifact and the deployed artifact were one function apart, and the function was a *guard*: the one place where a reviewer's eye slides off, because it looks like the fix that was already agreed.

## The response, and the part that should be uncomfortable for different reasons

Cetus could not patch the past: the pools were drained. The operational sequence was:

    10:30:50  exploit begins
    10:40:00  monitoring flags abnormal activity
    10:53:00  Cetus identifies the source and alerts the ecosystem
    10:57:47  core CLMM pools disabled — no further extraction
    12:50:00  Sui validators begin voting to refuse service to attacker addresses; once the vote passes
              33% of stake, ~$162M is effectively frozen on-chain
    05-29     governance vote concludes: 90.9% of stake yes, 1.5% abstain, 7.2% non-participating;
              frozen funds move to a multisig held in trust (Cetus, OtterSec, Sui Foundation as keyholders)
    05-30     Cetus restarts with an upgraded CLMM; compensation via a dedicated contract, treasury, and a
              Sui Foundation emergency loan

Two honest points about that. First, it worked: users were made whole, and the freeze is why ~$162M of the ~$223M never left Sui. Second, it is a validator-level seizure of balances gated on a stake vote, and the ~$60M already bridged to Ethereum was not recovered by it. Both facts belong in the same paragraph — a vlog that only says "the community saved the day" is as incomplete as one that only says "validators can freeze your money".

## Honest assessment

This is the cleanest *pure-arithmetic* exploit in the corpus: no reentrancy, no oracle, no key compromise, no exotic cryptographic assumption — one comparison operator and one mask whose bits fell off the word. It is also the fastest-moving: 27 minutes from first transaction to the pools being switched off, and the money was already moving.

Three things make it a better case study than its headline number:

  1. **The bug was in a shared library, not in the pool.** Every pool that imported `integer-mate` had it. That is why the exploit repeated across pools, and why the incumbent fix was published as a new package version (`1.1.2`) rather than a patch to one contract.
  2. **The first fix was wrong too.** PR #6 set `mask = 1 << 192` and kept `n > mask`, which lets exactly `n = 2¹⁹²` through — and `2¹⁹² << 64` is `2²⁵⁶`, which wraps to **zero**. Same truncation, one lattice point of input. PR #7, the same day, changed `>` to `>=`. A fix for an off-by-one written as an off-by-one is the most reproducible failure mode in this corpus; fix.md §2-§3 gives the counterexample and the formal rule.
  3. **The 2023 audit did find it, in the other dialect.** The remediation became the bug during a port. That is not a story about auditors being bad; it is a story about *translations* — and about a dependency whose correctness was assumed because someone had once vouched for a function with the same name.
