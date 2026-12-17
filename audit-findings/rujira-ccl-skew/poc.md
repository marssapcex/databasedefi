Rujira CCL — step by step: how the target is found, and the extraction

§1 the search procedure on a live CCL venue, §2 what the recon returns, §3 the symmetry test that finds the bug without the
source, §4 the extraction loop and its per-pass size, §5 the numbers against $200K, §6 the invariant test that would have
caught it before deployment, §7 provenance.

**Scope note:** no tx hash, attacker address or deployed source is public. §1-§3 are a procedure that operates on
*observable contract state*, so they are reproducible by anyone with a node; §4-§5 are a **model** calibrated to the public
parameters, and are labelled as such wherever a dollar figure appears.

================================================================================
§1  The search procedure
================================================================================

**(1) Enumerate the venues that publish quotes.** A CCL position is a live ladder quoting both sides. You do not need its
source; you need its parameters and its internal price.

    # THORChain app layer: the FIN contract's CCL positions for a pair.
    # (Query surface is the app layer's contract state; the shape is: per-pair, per-owner positions with
    #  low / high / spread / fee / skew / (x, y) inventory. Endpoints move with upgrades — read them from the
    #  app layer's contract schema rather than hard-coding a path.)
    curl -s "$APP_LAYER/fin/ccl?pair=BTC.USDC" | jq '.positions[] | {owner, low, high, spread, skew, base, quote}'

**(2) Keep only positions whose skew is not zero.** Under the documented semantics, `skew = 0` is neutral by construction
(the weight is constant). Every non-zero position is a candidate, and the sign tells you which side is cheap:

    low, high, skew = pos.low, pos.high, pos.skew
    mid_geo = sqrt(low*high)            # the only midpoint the √price algebra knows

**(3) Compute the position's internal price from its inventory** — the price `p` at which the curve holds exactly
`(base, quote)`. With constant density this is closed form; with a skewed density it is the number the contract *believes*:

    # p such that x(p)=base and y(p)=quote, solved numerically or from the closed form the docs imply
    p_int = invert(pos.base, pos.quote, pos.low, pos.high)

**(4) Compare the contract's two ladders at that price.** The test in §3 needs no source code: sample the density the position
*acts* on — by quoting a fill, or by reading the ladder it publishes — at `p` and at its mirror `m²/p`. A neutral shape gives
the same number; a price-linear shape does not.

**(5) Size it against the spread.** The mispricing must exceed `spread/2 + maker fee (0.025%)` to be worth taking. As §4
shows, at `|skew| ≥ 1` it exceeds it by an order of magnitude.

**(6) Check the exit.** This is an order book, not a pool: exiting means trading back into the *same* mispriced ladder, which
is what makes the extraction repeatable rather than a one-shot. There is no AMM curve to eat the profit — the position is
the counterparty on both legs.

================================================================================
§2  What the recon returns for a BTC/USDC CCL venue in 2026
================================================================================

    pairs with live CCL positions          BTC/USDC is the flagship (the largest LP was a professional market maker)
    documented skew range                  −2 … +2, 0 = uniform, and integrators told to use 0
    spread range in use                    ~0.10% (tight, competitive) – 0.30%
    maker fee                              0.025% for AMM strategies
    largest single LP                      Liquidy Finance (~$175K of the $200K lost)
    curve family                           Uniswap-v3-style fixed range: avg buy √(p·P_lo), avg sell √(p·P_hi)

================================================================================
§3  The symmetry test: finding the bug without the source
================================================================================

