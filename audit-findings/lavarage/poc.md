Lavarage — on-chain trace (no code PoC; the program is closed-source)

No proof of concept is published and none can be reproduced from source, because Lavarage's on-chain program is
not public (see audit.md, "Source"). What follows is the trace itself: the sequence and the numbers, taken from
Lavarage's notification and from chain-data reporting by Crypto Briefing / Stalkchain Research and Crypto News.
It is recorded here as evidence, not as a reproduction.

Attacker wallets (named by Lavarage in its 2026-12-15 statement)

    Solana   Dmbku99KBVBeoHDgZtksc8Ax7JQArScrGzykPRXLgrgU   first transaction 2026-12-14 21:12:28 UTC
    Solana   Bk3W5GEaDu8uKqNkPHnoUntRRxDirt1jbzUZVhBjprvs   4,511.7 SOL received at 22:34 UTC
    Ethereum 0xD2D5da7720c368D08c97B78199fAE2488E492cd1   182.98 ETH in, 183 ETH to Tornado Cash

Pool outflows

    2026-12-14 21:12:28  first transaction on the attacker wallet
    2026-12-14 21:38     first large withdrawal
    ~21:38-21:50        3,321 SOL moved out in about twelve minutes
    2026-12-14 22:59     final transfer; 20 transfers, all from the pools to one address
    total               ~3,352 SOL + 72,403 USDC, ~$258,000 at ~$55.5 SOL, ~$262,000 as quoted

Protocol state at the time

    TVL ~$315,000 about twenty minutes before the attack -> the drained amount is ~80% of everything held
    affected            lending portion of the SOL pool and of the USDC pool only
    unaffected          traders' open positions, their collateral, and the ability to sell and to repay
    mode after          every V1 pool reduce-only; liquidity providers may withdraw, borrowers must repay in
                        full before withdrawing collateral

Step sequence, as reconstructed from the trace and the reported mechanism

    1. the attacker wallet is created and funded at 21:12:28 UTC (three days after the Hylo exploit; no verified
       connection between the two);
    2. reserves that the protocol uses to compute swap prices are pushed inside a transaction, so the derived
       price for the asset no longer reflects its real value (reporting cites a 16.8x spread in effective price
       within one transaction involving TRCH1; the same reports cover Omnipair and do not attribute the factor to
       Lavarage specifically);
    3. the protocol settles the withdrawal at the distorted valuation, paying out from the lending side of the
       pool rather than from anything the attacker supplied;
    4. repeat across both pools; the SOL leg takes ~12 minutes, the USDC leg finishes at 22:59 UTC;
    5. proceeds consolidate into one Solana address, bridge to Ethereum, and are deposited into Tornado Cash
       between 03:26 and 03:58 UTC on 2026-12-15 (183 ETH); part is sent to centralised exchanges.

What would confirm the mechanism: a decompiled or verified build of the Lavarage program, and the reserve reads
of the pricing instruction at slot of 21:38 UTC. Neither exists publicly. Until then the pricing-reserve
statement rests on the protocol's own post-incident wording and on the reported price spread, not on code.
