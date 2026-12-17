Formal verification — what each fix actually was, and how to write the rule next time

Order of business: the patch for each finding, quoted where a primary source quotes it, then the part with
reuse value — the rule-writing pattern that produces this class of counterexample on a new codebase. The
second half is opinionated and labelled as such; the first half is only what the reports and commits say.

================================================================================
1. SushiSwap Trident — compute from one source of truth
================================================================================

The report's mitigation column, verbatim per issue:

  Critical, loss of all assets, rule `integrityOfTotalSupply`
    "Updated the burnSingle method to compute burn amount of out reserve and not balance."

  High, wrong amount out for burnSingle, rule `burnTokenAdditivity`
    "Updated the burnSingle method to swap the correct tokens based on the tokenOut."

  High, non-parametric burnSingle, rule `pathSanityForToken0`
    "Updated the burnSingle method to be able to burn both tokens based on the tokenOut."

  Medium, denial of service, rule `integrityOfTotalSupply` (older version)
    "All operations are possible only on a non-empty pool. `_update` method fixed to check for division
     by zero."

  Medium, loss of assets, rule `afterOpBalanceEqualsReserve`
    "The unit for pool's balances and reserves is BentoBox shares, but at some places, they were
     confused as [token amounts]."

The shipped code, in src.md §4, is the shape of the fix: `burnSingle` now reads `_getReserves()` and
computes

    uint256 amount0 = (liquidity * _reserve0) / _totalSupply;
    uint256 amount1 = (liquidity * _reserve1) / _totalSupply;
    ...
    amount1 += _getAmountOut(amount0, _reserve0 - amount0, _reserve1 - amount1);

i.e. **the same variable is used to compute the payout and to decrement the reserve**. That is the general
lesson, and it is bigger than the patch: any time a function computes with `balance` and settles against
`reserve`, the two can be made to differ by a donation, and the invariant that catches it is
`reserve ≤ balance` plus "supply ⇒ reserves non-zero", not "the arithmetic looks right".

================================================================================
2. Aave V3 — three fixes, one of which deletes a feature
================================================================================

Report mitigation column, verbatim:

  Critical, loss of assets, `repayWithATokens` lacks HF check
    "Canceled repayment with ATokens on behalf of another user."

  High, risk exposure, isolated + non-isolated collateral
    "A check for isolation mode was added to the functions."

  High, loss of assets, asset vs EMode price feed for liquidations
    "Price Sources are called according to EMode."

  Medium, loss of users' profitability, EMode liquidation bonus
    "Bonus rewarded correctly according to EMode."

  Medium, loss of revenue, repaying with aToken updates the wrong rate
    "When repaying with aToken, the interest rate is updated as if we provided the equivalent liquidity
     in underlying instead of in AToken."

The first one is the one to study. The code-level change is not a new `require` on health factor — it is a
restriction on *who* may be repaid: with `useATokens`, `onBehalfOf` must be `msg.sender`
(`amountSent != type(uint256).max || msg.sender == onBehalfOf` already existed for the max-amount case; the
fix extends the restriction to the aToken path). The tracking branch is
`aave/aave-v3-core:fix/256-repayWithATokens-lack-validation` and the test added with it is
`atoken-repay.spec.ts`; issue #265 carries the scenario.

Why cancel rather than guard: a health-factor check after the burn would have to revert *after* mutating
debt state, or be duplicated in `ValidationLogic` with the whole of the account's collateral set in hand —
and the feature it protects ("burn my aToken to repay your debt") has no honest use case. Removing an
operation removes its attack surface; a spec that proves the remaining operations preserve HF > 1 is then
smaller, not larger.

The isolation fix is the opposite lesson: three entry points (`AToken.transfer`, liquidation,
`mintUnbacked`) each needed the check, because the property is about state, not about one function.

================================================================================
3. MakerDAO — the fix is a sentence, not a `require`
================================================================================

There is no patch in this folder because there was nothing to patch in the deployed code path: `init` was
never called on a poisoned ilk, and the authors' own conclusion is that `init` is the *only* way to break
FEoD (because `init` requires `rate == 0`, debt is only created while `rate ≠ 0`, and only `fold` lowers a
rate). What changed is the statement of the invariant:

    Vat.debt = Vat.vice + Σ_i ilks[i].Art · ilks[i].rate        -- as written since 2018, false
    Vat.debt = Vat.vice + Σ_i ilks[i].Art · ilks[i].rate        -- under the side condition
                                                                --   rate == 0  ⇒  Art == 0