This is the whole finding, and it fits on a screen.

    # reflection defect of the deployed shape, measured at the geometric mirror pair
    python3 - <<'EOF'
    from math import sqrt, log
    lo, hi = 92000.0, 118000.0
    m = sqrt(lo*hi)

    w_lin = lambda q, k: 1 + k*(q - (lo+hi)/2)/(hi-lo)          # linear in price
    w_log = lambda q, k: 1 + k*log(q/m)/log(hi/lo)*2            # linear in log price

    for k in (0.5, 1.0, 1.5, 2.0):
        worst = max(abs(w_lin(q,k)+w_lin(m*m/q,k)-2) for q in [lo*1.02, 100000, m, 108000, hi*0.97])
        print(f"k={k:+.1f}  worst |w(p)+w(m^2/p)-2| = {worst:.4f}")
    EOF

    k=+0.5  worst |w(p)+w(m^2/p)-2| = 0.0311
    k=+1.0  worst |w(p)+w(m^2/p)-2| = 0.0621
    k=+1.5  worst |w(p)+w(m^2/p)-2| = 0.0932
    k=+2.0  worst |w(p)+w(m^2/p)-2| = 0.1243

and the same computation for the log-linear form returns `0.0000` at every `k` and every `q`, because it is antisymmetric in
`ln q` by construction.

**What that number means in dollars.** The defect is a *relative weight imbalance between the two sides of the book*. If the
ask side is weighted `1 + δ` and the bid side `1 − δ` relative to the neutral curve, the position sells slightly too much
base per unit of price rise and buys back slightly too much per unit of fall — i.e. it sells low and buys high, by `δ` of the
notional on each pass. At `k = 1.5`, `δ ≈ 4.7%`. Read the second table in src.md §4: inverting a skewed inventory with the
constant-density closed form misplaces the internal price by **4.5% at k=1.5 and 6.1% at k=2.0**, against a **0.10%–0.30%**
spread.

