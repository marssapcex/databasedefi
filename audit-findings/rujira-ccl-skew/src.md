Rujira CCL — the spec as published, the defective weight as described, and the invariant it breaks

Read the labels before the code. §1-§2 are **verbatim from Rujira's public documentation** (the pre-fix `strategies` page,
June 2026, and the current CCL page, which has the skew parameter removed). §3 is a **reconstruction** of the weight that
FailSafe's FIN v2.1.1 finding describes, in Rust, together with the corrected form — labelled, not presented as the deployed
source, which is not public. §4 derives the property that separates them and proves it numerically. §5 is the per-fill
accounting the current docs specify, because it interacts with the bug.

================================================================================
§1  The parameter, as documented pre-fix
================================================================================

From `docs.rujira.network/strategies` (captured June 2026), verbatim:

    **Set the skew:** This defines the shape of the liquidity inside the range; you can keep it uniform, or skew more
    towards the center or the edges.
    - For stable pairs like wBTC/BTC, you probably want most of the liquidity very close to the center of the range which
      you would likely set to be 1 wBTC = 1 BTC, but it allows you to still have some liquidity to catch the wider wicks.
    - For a volatile pair like BTC/USDC, you might want to overweight the end of the range, so you sell more BTC when price
      gets closer to the top, and buy more when price gets closer to the bottom. This would increase your average sell price
      if the price moves out of your range by the top, and lower your average buy price if the price moves out of your range
      by the bottom.

From the April 2026 launch article, verbatim:

    Custom Skew lets you shape how liquidity is distributed inside your range. You can keep it balanced, concentrate it
    closer to the middle, or push more of it toward the edges.

Range and sign, per the reporting of Panda Security (2026-11-12), which states it from the integration docs: skew is a
**"distribution slope", valid between −2 and 2**, and integrators are told to use `0` unless deliberately building an
advanced strategy. `0` = uniform. Positive and negative move liquidity toward opposite ends.

**That is the entire public specification of the parameter.** There is no published formula. Which is the first finding in
this folder: a value between −2 and 2 that re-prices every quote a position publishes was documented only by its *intent*.

================================================================================
§2  The rest of the curve, which is textbook concentrated liquidity
================================================================================

From the current CCL page (`/core-products/rujira-amm/custom-concentrated-liquidity-ccl`), verbatim:

    Indicative buy quote  = Internal price × (1 − Spread ÷ 2)
    Indicative sell quote = Internal price × (1 + Spread ÷ 2)

    Tightness Factor = Lower boundary ÷ Upper boundary

    Average buy price  ≈ √(Internal price × Lower boundary)
    Average sell price ≈ √(Internal price × Upper boundary)

Those square roots are the giveaway, and they are worth reading carefully: they are the closed forms of a
liquidity-density curve integrated in `√price` space. With density `L(q)` over `[P_lo, P_hi]`:

    x(p) = ∫_p^{P_hi} L(q) / (2 q^{3/2}) dq        (base)
    y(p) = ∫_{P_lo}^{p} L(q) / (2 √q)    dq        (quote)

For constant `L` this gives `x = L(1/√p − 1/√P_hi)`, `y = L(√p − √P_lo)`, and the VWAP of a full pass down to `P_lo` is

    Δy / Δx = (√p − √P_lo) / (1/√p − 1/√P_lo) = √(p · P_lo)

which is exactly the documented "average buy price". **So CCL, with a uniform shape, is a Uniswap-v3-style fixed range, and
the entire arithmetic of the contract is built on `√price`.**

That is the crucial fact for §3-§4: everything in this code is expressed in `√q`, `1/√q`, `q^{3/2}` — except, allegedly, the
shape function.

================================================================================
§3  The shape function: reconstructed defective form, and the corrected form
================================================================================

Not verbatim. This is the weight that matches FailSafe's description — *"a linear weight function ... asymmetric around the
range midpoint"* — written in Rust, next to the version that satisfies §4. Both are what an implementer would plausibly write;
only the first is what the finding describes.

    // ---------------------------------------------------------------- defective
    // Linear in PRICE. "How much liquidity at this price level", ramping
    // from 1-k/2 at the bottom of the range to 1+k/2 at the top.
    fn skew_weight_linear(price: Decimal, low: Decimal, high: Decimal, skew: Decimal) -> Decimal {
        let mid  = (low + high) / TWO;
        let span = high - low;
        ONE + skew * (price - mid) / span
    }

    // ---------------------------------------------------------------- corrected
    // Linear in LOG price. Symmetric about the range's GEOMETRIC midpoint,
    // which is the only midpoint the √price algebra knows about.
    fn skew_weight_log(price: Decimal, low: Decimal, high: Decimal, skew: Decimal) -> Decimal {
        let geo_mid = (low * high).sqrt();
        let span    = (high / low).ln();          // ln(high) - ln(low)
        ONE + skew * (price / geo_mid).ln() / span * TWO
    }

and where the weight is consumed, in both versions, identically:

    /// Liquidity actually deployed at price level `q` for a position whose
    /// nominal liquidity is `l0`. Everything downstream integrates this.
    fn density_at(q: Decimal, pos: &Position) -> Decimal {
        pos.l0 * skew_weight(q, pos.low, pos.high, pos.skew)
    }

    fn base_at(p: Decimal, pos: &Position) -> Decimal {
        integrate(|q| density_at(q, pos) / (TWO * q.powf(1.5)), p, pos.high)
    }
    fn quote_at(p: Decimal, pos: &Position) -> Decimal {
        integrate(|q| density_at(q, pos) / (TWO * q.sqrt()), pos.low, p)
    }

