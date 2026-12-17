Peraire-Bueno — Omakase, step by step, against the code

No PoC repository exists; the maneuver ran on mainnet in April 2023 and is described in the superseding
indictment, in the trial record, and in the court's opinion of 2026-11-16, which is the source for the sequence
below. Each step is mapped to the relay code in src.md. The two brothers are referred to here as the smart money,
which is what they were: the operation was a trading operation whose edge was reading other people's order flow,
not a cryptographic break.

The pieces

    the lure        transactions placed in the public mempool, written to look like the swaps sandwich bots hunt
    the target      bots that sandwich: buy immediately ahead of a large pending swap, sell immediately after it
    the blind spot  the bots' sandwich bundles are private — builders see them, the proposer sees only a header
    the instrument  a validator of their own, plus a relay that would reveal a payload on request
    the profit      the difference between what the bots paid for tokens and what those tokens were worth

Step 1 — the lure (public, and meant to be seen)

    Eight transactions were published to the public mempool, each shaped like the victim order a sandwich bot
    wants: a swap large enough that moving the price ahead of it pays for the gas. The bots are automated; they
    see a pending swap, price the sandwich, and submit a bundle containing their buy, the swap, and their sell.

    In code terms nothing here is exotic: these are ordinary transactions, and — as the court later stressed —
    they were executed on chain within about a minute. They were not withdrawn.

Step 2 — the bundles form, out of sight

    Searchers send bundles to builders, not to the chain. A builder folds many bundles into a block, and offers
    only a header (a summary with a block hash) to the relay. The relay offers that header to the proposer of the
    slot. The body — the transactions, including the bots' sandwich buys and sells — is supposed to stay sealed
    until the proposer signs the header.

    The smart money's positions here are: they know a block full of sandwiches is being built (they built the lure
    that attracted them), and on the slot where their validator proposes, they will be offered that block's header.

Step 3 — the request that should have been checked

    The proposer signs the header and posts it to the relay's getPayload endpoint. The handler (src.md §1) does
    this, in order:

      - resolve the proposer pubkey from the validator index in the body;
      - verify the signature over `payload.Message()` — the header the proposer itself supplied;
      - comment: "Once the signature is verified, we know the proposer is committed to this bid";
      - fetch the payload by `payload.Slot()`, `proposerPubkey`, `payload.BlockHash()`;
      - `api.RespondOK(w, getPayloadResp)`.

    The header they signed had its parent root and state root set to zero — fields that make the block impossible,
    and fields the handler never reads. The block hash field was left correct, which is all the lookup needs. The
    relay hands over the builder's payload, containing the bots' private bundles, and the smart money now knows
    every transaction in it.

    This is the bug in one line: the relay verified that the proposer had signed *something*, and never that it had
    signed *the thing the relay was about to reveal*.

Step 4 — the block that actually goes out

    Publication is not part of that response path. It happens afterwards, in a goroutine, with the error dropped,
    behind an env var that can disable it (src.md §2, §3). So the proposer is free to do something else with the
    slot. The smart money built a block of their own:

      keep  the bots' buys — the transactions that push the token up
      swap  the lure out, and in its place put their own sells into the inflated price
      drop  nothing else that mattered

    Their block goes out; the builder's block does not. The bots' buys land at the top of a price their own
    purchases created, the smart money's sells absorb that demand, and when the bots' sell leg arrives there is
    nothing left to sell into. Losses reported at roughly $25,000,000, inside one 12-second slot.

Step 5 — the cost side

    The validator that proposed a block and did not get it included is penalised. Here that was about 1 ETH, a few
    thousand dollars, against the proceeds — the entire economic argument for the maneuver: the penalty for a
    missed proposal is bounded and small, and the information in the missed block was worth millions. That
    asymmetry, not any missing `require`, is what made the strategy rational.

Why the sequence needed all three of the relay's properties

    no field check      signing a zeroed header still returned the payload (src.md §1, §4)
    async publication   the payload could be revealed without the block being published (src.md §2)
    an optional switch  publication was a feature that could be turned off, not an invariant (src.md §3)

    Remove any one and the trade stops working: with the field check the forged header is rejected; with
    publish-first the payload cannot be seen without the block going out; with publication mandatory the forged
    header is worthless because the relay publishes regardless. Flashbots shipped the second of the three the next
    day (fix.md).

The part that is a market, not an exploit

    The bots were not running a public service. They were extracting value from other people's pending swaps, and
    the court said so: sandwich trading is "a controversial practice", legal on Ethereum, and the operators were
    "running sandwich trades of their own when they got caught". The maneuver was aimed at them specifically
    because they had committed capital to a strategy that depends on being able to predict what lands next — and
    that prediction was the thing the relay was supposed to protect.
