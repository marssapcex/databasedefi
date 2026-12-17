Omnipair V1 — proof of concept

No exploit script was published by Omnipair, CertiK or the attacker; the post-mortem was still pending on
2026-12-17. What exists is enough to reconstruct the mechanism exactly, because the program is open source and
every step is a permissionless instruction of the deployed V1 program
(omnixgS8fnqHfCcTGKWj6JtKjzpJZ1Y5y9pyFkQDkYE). The reconstruction below is a code-level walkthrough with a
hypothetical pool; the two numbers that are facts come from the incident: 26 pools (Omnipair) / 27 (CertiK),
~$155,000-$165,000, and a 16.8x gap between effective and fair swap price in one TRCH1 transaction.

On-chain facts

  attacker wallet       FMQP49PYahLMyMmRKzLuJ3tM6KddWZ1JDhjTgUZLYc5X, first funded the same day
  window                2026-12-14 from 21:34 UTC, roughly 80 minutes, repeated inside single transactions
  affected markets      META, OMFG, AVICI, stORE, TRCH1, cbBTC and others — 26-27 pools across 11 markets
  containment           2026-12-14 22:46 UTC all V1 markets set to reduce-only
  proceeds              split and bridged out to Ethereum, BNB Smart Chain and Zcash; blocked from Solana exits
  reported example      META-USDC: tokens bought at ~$4-5 and sold at ~$25.90 in the same sequence
  program state today   reduce-only: no new borrows, no new LP deposits; withdrawals and repayments only

The sequence, per instruction

  1. add_liquidity (optional but reported) — gives the pool USDC the attacker intends to borrow, and a position
     from which they can later withdraw.
  2. add_collateral + borrow — open a position sized to the borrow limit. The borrow limit is
     liquidation_cf x (BPS - LTV_BUFFER_BPS) / BPS, i.e. 5% below the liquidation threshold, so the position is
     born ~5% away from liquidatable (src.md §1, §2a).
  3. remove_collateral / price drift — push the position over the liquidation threshold, measured at the
     pessimistic EMA price (src.md §2a). The threshold moves with the directional EMA, which the README
     documents as dropping immediately on a new low, so a single swap or a collateral withdrawal is enough.
  4. liquidate(self) — the liquidator is any signer and the position owner is only constrained to equal the
     position's owner, so the attacker calls liquidate with payer == position_owner. No debt token is paid in:
     the instruction never touches the debt vault (src.md §1). It writes off the whole debt of the insolvent
     position and rewrites both swap reserves (src.md §2b, §3).
  5. swap — trade against the curve the liquidation just bent. The swap's only invariant is
     reserve0 * reserve1 >= last_k with last_k read at the start of that same instruction (src.md §4), so it
     cannot detect that k and the ratio were changed one instruction earlier.

The arithmetic the code guarantees (hypothetical pool, no fees)

  Starting pool: reserve0 = 1,000 META (collateral), reserve1 = 10,000 USDC (debt token), spot 10 USDC/META.
  Position: 30 META collateral, 9,000 USDC debt, now insolvent at EMA price.

  liquidate:
    debt_to_writeoff            = 9,000 USDC                     (insolvent -> write off all)
    pair.reserve1               = 10,000 - 9,000 = 1,000        (WriteOff branch, src.md §3)
    collateral_base             = 9,000 * 1,000 / (10,000 - 9,000) = 9,000 META
    collateral_with_penalty     = 9,000 * 1.03 = 9,270, clamped to the 30 META the borrower has
    caller_incentive            = min(0.5% * 9,000 = 45, 30) = 30 META -> the attacker, as liquidator
    collateral_to_reserves      = 0
    reserves after              = 1,000 META / 1,000 USDC       -> spot 1.0 USDC/META, 10x below fair
    debt after                  = 0                             -> the 9,000 USDC stays in the attacker's wallet

  swap 1,000 USDC in:
    amount_out = 1,000 * 1,000 / (1,000 + 1,000) = 500 META     -> effective 2 USDC/META vs 10 fair
    500 META is paid out of cash_reserve0, the LPs' side of the pool.

  Net: the attacker keeps the borrowed 9,000 USDC, gets 30 META back as liquidator, and buys 500 META at a
  fifth of its price — against 30 META of seized collateral. The LPs fund the difference.

  The clamp case is worse: if the written-off debt exceeds reserve1, the code does
  pair.reserve1.checked_sub(amount).unwrap_or(1), silently setting the reserve to 1. With reserve1 = 1 and
  reserve0 = 1,000, a swap of 10 USDC returns 10 * 1,000 / 11 = 909 META. A 90x price inversion is available in
  one instruction pair, bounded only by cash_reserve0 — which is why 26-27 pools lost an average of ~$6,000 each
  rather than everything, and why CertiK could see a 16.8x effective-vs-fair spread on TRCH1.

Why the fuzzing and the two audits did not catch it

  Liquidation is exercised by the Ackee Trident suite (audits/ackee/trident-tests/fuzz_lending/lending/
  liquidate.rs) as a single instruction against a random position, and the invariants it checks are the
  protocol's own: k never decreases on a swap, solvency per position. The exploit is a property that crosses
  instructions inside one transaction — liquidate, then swap — with the attacker on both sides (borrower and
  liquidator). Nothing in that suite asserts "the price after a liquidation must still be the price before it",
  which is the property that was violated.