Three observations about why the defective form is not merely "a different but valid shape":

  (a) it is **not normalised**: `∫ w` over the range differs between the two forms, so the same `l0` deploys a different
      amount of capital depending on which end you measure from;
  (b) its derivative is constant in price, so `dL/dq = k/span` — but `q` spans multiplicatively (92,000→118,000 is
      ln 1.283 ≈ 0.25), not additively, so a constant absolute ramp is a *steep* ramp in log space near the bottom and a
      *shallow* one near the top;
  (c) it is antisymmetric about the **arithmetic** midpoint and therefore not antisymmetric about the **geometric** one,
      which is the defect §4 quantifies.

Note what is *not* claimed: that the deployed code looked exactly like this. What is claimed is that any implementation
matching the finding's description — a weight linear in price — has property (c), and (c) is sufficient to leak.

================================================================================
§4  The invariant: mirror symmetry about the geometric midpoint
================================================================================

A shape parameter is supposed to say *where inside the band the liquidity sits*, without changing what the band is worth
relative to a flat curve. In `√price` space the two sides of a position are mirror images about the geometric midpoint of the
range: a level `q` above the middle pairs with `m²/q` below it (`m = √(P_lo·P_hi)`), because buying at `√(p·P_lo)` and
selling at `√(p·P_hi)` are the same distance apart in log terms. Therefore:

    INVARIANT (shape neutrality)
        for all q in [P_lo, P_hi]:   w(q) + w(m²/q) = 2

If it holds, the position's bid ladder and ask ladder are the same ladder, and a taker has no systematically better side. If
it fails, they are different ladders and the difference is free money for whoever notices.

Measured, BTC/USDC 92,000–118,000, `m = √(92,000 × 118,000) = 104,203.06`:

      k      p        m²/p      w_lin(p)+w_lin(m²/p)−2     w_log(p)+w_log(m²/p)−2
    +1.0   96,000   113,083              −0.0353                     0.0000
    +1.0  100,000   108,560              −0.0554                     0.0000
    +1.0  104,203   104,181              −0.0621                     0.0000
    +1.0  108,000   100,519              −0.0570                     0.0000
    +1.5  100,000   108,560              −0.0831                     0.0000
    +1.5  104,203   104,181              −0.0932                     0.0000
    +2.0  104,203   104,181              −0.1243                     0.0000
    −1.5  104,203   104,181              +0.0932                    −0.0000

The log-linear weight passes exactly (it is antisymmetric in `ln q` by construction). The price-linear weight fails by up to
**12.4% at the maximum documented skew**, i.e. ~6% per side — against a spread of 0.10%–0.30%. That is the "systematic
misplacement" in the finding's title, and the size of the hole.

A second, equivalent way to state the same failure — and the one that explains "unbalancing" a position: once the density
varies with price, the contract must invert `(x, y) → internal price`. With a constant-density inverse (the closed form in
§2), the inverted price is wrong by the amount the weight deviates:

    k=+1.5, true internal price 105,000  →  inverted 100,258   (−4.5%)
    k=+2.0, true internal price 105,000  →  inverted  98,642   (−6.1%)
    k=−1.5, true internal price 105,000  →  inverted 109,676   (+4.5%)

So the position quotes around a price it does not hold (§2's "indicative quotes around the internal price"), and its ladder
is anchored in the wrong place — a 4-6% anchor error behind a 0.3% spread.

================================================================================
§5  The per-fill accounting, and how it interacts
================================================================================

The current docs specify the yield split exactly, so it can be audited independently of the shape function:

    Position fee parameter = Spread × Yielding
    Amount set aside per fill = Tokens received × Position fee parameter ÷ 2

    ... permits Yielding up to 98% of the Spread, rather than 100%. This is to avoid any capital leaking out of the
    principal due to rounding; the remaining 2% is compounded inside the position.

Two things follow. First, the per-fill fee is computed on **tokens received**, not on realised profit against acquisition
cost — the docs are explicit that CCL "does not calculate an exact share of every trade's economic profit against acquisition
cost". So a mispriced fill still pays the LP its 0.075%, which is why an extraction campaign looks, in the position's
accounting, like *successful market making with poor inventory outcomes*: income accrues, principal bleeds. Second, the 2%
retention exists precisely to stop principal leaking through rounding — the team had already reasoned about leak-at-the-
margin, at the 1e-2 scale, while the shape function was leaking at the 1e0 scale.

================================================================================
§6  What was patched, in code terms
================================================================================

Per Rujira's 12 November update, the replacement FIN contract **removes the skew parameter**, "adds fixes to stabilise Custom
Concentrated Liquidity", and restores users' CCL positions. In code terms that is:

    - `skew` deleted from the position struct and from the create/deposit message schema
    - `density_at(q) = l0` — the constant-density curve of §2, which is provably neutral under §4
    - existing positions re-created with the uniform weight, deposit amounts recomputed from `(x, y)` at the current price

Deleting the knob makes §4 unstateable: with `w ≡ 1`, `w(q) + w(m²/q) = 2` for every `q` and every range. That is the safest
possible resolution of a shape bug, and the fact that it was chosen over shipping `skew_weight_log` tells you how much
confidence the team had in the rest of the shape path.
