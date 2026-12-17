Lavarage — lending reserves drained while swap pricing read the wrong pool

name  : Lavarage (Solana: leveraged trading, SOL/USDC staking pools with a lending side) — folder lavarage
date  : 2026-12-14 21:12 UTC (transfers complete 22:59 UTC) · attributed by Lavarage 2026-12-15
impact: ~3,352 SOL + 72,403 USDC ≈ $262,000 — the lending portion of both staking pools, ~80% of the protocol's TVL (~$315,000 at the time); open trading positions unaffected
type  : swap/reserve pricing — the reserves used to compute an asset's price are not the reserves the protocol settles against, so assets leave at a distorted valuation
src   : no on-chain program source is published (see Source below) — this write-up is from public reporting only; no code is quoted

## What happened

Lavarage lends against leveraged positions on thinly traded Solana tokens: stakers deposit SOL and USDC into
pools, a lending side of those pools funds traders' borrows, and stakers take the yield with a stated downside
buffer ("Downside protection (in normal cases)"). At 21:12 UTC on 2026-12-14 the lending side of both the SOL
and the USDC pool was emptied into one address. The first large withdrawal landed at 21:38 UTC, ~3,321 SOL was
out within about twelve minutes, and the USDC leg finished at 22:59 UTC — 20 transfers, all one-directional,
from the pools to that address.

Valued at the SOL rate in effect when the transfers were tallied (~$55.5), the outflow is about $258,000; the
figure most often quoted, from Lavarage's own notification plus the on-chain tally, is ~$262,000.

The protocol paused, kept selling and repayment open so live positions could be closed, and put every function
into reduce-only mode. The investigation went to SIRN (Solana Incident Response Network, run by Asymmetric
Research). Lavarage said affected stakers would be made whole and later offered the usual white-hat terms;
none of the funds came back. Proceeds were bridged Solana → Ethereum and mostly pushed through Tornado Cash in
183 ETH of deposits, with a remainder sent to centralised exchanges Lavarage asked to freeze.

## Mechanism, as far as it is public

Lavarage has not published a root cause. Two things are reported and consistent with each other:

- the loss was confined to the *lending* side of the pools — traders' open positions and collateral were not
  touched, and borrowers could still repay;
- the cause was in how the protocol derived swap prices from pool reserves: the reserves used for pricing did
  not match the reserves used for settlement, so the effective price of an asset inside a single transaction
  could be moved far away from its real value. Contemporaneous reporting cites effective prices differing by a
  factor of 16.8 within one transaction involving the TRCH1 token. Those reports cover Lavarage and Omnipair
  together and do not attribute the number to one of them, so treat the specific factor as unconfirmed for
  Lavarage.

The shape is the one that recurs in every pool-pricing incident in this repository: a price is computed from
state the attacker can change within the transaction (pool reserves, a vault balance, a cached rate), the
protocol settles at that computed price, and the gap between the computed price and the true value is paid out
of the pool. Nothing here required a flash loan or a Solana-level flaw; the position was opened, the reserves
were pushed, the withdrawal was taken, and the transaction closed at a valuation the protocol should have
rejected.

## Source

Lavarage's on-chain program is closed. The `pinedefi` GitHub organisation, which maintains the Lavarage
frontend and SDKs, publishes Go and TypeScript clients and no program source, and no verified or decompiled
build of the Lavarage program has been published by its team or by third parties at the time of writing. There
is therefore no `src.md`: quoting code from a frontend SDK would not show the defect, and inventing it would be
worse. The `poc.md` in this folder records the on-chain trace — what moved, in what order, at what prices —
which is the strongest evidence available without the program.

This is a reporting limitation, not a claim that the mechanism is speculative: the pool outflows, the
confinement to the lending side, and the pricing-reserve manipulation are all stated by the protocol or
reported from chain data. What is missing is the *line of code*, and that is exactly what would be needed to
say which check failed.

## Fix

No patch is public; the protocol is paused and in reduce-only mode. From the reported mechanism, the properties
a fix must hold:

- price from the same reserves you settle against, in the same instruction, with no second source;
- read reserves before and after the swap and reject any execution whose effective price deviates from the
  pre-swap spot price by more than a tight bound — the 16.8x-style distortion should be a reverted transaction,
  not a loss;
- separate lending liquidity from the pricing surface entirely, so moving a swap price cannot revalue a borrow
  or a withdrawal;
- cap per-transaction outflow relative to pool depth and rate-limit repeat withdrawals from the same block.

## Timeline (UTC)

    2026-12-14 21:12  attacker wallet's first transaction; lending side of the SOL/USDC pools begins draining
    2026-12-14 21:38  first large withdrawal; ~3,321 SOL out within about twelve minutes
    2026-12-14 22:59  final USDC transfer; 20 transfers total to one address
    2026-12-14 ~23:00  protocol paused; selling and repayment kept open; SIRN engaged
    2026-12-15 01:12  182.98 ETH (~$254,000) arrives at an Ethereum address
    2026-12-15 03:26-03:58  183 ETH deposited into Tornado Cash (three 1 ETH, eight 10 ETH, one 100 ETH)
    2026-12-15 09:12  scope narrowed to the SOL and USDC staking pools; open positions unaffected; stakers to be
                      reimbursed, funding source and schedule not disclosed
    2026-12-15       all V1 pools set to reduce-only; no technical root cause published