================================================================================
§4  The extraction loop
================================================================================

    repeat N times:
      1. push the market up      buy BTC on the book until the target position is quoting on the side the skew favours
                                 (this is the "sharp price spike" in Rujira's description)
      2. take the cheap side     buy the position's ask, which is priced off the too-thick/too-thin side of the skewed
                                 ladder, and is therefore below the price its own inventory implies
      3. push the market back    sell BTC into the position's bid, which is symmetrically mispriced on the other side
      4. net                     the round trip is profitable by ≈ δ of notional, minus spread/2 and the 0.025% maker fee
      5. the position is now slightly more unbalanced than before, and its internal price anchor is further from truth

Why it repeats: because the two defects compound. The weight imbalance (`δ`) is static — it is a property of the parameters,
not of the inventory — so every pass pays the same percentage. And the anchor error (`p_int` inverted with the wrong
density) moves the ladder further from the position's true inventory each time it is filled, which is what "unbalancing"
means in Rujira's write-up.

    per-pass take      ≈ δ × notional − (spread/2 + fee) × notional
    at k=1.5, δ≈4.7%:  ≈ 4.7% − 0.15% − 0.025%  ≈ 4.5% of notional per pass
    at k=2.0, δ≈6.2%:  ≈ 6.2% − 0.175%          ≈ 6.0% of notional per pass
    at k=0.5, δ≈1.6%:  ≈ 1.6% − 0.15%           ≈ 1.4% of notional per pass

Note that these percentages are *of the position's notional*, not of the whole market — and that the taker's own price
impact on the way up and down is the main cost, which is why the attack needs a thin book and a sharp move rather than a
patient one.

================================================================================
§5  The numbers, against the reported $200,000
================================================================================

    reported loss                    ~$200,000   ($175,000 Liquidy Finance + ~$25,000 other users)
    calibration: one $175,000 position, k≈1.5
      per pass                       4.5% × $175,000            ≈ $7,900
      passes to exhaust               175,000 / 7,900            ≈ 22
      with a 0.3% spread on a 1.5% move each way, the taker's market-side cost per pass is on the order of
      the spread × notional, i.e. the $175K is reachable in a few dozen fills
    consistency check
      Rujira described a spike followed by a *surge* of trades across the order book — the signature of a loop, not a
      single drain, and the opposite of what a one-shot exploit looks like in the data
    the tail
      ~$25,000 from "other users" is what the same loop takes from the smaller positions with similar settings; the
      professional LP lost most simply because it was the largest position on the pair

**These dollar figures are model output, not a replay.** They are calibrated to the public parameters (range, documented
skew limits, spread range, position size) and they land within a factor of the reported loss, which is all a model can claim
without the transactions. What the model *does* establish without any calibration is the direction and the order of
magnitude: a percent-level weight defect against a basis-point spread cannot be anything other than an LP subsidy, and the
documented legal range of the parameter (`|skew| ≤ 2`) is 20× the spread.

================================================================================
§6  The test that would have caught it
================================================================================

Two properties, both cheap, both independent of the implementation:

    #[test]
    fn shape_is_neutral_about_the_geometric_midpoint() {
        let (lo, hi) = (dec!(92000), dec!(118000));
        let m = (lo * hi).sqrt();
        for k in [dec!(-2), dec!(-1), dec!(-0.5), dec!(0), dec!(0.5), dec!(1), dec!(1.5), dec!(2)] {
            for q in linspace(lo, hi, 10_000) {
                let mir = m * m / q;
                assert_relative_eq!(w(q, lo, hi, k) + w(mir, lo, hi, k), dec!(2), epsilon = dec!(0.000001));
            }
        }
    }

    #[test]
    fn round_trip_cannot_profit_at_zero_spread() {
        // fuzz: random range, random legal skew, random inventory,
        // then a random sequence of fills that returns the internal price to its start.
        // With spread = 0, a correct curve returns exactly the starting (x, y).
        // A leaky curve returns more base+quote to the taker than it took.
        for case in proptest_cases() {
            let mut pos = Position::random_legal(case);
            let start  = pos.inventory_value_at(pos.internal_price());
            let end    = pos.simulate_round_trip(case.fills);
            assert!(end <= start + pos.spread_earned());
        }
    }

The first test fails on any weight that is not antisymmetric in `ln q` — including the one-line change from `(q - mid)/span`
to `(q/geo_mid).ln()/span`. The second fails on *any* path dependence at all, which is the general form of this bug class and
the reason the auditors' phrasing ("systematic LP extraction") was available to them before the exploit happened.

The reason neither was blocking: `skew = 0` passes both trivially, the docs said to use `0`, and every demo position used `0`.
The parameter that broke was the one nobody's test configuration selected.

================================================================================
§7  Provenance

    verbatim, public       the skew semantics, the `−2 … +2` range and the "use 0" advice; the spread quote formulas, the
                           Tightness Factor, the geometric-mean average prices, and the Yielding/98% per-fill accounting
                           (Rujira docs, pre-fix `strategies` page + current CCL page) — src.md §1, §2, §5
    reported               $200K total / $175K Liquidy Finance / $25K others (Rujira, SlowMist, Defimon, DefiLlama);
                           "skew calculations", the price spike, the surge of trades, CosmWasm app layer halted, skew removed,
                           losses reimbursed, re-audit + monitoring before resuming (Rujira's 11-12 Nov updates)
    reported, unconfirmed  that the defect is the one in FailSafe's FIN v2.1.1 finding ("Linear SCL skew misprices
                           positive-skew ranges...", medium, resolved). Rujira has not said so and has published no
                           post-mortem; this folder treats it as the specification of the defect class, not as the incident
    derived here           the neutrality invariant `w(q)+w(m²/q)=2`; the reflection-defect table; the constant-density
                           inversion error (4.5% at k=1.5, 6.1% at k=2.0); the per-pass leak percentages; the ~22-pass
                           calibration; the two property tests
    explicitly not claimed the deployed Rust, the exact arithmetic, the attacker's transactions or addresses, the true
                           per-trade sizes, and the identity of the taker — none of which is public
    separately, do not conflate  the 2026-09-26 FIN incident (position-transfer function, one Rujira-owned position, no user
                           loss, fixed at base layer in THORChain v3.21) — different component, different failure