Three ways to make the side condition real, in increasing order of how much they change the protocol:

1. leave the code and carry the side condition in the spec, so any future `fold`-to-zero-then-`init` path
   is flagged by the Prover rather than by an incident (this is essentially what happened);
2. add `require(ilks[ilk].Art == 0)` to `init` — one line, closes the state transition completely, and is
   the version quoted in src.md §1 as the recommended reading;
3. forbid `fold` from returning a rate to exactly zero while `Art > 0` — correct, but it moves the
   constraint into a place risk tooling does not look.

The transferable point: an invariant that survived four years of audits and a hand proof was false because
an *implicit* assumption ("a zero rate means no debt") had never been written into the statement. Formal
specifications do not fix that by themselves — but they force the assumption into a line of text that can
be wrong in public.

================================================================================
4. Compound V3 (Comet) — one type annotation
================================================================================

Fixed in commit `4cbb7e6a`. The change is the width of the mask:

    // before
    return (assetsIn & (uint8(1)  << assetOffset) != 0);
    // after
    return (assetsIn & (uint16(1) << assetOffset) != 0);

and the Prover then proved the corrected implementation satisfies
`integrityOfAssetsInFlags` — the same invariant that had produced the counterexample. Two follow-ups the
report's structure suggests, both cheap:

- the constants that bound the loop (`numAssets`) and the width of the bit vector should be tied together
  by a rule, not by a comment (`numAssets <= 15` and `assetsIn` is `uint16` with two bits per asset is
  exactly the kind of fact that rots when a protocol grows from 8 assets to 15);
- every "supports N assets" limit should exist once, in one constant, and every mask should be derived
  from it. Comet's bug was a leftover assumption from the 8-asset era living in a function nobody
  re-read after the limit changed.

================================================================================
5. Notional V2 — fix the feature, then fix the spec
================================================================================

Two fixes, in this order.

  a) Containment, same day (2022-01-07): `enableBitmapCurrency` disabled and reverting; no funds at risk
     within the hour. Then the real patch, from Notional's note: "remove the functionality of changing a
     bitmap currency on an account once it is set. This should eliminate the potential for double counting
     altogether. There is no valid use case for accounts changing bitmap currencies. Furthermore, once
     enabled a bitmap currency also cannot be disabled."
  b) The specification, by Certora: replace the vacuous invariant with the one in poc.md §5, confirm it
     violates on the vulnerable `enableBitmapForAccount`, and confirm it **proves** on the hotfix.

The permanent change is (b)'s generalisation: vacuity checking in every Prover run. A spec that cannot be
violated is now reported as such instead of as "verified" — which turns the Notional incident from "the tool
was wrong" into "the sentence was wrong, and here is the check that catches sentences like it".

================================================================================
6. Uniswap v4 — re-proved, not just patched
================================================================================

The tick/`sqrtPrice` invariant was violated in the audit, fixed, and then re-verified — which is the part
worth copying: a fix that is not re-proven is a new unverified program. Two properties had to hold
together for the fix to be meaningful: `tickAtSqrtRatio(pool.sqrtPrice) == pool.tick` on every reachable
state, and the solvency property that the price representation is used for
(`Σ liquidity in active positions == pool.liquidity`, plus `ticks[tick].netLiquidity` consistency). Certora's
separate v4 solvency write-up is the clearest public example of building an inductive invariant out of
three interlocking ones — the pattern to use when a single property is not strong enough to be inductive on
its own.

================================================================================
7. Aave on zkSync Era — fix the compiler, then replay the transaction
================================================================================

  - LLVM: the optimizer's fold of `(xor (shl 1, x), -1)` → `(rotl ~1, x)` materialised `~1` as an unsigned
    64-bit constant and zero-extended it to 256 bits instead of sign-extending. Fixed upstream (resolved
    2024-08-17); Matter Labs verified and released **zksolc 1.5.3 / zkvyper 1.5.4** on 2024-08-27.
  - Aave: after recompiling, the team **re-executed the mainnet transaction that had produced the bad
    state** with the new bytecode and confirmed correct behaviour, then went to governance for activation.
  - Matter Labs confirmed no other verified contract on Era was affected — because other contracts had
    not been compiled with the optimisation in question.

