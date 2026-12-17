Omnipair V1 — the borrower liquidates himself, and the AMM pays for it

name  : Omnipair V1 (Solana, GAMM: unified AMM + lending) — folder omnipair
date  : exploited 2026-12-14 from 21:34 UTC (~80 minutes) · V1 set to reduce-only 22:46 UTC · post-mortem pending as of 2026-12-17
impact: ~$155,000 (CertiK) to ~$165,000 (Omnipair) across 26-27 pools in 11 markets (META, OMFG, AVICI, stORE, TRCH1, cbBTC, …); effective swap price off by up to 16.8x versus fair in a single TRCH1 transaction
type  : bad-debt write-off mutates the AMM's pricing reserves, and liquidation is callable by the borrower for free — price manipulation through the liquidation path, monetised by the next swap in the same transaction
src   : https://github.com/omnipair/omnipair-rs @ main (84a8ef7, unchanged since the exploit; program omnixgS8fnqHfCcTGKWj6JtKjzpJZ1Y5y9pyFkQDkYE)
        instructions/lending/liquidate.rs — src.md §1-2 · state/user_position.rs decrease_debt — §3 · state/pair.rs + spot/swap.rs — §4
        no public patch: fix section below · PoC: poc.md

## The design, and the one invariant it forgot

Omnipair's GAMM puts a constant-product AMM and a lending market in the same account: `pair.reserve0` and
`pair.reserve1` are both the curve that prices swaps and the liquidity that borrowers draw from. The protocol is
oraceless; collateral health is judged on a symmetric EMA (and a directional EMA for dynamic LTV), while swap
execution uses spot reserves. Bad debt is socialised on LPs by writing it off against the pool.

That last sentence is where the money is. Writing bad debt off against the pool means editing the curve — and
the curve's reserves are the swap price. The protocol needed a rule that a write-off is an accounting event,
priced in a unit the curve does not use. Instead, `decrease_debt` subtracts the forgiven amount from the debt
token's swap reserve (src.md §3):

    DebtDecreaseReason::WriteOff(_) => pair.reserve0 = pair.reserve0.checked_sub(amount).unwrap_or(1),

and `handle_liquidate` adds the seized collateral to the other side's swap reserve (src.md §2b):

    pair.reserve0 = pair.reserve0.checked_add(collateral_to_reserves).unwrap();

Two lines, one transaction, and the price has moved by the size of the debt. Worse, `unwrap_or(1)`: when the
write-off exceeds the reserve, the reserve is silently set to 1 rather than the transaction failing.

## Why nothing stops it: liquidation is free and self-service

`Liquidate` takes `payer: Signer` and `position_owner: AccountInfo` constrained only by
`address = user_position.owner` (src.md §1). Nothing requires the liquidator to be a third party, and nothing
requires them to pay the debt: this liquidation does not transfer any debt token in — it writes the debt off and
seizes collateral. The `validate()` function checks only that the position has debt. So the borrower is the
cheapest liquidator of their own position, and the manoeuvre costs rent and fees.

The health check that gates liquidation uses the pessimistic EMA price (src.md §2a), a deliberately slow
average, but the swap that follows uses spot reserves. Any gap between the two is exploitable by design; the
liquidation path just made the gap enormous and free.

## What the attacker did

Across 26-27 pools, repeatedly, often inside one transaction: provide liquidity, borrow against collateral,
withdraw or drift the position over the liquidation threshold, liquidate it themselves, then swap against the
curve the liquidation had just bent. Andrew Seb's on-chain breakdown of the META-USDC pool shows tokens bought
at roughly $4-5 and sold at about $25.90 in one sequence; CertiK's TRCH1 example measured a 16.8x divergence
between effective and fair price within a single transaction. In the worst case the write-off clamps the debt
reserve to 1, which turns the pool into a nearly free claim on the other side, limited only by the cash reserve
that has to pay out.

The loss is LP money on both counts: the erased debt was cash the LPs had lent, and the swap paid out of the
LPs' cash reserve.

## Blast radius and response

Eleven markets, 26 pools on Omnipair's count, 27 on CertiK's, ~$155-165k total. Omnipair set every V1 market to
reduce-only at 22:46 UTC on 2026-12-14 — no new borrows, no new LP deposits, withdrawals and repayments still
open — and reported the incident to SEAL 911; a post-mortem and LP recovery plan were still pending on
2026-12-17. The attacker's wallet FMQP49PYahLMyMmRKzLuJ3tM6KddWZ1JDhjTgUZLYc5X was funded the same day, and
proceeds were split across Ethereum, BNB Smart Chain and Zcash.

## Fix

No patch exists in the public repository: `omnipair-rs` was last pushed 2026-08-16, four months before the
exploit, and the V1 program is frozen in reduce-only mode rather than repaired. The properties a fix must hold
are nevertheless clear from the code:

- a write-off must not move the swap reserves. Track bad debt in a separate accounting field (and socialise it
  when LPs exit), leaving `reserve0/reserve1` to change only through swaps and liquidity events;
- if seized collateral must enter the pool, do it as a liquidity event with the curve's own invariant applied
  and the resulting LP claim minted — never as a bare `reserve += x`;
- `checked_sub(...).unwrap_or(1)` should revert. A reserve of 1 is not a degraded state, it is a total
  mispricing, and the silent clamp converts an arithmetic anomaly into an exploitable price;
- a liquidator must not be the borrower. Requiring `payer != position_owner`, or requiring the debt to be
  repaid by the caller (the standard model), removes the free option;
- test across instructions, not just inside them: "price before liquidation ≈ price after liquidation" is the
  assertion the fuzz suite did not have.

## Timeline (UTC)

    2026-12-14 21:34  first exploit transaction; the same pattern is repeated across pools for ~80 minutes
    2026-12-14 22:46  Omnipair sets all V1 markets to reduce-only; new borrows and LP deposits stop
    2026-12-15 04:57  incident confirmed publicly; ~$165,000 across 26 pools, SEAL 911 engaged
    2026-12-15        CertiK publishes an independent estimate of ~$155,000 across 27 pools and the 16.8x
                      TRCH1 pricing gap; proceeds traced to Ethereum, BSC and Zcash
    2026-12-17        post-mortem and LP recovery plan still unpublished; V1 remains reduce-only
