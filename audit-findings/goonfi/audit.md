GoonFi V2 — the oracle said 2.658 and the guard was switched off

name  : GoonFi V2 (Solana: goonuddtQRrWqqn5nFyczVKaie28f3kDkHWkHtURSLE, GoonFi AMM) — folder goonfi
date  : 2026-03-28
impact: ~$254,000 — vault WSOL sold at a collapsed oracle price, one transaction taking 4,096 USDC to 1,539.27 WSOL and out for 127,286 USDC
type  : oracle price collapse with no sanity bound — the reserve-tolerance and execution-price-limit checks exist in code, are gated on non-zero config, and the deployed market had them unset; the tolerance also only measures drift from the last traded price, never plausibility
src   : goonuddtQRrWqqn5nFyczVKaie28f3kDkHWkHtURSLE, binary as originally deployed at slot 448984043 (decompiled reconstruction) — src.md §1-5
        instructions/swap.rs (price read, tolerance gate, quote_limit gate) · state/market_v2.rs (fields, staleness-only validation) · instructions/quote.rs · utils/helpers.rs
        no patch public; the on-chain program was upgraded 2026-10-06 to fix the reported bugs

## What the program does with a price

GoonFi is an on-chain AMM whose quoting engine sits in a program-owned oracle account rather than reading Pyth
directly. A swap passes the market, the vaults and the oracle account; the program reads the first 16 bytes of
that account as `bid_price` (bytes 0-7) and `ask_price` (bytes 8-15), plus an update slot at 16-19, a spread
multiplier at 20-23 and a timestamp from byte 24. `MarketPricingView::calculate_quote_price` then computes the
fill from that price, the vault balance, the trade size and the market's tier configuration, and the vault pays
out the result.

Three things are worth noting before the incident:

- `calculate_quote_price` validates freshness, not value: the only test before pricing is
  `price_update_slot + maximum_quote_age < current_slot` → `StaleOraclePrice`. A price of 2.658 for an asset
  worth 82.70 is fresh, and therefore valid.
- an adverse-move guard exists, `reserve_tolerance`, compared against `bid_reserve_baseline` /
  `ask_reserve_baseline` (the last traded price, refreshed by a privileged account). It only counts a move
  *away* from the baseline, and the branch begins `if reference == 0 || market.reserve_tolerance == 0 { Ok(()) }`.
- an execution-price guard exists, `quote_limit`, and its whole block is wrapped in `if market.quote_limit != 0`.

Both configuration fields are plain `u64`s in the market body. No instruction in the program writes them, so
their value is whatever the market was created with — and on the affected market that value was zero.

## What happened on 2026-03-28

The WSOL/USD feed that GoonFi's quoting engine consumed went 82.70 → 2.658 → near zero. Whether that was a
publisher-side fault or a manipulated source, the program was in no position to tell the difference: it was
handed 2.658, the number was inside the freshness window, and every guard that could have rejected it evaluated
to `Ok(())`.

The first large trade took 4,096 USDC into the vault and sent 1,539.27 WSOL out — an effective price of
USDC 2.661 per WSOL against a market price of USDC 82.70, a discount of about 31x. That WSOL was sold on
BisonFi for 127,286 USDC, a clean USDC 123,190 for the trade. Wallets that arrived afterwards were arbitrage and
MEV searchers picking up the same mispriced liquidity; they profited from the collapse, they did not create it.
Total take is put at roughly $254,000, and there was no flash loan: the attacker's own capital was enough
because the price, not the capital, was doing the work.

## Why the guards did nothing

A guard that is off by default is documentation, not protection. The tolerance check reads as a 1%-style
invariant — `deviation * 1e6 > tolerance * reference` → `ReservePriceToleranceExceeded` — and against this
incident it would have rejected the transaction at any sensible setting: a 96.8% move against a 1% tolerance is
an 80,042,000 versus 827,000 comparison in the program's own fixed-point units. It never ran, because
`reserve_tolerance == 0` short-circuited it, and `quote_limit == 0` did the same to the second check.

The deeper problem survives configuring both fields: `reserve_tolerance` compares the new price to the *previous
traded price*, not to an external reference or to a floor. It is a smoothness bound. Walk the price down in steps
that each stay inside the tolerance and it follows the price to zero without complaint; take the first step from
a baseline that is already zero and there is nothing to compare against. What the program lacks is a
plausibility bound: `price > 0`, a floor relative to a second independent source, or a hard revert on any price
that implies the vault is selling at a fraction of its inventory value.

## Fix

The program was upgraded on 2026-10-06, and GoonFi's side of the fix is not public; osec.io reported the
decompiled pre-fix binary and its own responsible disclosure of a related $6.1M issue. From the pre-fix code, a
complete fix has to cover four things, only the first of which configuration alone addresses:

- set `reserve_tolerance` and `quote_limit` at market creation to non-zero values — a default of zero is a
  default of no protection, and the code should reject a zero tolerance when the market is initialised;
- add a hard plausibility check independent of the previous traded price: revert on `price == 0`, on a price
  below a configured floor, and on a price that deviates from a second source beyond a bound;
- make the "adverse move" definition symmetric or anchor it to an external reference, so a stepped decline
  cannot walk the price down inside the tolerance;
- fail closed: treat an unset guard as a disabled market rather than a permissive one. The `Ok(())` returned for
  `tolerance == 0` is the whole bug in one line.

## Timeline

    2026-03-28            WSOL/USD feed 82.70 -> 2.658 -> near zero
    2026-03-28            first large swap: 4,096 USDC -> 1,539.27 WSOL at an implied USDC 2.661/WSOL
    2026-03-28            the WSOL sold on BisonFi for 127,286 USDC; searchers follow the same mispricing
    2026-03-28            total loss put at ~$254,000; no flash loan used
    2026-10-06            on-chain program upgraded to fix the reported bugs (post-incident binary, not the one
                          analysed here)
