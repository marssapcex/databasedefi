Rujira AMM Strategies (CCL) — a weight that is not symmetric in the variable the rest of the math lives in

name  : Rujira (THORChain App Layer), Custom Concentrated Liquidity strategy inside **FIN**, the on-chain order book on
        THORChain's CosmWasm app layer. BTC/USDC market
date  : attack discovered on the evening of **2026-11-10**; Rujira's first public update 2026-11-11; recorded by DefiLlama as
        2026-11-11
impact: **~$200,000** — ~**$175,000** from positions run by **Liquidy Finance**, ~**$25,000** from other users.
        Same figure at SlowMist, Defimon and DefiLlama; nobody has published a tx hash or attacker address.
        DefiLlama classifies it **Protocol Logic / Swap Logic Flaw**. Rujira says all losses will be reimbursed and that the
        upgraded FIN contract **removes the skew parameter entirely**
type  : **pricing bug in a configurable liquidity curve — a real logic defect, not a governance or key compromise.** No
        access-control bypass, no stolen admin role, no oracle failure: the attacker traded against quotes the contract
        computed, using a parameter the protocol had shipped and documented. The curve was correct at `skew = 0` and wrong for
        the values the protocol invited users to choose
status: **source not public.** The FIN contract source for the affected version could not be located: `thorchain/*` on GitHub
        carries no app-layer contract code (18 repos, none of them FIN), and the Kujira-era org `Team-Kujira` exposes no
        contract repo either — only chain code and APIs. Rujira has published no post-mortem. This folder therefore quotes
        **the documented specification verbatim** (src.md §1-§2), reconstructs the defective weight **to the letter of the
        description in FailSafe's audit finding** (src.md §3), and states the invariant that any implementation of that
        description must break (src.md §4). Everything numeric in poc.md is labelled as a model calibrated to the public
        parameters, not as a replay of the attacker's transactions (poc.md §7)

## Verdict: the knob was the bug

Rujira's own description of the incident is one sentence: an attacker "exploited an issue with the CCL skew calculations",
using it to "unbalance existing BTC/USDC CCL positions", following "a sharp price spike in the BTC/USDC market" and "a surge
in trading activity across the orderbook". Both details matter. This was not a drain; it was a **trade**, executed many
times against mispriced quotes, and it needed a price move to work.

The public record contains one precise statement of what was wrong, in FailSafe's audit of **FIN v2.1.1** — a medium-severity
finding, marked *resolved*, titled:

    "Linear SCL skew misprices positive-skew ranges and enables systematic LP extraction"

with the description that a **linear weight function, asymmetric around the range's midpoint**, meant positive skew pushed
liquidity "in opposite directions on the ask and bid sides", so that "sophisticated takers can detect this systematic
misplacement and route flow" through the misweighted side.

**Rujira has not confirmed that the November exploit used that exact finding.** It is, however, the only public description of
a skew defect in this code, it matches Rujira's own wording ("skew calculations", positions "unbalanced"), and — this is the
part that makes the folder worth writing — the defect it describes is not a corner case. It is algebraically forced: **a
weight linear in price cannot be symmetric about the range's midpoint in the space where concentrated liquidity is defined**,
and being symmetric is exactly what "shape the liquidity but leave the market neutral" means.

## Why linear-in-price is wrong, in one line

Concentrated liquidity lives in **√price** space. Over a range `[P_lo, P_hi]` with liquidity density `L(q)`:

    base held   x(p) = ∫_p^{P_hi} L(q) / (2 q^{3/2}) dq
    quote held  y(p) = ∫_{P_lo}^{p} L(q) / (2 √q)    dq

With constant `L` these integrate to the textbook `x = L(1/√p − 1/√P_hi)`, `y = L(√p − √P_lo)`, and the position's average
buy and sell prices are the geometric means `√(p·P_lo)` and `√(p·P_hi)` — which is precisely the formula in Rujira's own CCL
documentation (src.md §2). So the natural variable is `√q`, or equivalently `ln q`.

