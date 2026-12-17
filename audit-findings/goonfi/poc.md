GoonFi V2 — the trade, reconstructed from chain data

No runnable PoC exists: GoonFi's program is closed-source, and the incident was a live oracle-driven trade rather
than a contrived one, so there is nothing to compile. What follows is the on-chain sequence plus the arithmetic
that the quoted code in src.md produces, so the mechanism can be checked against the numbers.

Reported figures (mixbytes incident note, 2026-03-28; cross-checked against the attacker wallet's transactions)

    market              GOON/USDC-side pool with a WSOL vault; oracle feed quoted in USD per WSOL
    oracle path         82.70  ->  2.658  ->  near zero / zero, within the same window
    worst transaction   4,096 USDC in, 1,539.27 WSOL out of the GoonFi vault
    exit                the 1,539.27 WSOL sold on BisonFi for 127,286 USDC
    total                ~$254,000 taken across the transactions; no flash loan, no borrowed capital
    participants        the wallets that followed the collapse were arbitrage/MEV searchers taking the same
                        mispriced liquidity; they did not cause the feed to move

The arithmetic, and where it should have stopped

    implied fill price   4,096 / 1,539.27           =  USDC 2.661 per WSOL
    market price at the time (exit)                 =  USDC 82.70 per WSOL   (127,286 / 1,539.27)
    discount                                        =  about 31x
    profit on the one trade                         =  127,286 - 4,096  =  USDC 123,190
    at the true price, 4,096 USDC buys ~49.5 WSOL; the vault handed out 1,539.27

Now walk src.md against it:

  1. the fill price is `bid_price` — the first 8 bytes of the oracle account (§1, §5). It read 2.658, so the
     program priced WSOL at 2.658 USDC. Nothing in `read_oracle_prefix` (§5) range-checks the value, so 2.658 is
     accepted; nothing in `calculate_quote_price` (§3) checks it either — the only test there is
     `price_update_slot + maximum_quote_age < current_slot`, i.e. staleness, and the update was fresh.
  2. `reserve_tolerance` should have caught a 96.8% move away from the last traded baseline. It did not, because
     the check is `if reference == 0 || market.reserve_tolerance == 0 { Ok(()) }` (§1) — the deployed market had
     the tolerance unset, so the branch returned Ok before comparing anything.
  3. `quote_limit` should have caught the execution price. It did not, because `if market.quote_limit != 0`
     gates the whole block (§2) — at 0, the limit is the identity function.
  4. the vault paid out at the resulting `quote_amount`, and the same 1,539.27 WSOL was worth 127,286 USDC one
     hop later on a venue that was pricing off a healthy feed. The loss is the difference between the two.

What a rejected version looks like, using only the fields the market already stores

    reserve_tolerance = 10_000   (1%)   -> |2.658 - 82.70| * 1e6 = 80,042,000  >  1% * 82.70 * 1e6 = 827,000
                                          ReservePriceToleranceExceeded, transaction reverts
    quote_limit       = 10_000   (1%)   -> the same comparison via quote_deviation_within_limit, reverts
    price == 0 or price below a floor   -> no check exists in the program; this is the gap that remains even
                                          after configuring the two fields, because a move *toward* a price of
                                          zero is adverse for the vault only in one direction and the tolerance
                                          is measured against the last traded price, not against an external
                                          reference

That last line is the part worth carrying to other venues: an "adverse move" bound is not a sanity bound. It
compares the new price to the previous one, so it can be walked down in steps, and when it is unset it protects
nothing. A price floor — or a required second source agreeing within a bound — is a different check and neither
GoonFi build appears to have had it.