The reusable procedure is the last bullet: when a compiler is in the trusted base, the release gate is a
bytecode-level replay of the exact failing transaction, not a source-level re-audit.

================================================================================
8. The compilers, contiguously
================================================================================

  - Solidity ABI decoder v2 memory isolation violation — introduced 0.5.8, fixed **0.8.4** (reported by
    John Toman / Certora 2021-04-05).
  - Solidity data-location change on internal override — introduced 0.6.9, fixed **0.8.14** (2022-04-07,
    severity "very low").
  - Solidity inline-assembly memory side effects, `InlineAssemblyMemorySideEffects` — introduced 0.8.13,
    fixed **0.8.15** (2022-06-05, severity "medium"). Legacy pipeline only; blocks that reference Solidity
    variables are not optimised in isolation and are unaffected.
  - Vyper Venom local-variable conflation — fixed in **0.4.2**; the Certora/Concord analysis in 2026
    reproduced it on an older build to validate the tool, not to disclose a new bug.

================================================================================
9. Writing the rule — the pattern behind all nine cases (opinion, labelled as such)
================================================================================

Every Critical in this folder is one of two shapes. Learn the two shapes and you can generate the rules
without waiting for a tool vendor.

**Shape A — two representations of the same fact.** Enumerate the pairs in the codebase, then write one
equality per pair:

    reserve0 ≤ balance0                                  Trident (balanceGreaterThanReserve)
    totalSupply == 0 ⇔ (reserve0 == 0 ∧ reserve1 == 0)    Trident (integrityOfTotalSupply)
    userCollateral[u][a].balance > 0 ⇔ assetsIn bit a     Comet (integrityOfAssetsInFlags)
    debt == vice + Σ Art·rate                             MakerDAO (FEoD)
    bitmapCurrencyId ∉ activeCurrencies                   Notional
    tickAtSqrtRatio(sqrtPrice) == tick                    Uniswap v4
    shares ↔ amounts (BentoBox)                           Trident Medium #5
    HF computed from collateral set X == HF from set Y    Aave (isolation, EMode price feed)

If a codebase stores the same economic quantity twice — cached and live, packed and unpacked, aggregate and
per-user, scaled and unscaled, shares and amounts — that pair is a rule, and the rule is one line.

**Shape B — "no sequence of public calls may reach this state".** These are the ones with no second
representation to compare, so state them as reachability:

    HF > 1 after any operation, for every account            Aave repayWithATokens
    ¬(isolated collateral ∧ non-isolated collateral)         Aave isolation
    totalSupply == 0 ⇒ both reserves == 0                    Trident
    no liquidity without a position / solvency               Uniswap v4, Euler v2 "holy grail"

Then the four disciplines that keep the rules honest:

1. **Parametric by default.** `rule f(method f, calldataarg args)` — quantify over the whole ABI, not the
   function you suspect. Trident's bug was in `burnSingle`, which nobody would have listed as the risky one.
2. **Check the summaries.** If the spec replaces a helper with an uninterpreted function, the helper needs
   its own axioms proven against the real code (Comet). The bug was in the layer the main invariant could
   not see.
3. **Assume nothing you cannot enforce.** Every `require` in a spec is a claim about the world; put each one
   in the report and, where possible, in a runtime check in the contract. Certora's 2026 post records a
   bounty paid because a spec's input range was narrower than reality.
4. **A timeout is an open hole.** Trident's `burnSingle` and `flashSwap` timed out on the headline
   invariant; the report says so, and the bug was still found. Do not read "no violations reported" as a
   proof when the run also reports timeouts, unproven summaries, or `sanity` failures.

And the cheapest sanity check of all, which costs nothing and would have caught Notional: **assert the
negation of your invariant in a rule and confirm the Prover can reach it.** If the Prover cannot produce a
violating state for `!(invariant)` under any input, the invariant is probably vacuous — you have proved a
tautology, and V8 will not tell you.

Starting points that already exist and are public: Aave V3's CVL specifications live in
`aave/aave-v3-core/Certora/certora` and are wired into CI; Trident's full annotated spec (300 lines, eight
properties, comments explaining what each one catches) is
`Certora/Examples/DEFI/ConstantProductPool/certora/spec/ConstantProductPool.spec`; Comet's is
`Certora/comet/certora/specs/comet.spec`. The free tier of the Prover will run all three.