A shape function must therefore satisfy one property to be neutral: **mirror symmetry about the range's geometric midpoint**,

    w(p) + w(m²/p) = 2 · mean,   m = √(P_lo · P_hi)

A weight linear in **price**, `w(q) = 1 + k(q − m_lin)/(P_hi − P_lo)`, does not satisfy it, and the violation grows with |k|.
Numerically, for a BTC/USDC range of 92,000–118,000 and the documented legal range `k ∈ [−2, 2]` (src.md §1):

    k      w(p) + w(m²/p) − 2   at the mirror pair closest to mid
    +1.0   −0.062
    +1.5   −0.093
    +2.0   −0.124
    −1.5   +0.093

i.e. at the maximum legal skew the two sides of the book are weighted ~6% differently from each other where the mathematics
says they must be identical. The equivalent weight linear in `ln q` satisfies the test exactly (src.md §4, poc.md §3). That
asymmetry is the finding, and it is why the auditors called the extraction "systematic" rather than opportunistic.

## The economics: a basis-point spread cannot pay for a percent-level price error

    CCL spread setting on the affected market   ~0.10% – 0.30% of price (documented range)
    protocol (maker) fee                        0.025%
    price error introduced by the asymmetry     ~2% – 5% of price at k ∈ [1, 2]  (model, poc.md §4)
    winner                                      whoever is on the favoured side, repeatedly
    losers                                      LPs — of which the largest was a professional market maker

The spread is the only thing standing between an LP and a taker who can see a mispriced quote, and the spread is 10–50×
smaller than the error. The position does not need to be drained; it needs to be **traded against** a few dozen times, in
the direction the curve favours, with a price move in between to re-arm it — which is exactly the sequence Rujira described
(a spike, then a surge of activity).

## Do not confuse this with the September incident

Six weeks earlier, on 2026-09-26, FIN was exploited through the **position-transfer function**: an attacker transferred a CCL
position they did not own. That one affected a single Rujira-owned position, involved no user funds, and was fixed at the
**base layer** in THORChain v3.21 (block 28,366,100). Rujira explicitly said then that the exploit was "not related to CCL's
trading logic itself".

This folder is about a different failure, in the trading logic, in a different component of the same contract. The two
incidents are separated here because most secondary coverage is not careful about it, and because the pair is itself the
lesson: a contract that survives an access-control bug can still be broken by its own arithmetic.

## Honest assessment

**This is the corpus's cleanest example of a bug that only exists in the parameter space.** `skew = 0` reduces the weight to
a constant, and at a constant weight the CCL math is exactly the textbook concentrated-liquidity range — correct to the last
decimal, and the version everybody tests. Every reported incident with a curvaceous liquidity feature looks like this: the
auditor's property test runs on the default, the documentation tells integrators to keep the knob at zero, and the code path
that nobody exercises is the one with the second-order economics.

**The protocol's own documentation was a warning label.** Rujira told integrators to use `0` "unless you are deliberately
building an advanced strategy", and the FAQ framed skew as a way to "overweight the end of the range" for volatile pairs.
Nothing in the docs said the shape function was neutral only in log space. A user who selected skew = 1.5 — a legal,
documented, UI-exposed value — was unknowingly configuring a curve that leaks to anyone who reads it.

**"Remove the parameter" is the right call, and it is also an admission.** The upgraded contract deletes skew rather than
fixing the weight. With no public post-mortem, the reason is not stated; the plausible reading is that a shape parameter
which requires every integrator to reason in log space in order to be safe is not a parameter worth keeping. What is lost is
the feature; what is gained is that the curve is now provably neutral, by construction, for every position.

**What cannot be verified here, and is therefore not claimed:** the deployed Rust, the exact arithmetic, whether the
exploit used the FailSafe finding or a different skew defect, the attacker's transactions, and the precise per-trade
extraction. The evidence supports "a documented shape parameter produced quotes inconsistent with the position's own
inventory, and a taker could farm the difference". Anything more specific would be invention.
