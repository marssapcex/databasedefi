Papertrade — the spec, since there is no source: pricing pipeline, settlement formula, and what the traces proved

Provenance. Papertrade's contracts are **not verified and not published**: `0x3997ffc8cbd281d4fc8d0548e505ae2fbbbd985a`
(PriceOracle implementation, HyperEVM chain 999) has no Solidity on the explorer, and CertiK's write-up says so outright —
"Original Solidity/build remains unverified". Everything below is therefore one of:

  A. **the developer-written spec, pre-incident** — `docs.papertrade.xyz/v1/…`, last updated 2026-10-06, preserved under
     `/v1/` after the team moved to "contract set 2". This is the closest artifact to pre-fix code: published by the
     authors, before the exploit, describing exactly what the contract does.
  B. **observed on-chain behaviour** — decoded receipts and historical traces (CertiK), which establish that the deployed
     code matches A.
  C. **disassembly** — collected bytecode, cited where the source-level claim matters.

No invented code, no invented commit. §1 pricing, §2 settlement, §3 parameters, §4 the risk the docs accepted, §5 what the
traces/lists show, §6 the change record (contract set 2).

================================================================================
§1  Pricing — the whole stack, from the v1 docs
================================================================================

    We use one of them, the **BBO precompile** at `0x000000000000000000000000000000000000080e`. Given a HyperCore
    asset index (on the current chain-999 deployment, BTC = `0` and ETH = `1`), it returns the current best bid and
    best ask on HL's native book:

    (bool ok, bytes memory result) = PRECOMPILE_BBO.staticcall(abi.encode(asset));
    (uint64 bid, uint64 ask) = abi.decode(result, (uint64, uint64));

    Papertrade's execution price is simply the midpoint:

    price = (bid + ask) / 2;

    That's the whole pricing stack.

Two properties matter for everything below. The input is `uint64` in **$0.01 quote units** (so `251080` = $2,510.80), and
the midpoint is computed as an **integer** — `251080` and `251090` average to `251085` = $2,510.85, with truncation toward
zero when the sum is odd. A single tick of inside-quote movement is therefore 1 cent, i.e. 0.04 bps at $2,500.

Note on asset indexes: the docs say BTC = `0`, ETH = `1`, which are Hyperliquid's **perp** asset indexes. Much of the
coverage of this incident calls it the "spot book". The precompile's contract is documented by Papertrade as "HL's native
book" without specifying spot versus perp, and the receiving code does not care — it takes whatever mid that index
returns. This folder does not assert spot; it asserts *a single book on a single venue*.

================================================================================
§2  Settlement — the formula the developers published (v1, pre-incident)
================================================================================

    adjustedPnl = rawPnl × scale
    scale       = (1 − baseRate) / (1 + term1 + term2)
    term1       = 1 / (move × rateMultiplier)
    term2       = referenceNotional / (10⁶ × move × positionMultiplier)
    move        = |exitPrice − entryPrice| / entryPrice

Three steps, in order, per the v1 page:

    1. Deadband.  The gain is measured as if the exit were 0.2 bps (entryPrice / 50000) less favourable.
    2. Impact.    The remaining gain is scaled by the formula above.
    3. Win fee.   2% of the scaled gain comes off.

and the documented note on where it lives:

    The exact implementation lives in `QueueLib.applyMarketImpact`; `move` there uses the exit price after the deadband.

================================================================================
§3  Parameters — explicitly "at launch"
================================================================================

    At launch both BTC and ETH use `baseRate = 10%`, `rateMultiplier = 15,000` and `referenceNotional = $100,000`,
    with `positionMultiplier` of 814.598 for BTC and 483.979 for ETH. So a winning close never keeps more than 90% of
    its raw gain before the win fee.

Two design statements from the same page, both relevant to the incident:

    In Rollbit's original formulation, `term2` scales with the actual position notional, so the haircut percentage
    grows with trade size. We can't carry that property at 1000× leverage: it would push traders toward many small
    positions (more trades, more state, more gas) ... Papertrade substitutes a per-instrument `referenceNotional`
    constant for the position size in `term2`.

    The curve also adds economic friction to small gains, including gains that may come from briefly distorting BBO.
    It is not a deviation check, however, and does not guarantee that a manipulation strategy is unprofitable.
    Papertrade accepts that residual risk when it reads BBO without a breaker.

The second is an accurate self-assessment, written before launch. The first is the decision that removed the only
control which made payouts scale sublinearly with size.

================================================================================
§4  The oracle's own validation, as documented
================================================================================

    `PriceOracle` reverts if the precompile returns zero or a crossed book (`ask < bid`), but it has no
    maximum-deviation, time-weighted-price, or lookback breaker. A non-zero, uncrossed but manipulated BBO can
    therefore be accepted for execution.

So the validation is: `bid != 0`, `ask != 0`, `ask >= bid`. Nothing else. Any uncrossed quote — including one produced by a
single resting order one tick inside the spread, which is the variant the docs call out themselves under "BBO jitter
risk" — becomes a settlement price.

================================================================================
§5  What the on-chain artifacts confirmed (observed, not spec)
================================================================================

Position `72098`, opened in `0xe639…f225` at 21:41:36 UTC on 10 October, block 48,202,020, log 4:

    margin 20,000 USDC, leverage 500×, notional $10,000,000, entry $2,506.45
    trace at open:    bid 250640 / ask 250650   → oracle returns 250645

Closed six minutes later in `0xb5bc…df42d`, block 48,202,386, log 10:

    exit $2,510.85
    trace at close:   Exchange → PriceOracle → precompile 0x080e
    precompile returns 251080 / 251090 → oracle returns 251085 → matches the recorded exit exactly

Disassembly of the collected runtime at the same block (CertiK, Figure 6): the BBO read is at PC `0x08f5`, the midpoint
arithmetic at `0x01ea–0x01f6`, matching the spec in §1. Two further positions were decoded to the same pattern:
`69035` (bid/ask 250580/250590 → 250585) and `71121` (250970/250980 → 250975).

This is what "verified" means in this folder: the deployed bytecode's price path agrees with the published spec, and the
settlement amounts agree with the published formula (§poc.md §2). What is *not* verified is the Solidity itself, so any
claim about code-level structure beyond the price path — storage layout, cap enforcement, queue accounting — rests on
observations, not on source.

================================================================================
§6  The change record — "contract set 2"
================================================================================

There is no patch commit, but there is a published diff: every changed page in the docs carries
"[Changed in contract set 2: how it worked before]" linking to the `/v1/` snapshot. The security-relevant change is in
the payout pipeline, which went from three steps to four and from one curve to two:

    + 2. Holdback. Inside the holdback band of the payout curve in force, the move is held back slightly further, and
    +    the gain is measured at that smaller move.
    +
    + move      = priceMove − 0.2 bps − holdback
    + holdback  = 3.597 × width × u² × (1 − u)²    standard curve, band 0.75 to 6 bps
    + holdback  = 6.085 × width × u² × (1 − u)³    off-hours curve, band 0.3 to 10 bps
    + width     = bandEnd − bandStart
    + u         = (priceMove − bandStart) / width

     - **Standard curve.** Holds back moves between 0.75 and 6 bps, by at most about 1.2 bps (at a 3.4 bps move).
     - **Off-hours curve.** Used on weekends and other quiet hours ... Holds back moves between 0.3 and 10 bps, by at
       most about 2 bps (at a 4.2 bps move).

A dedicated keeper switches between the two curves and can choose nothing else. The oracle in contract set 2 is
unchanged: the same BBO precompile, the same midpoint, and the same sentence about having no deviation breaker.
