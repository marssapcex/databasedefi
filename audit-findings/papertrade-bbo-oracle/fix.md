Papertrade — what was actually changed, and why none of it is a fix

§1 there is no patch, §2 the four things that did change, §3 why the holdback does not close the hole (arithmetic),
§4 what would close it and what it would cost, §5 the honest reading of "not a flaw in the mechanism".

================================================================================
§1  There is no patch

No commit, no PR, no verified contract diff, no advisory. The contracts are proxied and unverified, so even a bytecode
change would be hard to attribute; the team's public response was a statement and parameter changes. Anything described
below as a "fix" is either a parameter move (announced, not published as values), an operational gate, or a documentation
change — and the docs say so themselves: the oracle still has "no maximum-deviation, time-weighted-price, or lookback
breaker", one month after the incident.

================================================================================
§2  What actually changed, in order of evidence quality

**(1) Open-interest caps tightened — announced, partially observable.** 11 October 15:42 UTC: "we began the process of
tightening up oi caps both onchain and at the relayer level". The mechanism is a market keeper with per-asset, per-side
caps that revert opens exceeding them, plus minimum margin and minimum position value. No published values, so the
magnitude is unknown from public sources. This is the change that matters most, because it directly reduces the notional a
manipulator can deploy per position — but it is a parameter with an owner, not an invariant.

**(2) A holdback band in the payout curve — published, in the docs ("contract set 2").** Two curves, switched by an
off-hours keeper: standard holds back up to ~1.2 bps across a 0.75–6 bps band, off-hours up to ~2 bps across 0.3–10 bps.
Properties worth noting: the holdback is zero and flat at both band edges, its slope stays below 1, and it applies only to
winning closes. The off-hours curve's 0.3–10 bps window brackets the incident's typical move — the launch-day activity was
a Saturday evening, which is precisely a "quiet hours" window, so the curve that would have applied is the 2 bps one.

**(3) Operational levers, pre-existing — confirmed in both doc sets.** `Exchange.pauseMarket(instrumentId)` permanently
retires a market: captures the current BBO, blocks opens, and lets closes and liquidations settle at the frozen price. A
guardian can also engage a global opens gate (only the owner can lift it). Plus a relayer that decides what it will relay.
These existed at launch; what changed after launch is the willingness to use them, and the 16 October note that leverage
and caps will be progressively lowered before Hyperliquid maintenance windows, with a possible permanent freeze.

**(4) A parameter unrelated to security.** LP reward cap $5M → $10M (scheduled 17 October 18:45 UTC): the threshold above
which LP gains are distributable to stakers. It changes who gets paid, not who can be robbed.

================================================================================
§3  Why the holdback does not close the hole

Take the launch-day move and apply the post-incident off-hours curve. Mid move 3.5 bps (2,507.35 → 2,506.475, say), band
0.3–10 bps, width 9.7, u = (3.5 − 0.3)/9.7 = 0.330:

    holdback = 6.085 × 9.7 × 0.330² × (1 − 0.330)³ = 6.085 × 9.7 × 0.1089 × 0.3008 ≈ 0.193 bps
    move_used = 3.5 − 0.2 − 0.193 = 3.107 bps  instead of 3.3 bps after the deadband alone

So the friction added against a 3.5 bps manipulation is ~6% of the move. Against the 11.6 bps move on the final batch it is
at most 2 bps, i.e. ~17%. The deadband (0.2 bps) and holdback (≤2 bps) are second-order against moves of 10–20 bps, and the
formula's own design makes the haircut *shrink* as the move grows — the larger the manipulation, the closer to 90% of raw
PnL the attacker keeps.

The point is not that these controls are worthless. They are the difference between "profitable at 1 bps" and "profitable
at 3 bps". They do not change the sign of the trade for anyone willing to move the book by 10 bps, and the incident
demonstrates that moving it by 10 bps costs ~$50K of fees against ~$245K of payout.

================================================================================
§4  What would close it

**An independent reference price.** Hyperliquid's own perp system computes an oracle price as a weighted median across
centralised exchanges and a mark price that blends the book with other venues, updated roughly every 3 seconds; it does
not settle on a single venue's inside quotes. Using that (or a blend of BBO mid and it) with a deviation check — "revert
if BBO mid is more than X bps from the reference" — removes the single-book lever entirely. Cost: the "zero slippage,
zero funding" purity of paying exactly the quoted mid, and a new dependency on an external price. Analysts raised exactly
this after the incident; Papertrade did not adopt it.

