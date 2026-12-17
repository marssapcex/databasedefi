Rujira CCL — delete the knob, then prove neutrality for every knob that remains

§1 what Rujira did, §2 the three ways to fix a shape function, and which one holds, §3 the tests that must gate the
parameter space, §4 what a taker-side monitor looks like (Gleipnir and why LP-loss alerting is the right primitive),
§5 what LPs and integrators should take from it, §6 scorecard.

================================================================================
§1  What was actually done
================================================================================

From Rujira's updates of 11 and 12 November 2026:

    - THORChain node operators **halted the CosmWasm app layer**. The base layer kept running; trading, lending and range
      management stopped. (The same lever the protocol used for the September position-transfer incident, and it worked
      again: it bounds the bleed to one market.)
    - an **upgraded FIN contract** that (a) **removes the skew parameter entirely**, (b) adds fixes "to stabilise Custom
      Concentrated Liquidity", and (c) **restores users' CCL positions** so affected LPs are made whole in-position rather
      than in cash.
    - **reimbursement of all losses**, per the team's statement.
    - resume **only after an audit of the changes and new monitoring** are in place — target "next week", i.e. not a
      same-day hotfix.

This is a competent response. Note what it does *not* include: a post-mortem, a formula, or a statement of whether the
November defect is the one FailSafe had already found and marked resolved in v2.1.1. That gap is why this folder reconstructs
rather than quotes.

================================================================================
§2  A shape function, three ways — and the one that holds

**(a) Delete it (what was shipped).** `density_at(q) = l0`. Neutral by construction: with `w ≡ 1`,
`w(q) + w(m²/q) = 2` for every `q`, every range, every position. The cost is the feature — no "overweight the edges", no
"pack liquidity at parity". For a protocol whose LPs are mostly passive and whose UI exposed the knob to everyone, this is
the right trade: a parameter whose safe use requires every integrator to reason in log space is a parameter that will be
misused.

**(b) Linear in log price (the minimal correct fix).**

    fn skew_weight_log(price, low, high, skew) -> Decimal {
        let geo_mid = (low * high).sqrt();
        let span    = (high / low).ln();
        ONE + skew * (price / geo_mid).ln() / span * TWO
    }

This is antisymmetric about `ln(geo_mid)` by construction, so it passes the neutrality invariant exactly for every `k`
(src.md §4). It is one line different from the defective version. It is *correct* and it is still the wrong product
decision here, because it makes the density unbounded as `|k|` grows: at `k = 2` the top of the range is weighted 3× the
bottom, and nothing in the UI explains what that does to the average sell price. Keep it for a version where the parameter
is (i) hidden from the standard flow, (ii) capped, and (iii) paired with a displayed "projected average buy/sell price" so the
user sees the consequence before depositing.

**(c) Parametrise by what the user actually wants.** The docs describe skew as a way to move the *average* buy or sell price
(`avg sell ≈ √(p·P_hi)` is already in the docs). So expose that instead: let the user choose "average sell price target"
and solve for the shape that produces it, with the shape itself constrained to the neutral family. Nobody can misconfigure a
number they can read back.

================================================================================
§3  The gate: property tests, not example tests

Every bug in this folder would have been caught by two asserts that never mention the specific implementation:

    // 1. neutrality of the shape, for the whole documented parameter range
    for k in [-2, 2] step 0.01, for q in linspace(lo, hi, 10_000):
        assert w(q,k,lo,hi) + w(m²/q, k, lo, hi) == 2

    // 2. no free money on a round trip, for any path
    for random (range, skew, inventory, fills):
        taker_value_out(fills) <= taker_value_in(fills) + spread_earned(fills)

Test 1 is exact and cheap and kills the linear-in-price family outright. Test 2 is the general one: it says "the curve is a
state function plus a spread, and a round trip cannot improve the taker's position beyond the spread it paid". It catches
this bug, the tick-rounding class, and the discretisation class at the same time.

**The meta-lesson is about test *coverage of parameters*, not of code paths.** `skew = 0` collapses the weight to a constant,
so every existing test — unit, integration, fork, and the audit itself at default settings — ran a curve that was provably
correct. A parameter that is legal in `[-2, 2]` had effectively no test at any value except `0`. Any configurable shape,
fee curve, or weight must be fuzzed across its declared domain, and the domain must be the *documented* one, not the one the
demo uses.

================================================================================
§4  Monitoring: alert on LP loss, not on contract balance

Rujira's stated plan is "new monitoring" plus **Gleipnir**, described as a withdrawal-slowing system. Both are aimed at the
right gap, and the primitive is worth spelling out because it is what would have caught this in minutes:

    per position, per block:
        pnl = inventory_value(p_market) + claimable − inventory_value_at_last_check − deposits
        if pnl < −(threshold) while the position is *quoting* (i.e. earning fees):
            alert

A position that is earning 0.075% per fill and losing 4% of notional per fill shows up as *negative PnL with positive fee
income* — the exact signature in src.md §5. Alerting on that shape of curve is a two-line query on state the contract already
has, and it is orthogonal to whatever the pricing math is doing.

Why balance-based monitors miss it: the contract's balance never fell. Value moved from LPs to a taker through prices, not
through a withdrawal. Every "is the contract solvent" check passes throughout the attack.

================================================================================
§5  For LPs and integrators, on any venue with a shape/curve parameter

    - treat every liquidity-shape knob as a strategy, not a setting: if the UI offers −2…+2, the venue is telling you that
      the middle of that range is untested
    - ask for the *implied* numbers, not the parameter: projected average buy/sell price, projected inventory at the band
      edges, and the price at which the position becomes one-sided. If the venue cannot display them, it cannot be audited
    - prefer venues where the default is the only option, or where advanced parameters are capped by position size until
      they have traded real volume
    - a spread is not a defence against a pricing error; it is a defence against noise. If the curve can be wrong by
      percent-level, no basis-point spread survives it
    - for the specific shape family: if a position's average buy and sell prices are not the geometric means of its band
      edges (`√(p·P_lo)`, `√(p·P_hi)`), its shape is doing something to the value and you should be able to say what

================================================================================
§6  Scorecard

**What worked:** the pause. Halting only the CosmWasm app layer, not THORChain itself, kept the incident to one market and
one pair, and it was exercised for the second time in six weeks (which is itself a finding about how often it is needed).
Reimbursement plus in-position restoration is the best available remedy on a contract whose state is the loss.

**What failed:** the parameter's specification, its testing, and its monitoring. The public docs described a shape function
with a numeric domain of `[-2, 2]` and no formula; the test suite exercised only `0`; and the alerting ran on balances, which
never moved. Three independent layers, each of which could have caught a percent-level pricing error, and none of which was
aimed at the only thing that mattered: *what price does this curve actually transact at*.

**The uncomfortable general point.** This incident is the corpus's clearest case of a protocol being exploited by a *feature
it shipped on purpose and documented honestly*. The knob did what the docs said — it moved liquidity toward the edges — and
the exploit was to read what that did to the price of the two sides under a parameter value the docs invited. The defence
against that is not access control, audits of the default configuration, or a bigger spread. It is a mathematical statement,
written down and tested, of the property that must hold across the parameter's entire declared range — and the willingness to
delete a feature when that statement cannot be made.