**Time-weighting.** A TWAP of the BBO over N seconds, or requiring the quoted mid to have been stable for k blocks before
it can settle a close. Attack cost rises from one order to sustained pressure for the averaging window. Cost: an oracle
that lags, which is a real problem at 1000× (0.1% = 1× margin) and would need liquidation logic built around it.

**Aggregate exposure per account.** The $10M per-position cap was defeated by thirty positions. A per-account,
per-instrument cap (or a cap on |long − short| per account) makes exposure bounded regardless of how it is sliced. This is
the cheapest change and requires no oracle work at all.

**Size-aware haircut.** Restore Rollbit's `term2 ∝ positionNotional`, or add a separate size term. The team's stated
objection is gas and state for many small positions — but a cap on concurrent positions per account solves that too, and
the current design converts "trade size" into "number of transactions", which is a fee, not a defence.

**A real breaker, tied to the LP.** If the LP's drawdown in a rolling window exceeds a bound, freeze opens (the
`pauseMarket` path already exists) instead of relying on a keeper noticing. The team's own docs describe the residual
risk; the missing piece is an automatic response to it.

================================================================================
§5  The honest reading of "not an oversight in the mechanism design"

That statement is defensible on its own terms: the docs listed BBO manipulation as an unresolved risk before launch, the
deadband and impact curve were designed for it, and the caps were set wide deliberately to survive launch congestion. The
team knew, and said so publicly, that anyone who moved the book could be paid by the pool.

What makes it an incident rather than a design cost is the sizing. Three numbers, none of them a bug:

    LP size                    ~$5M, growing only from user losses — i.e. the protocol's entire ability to pay winners
    per-position notional cap  $10M (30 concurrent → $297M observed)
    hedge cost to move 0.12%   ~$20M of ETH, ~$52K of fees over the day

A $5M pool paying out on $10M positions at 1000× against an oracle whose input can be moved for tens of thousands of
dollars is not a mispriced control, it is an inverted risk budget: the size of a single position exceeded the capital
available to settle it, and the constraint that should have bound both (aggregate exposure per account) did not exist.

Two further observations that belong in any honest account:

- **PAPER made the last batch profitable in a second currency.** A $450K loss minted 17.6M PAPER to the same wallet, and
  PAPER is a claim on LP overflow above the staker cap. "Gave the profit back to the house" and "was paid in a claim on
  the house's future earnings" are not mutually exclusive descriptions, and no address-level accounting of the return was
  published.
- **The counter was discretionary.** The thing that ended the eight-hour run was not a control in the contract; it was a
  human deciding not to relay, or a price that reverted. That is a real defensive layer at this stage of a protocol's life
  — and it is also exactly the kind of thing that cannot be audited, cannot be relied on for the next attacker, and does
  not scale. A venue that needs it has not solved the problem; it has bought time.

================================================================================
§6  What to carry forward

**Oracle-free pricing of a single book is a subsidy to whoever can move that book.** The question to answer before launch
is not "is the price feed trustworthy" (a precompile returning consensus state is) but "what does it cost to move the
input, and what does one unit of that movement pay out?" If the second number is larger than the first, the pool is a
standing offer.

**Haircuts that do not reference size are decoration.** A control parameterised by price movement only protects against
small moves; adding friction to small moves protects small profits. The only control that bounds loss is one that bounds
exposure, and exposure is additive across positions unless explicitly capped per account.

**Publish the parameters, not the intention.** "We tightened caps on-chain and at the relayer" is not auditable. A
published cap table (asset, side, cap, min margin, min notional) would have let anyone verify the post-incident posture —
and would make this folder's §2 a citation instead of a summary.

**When a protocol documents its own attack path, treat the documentation as a finding.** Papertrade's risk page names BBO
jitter, the one-tick variant, and the absence of a breaker. That is unusually candid, and it is also a to-do list. In this
corpus the same pattern appears in MISO (`F2` in the library comment) and in SPL Token-2022 (the "same wallet" assumption
written in prose but not enforced in code): the hazard was known, stated, and shipped.
