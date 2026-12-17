Mango v3 — the position, step by step, against the code

There is no published proof of concept: the trade ran on mainnet on 2022-10-11, it was reconstructed by the
platform and later recited in the indictment, the CFTC complaint and the trial record, and the sizes that matter
were visible on chain in real time. What follows is that account mapped onto the code quoted in src.md — every
step is an ordinary instruction that the program was designed to accept.

The three moves the case turns on: fund both ends, walk the price up tick by tick, borrow out.

Step 0 — the setup

    two Mango accounts, one owner, ~$5,000,000 USDC deposited in total (the figure in the indictment).
    Nothing in the program ties accounts together: they are independent PDAs, and funding two of them with the
    same wallet is unremarkable (src.md §1-3: account creation, deposit).

Step 1 — both ends ("nạp 2 đầu")

    account A: long MNGO-PERP
    account B: short MNGO-PERP, roughly the same size

    The point of the pair is not profit; it is that a squeeze is expensive to the short and the short is also you.
    Whatever the price does, one side's loss is the other side's gain, so the cost of moving the market is
    bounded by fees and by the small net exposure left open. `get_val` (src.md §4) values each side separately at
    the oracle price, so the pair is deliberately *not* netted: the program has no concept of one owner's combined
    exposure.

Step 2 — walk the price up ("đẩy giá từng tick")

    MNGO traded on FTX, AscendEX and Serum. Mango's MNGO markets did not read those books directly — they read the
    `StubOracle`, a three-field account holding one price that Mango's admin key wrote (`set_oracle`, src.md §2),
    fed off-chain from those venues. So the squeeze is a two-stage attack on an ordinary order book:

      - buy the best ask on each venue; the next ask is higher; repeat.
      - every venue prints a higher last price, the off-chain aggregation moves, and the admin's cranker writes the
        new median into the stub account with a fresh timestamp.
      - `check_valid` looks only at the timestamp (src.md §7), so the new number is accepted immediately.

    The result is reported as roughly 13x within about 30 minutes (CFTC), described elsewhere as more than 1,000%
    inside 20. The exact path is dozens of small purchases, each one clearing one or two levels — which is why it
    looks like an ordinary buyer to any single venue's surveillance until the aggregate is examined.

Step 3 — the collateral, and the door it opened

    account A's long is now worth, at that price:

      base  = size × price                          (the position, revalued)
      quote = unsettled pnl at price + cash         (the paper profit, in the account's quote currency)

    and `get_health` adds both, weighted (src.md §5). The account's *equity* has not changed except by the paper
    gain; but the program treats that gain as collateral in the same instruction, with no settlement delay and no
    discount for how the price was reached. So:

      initial_health = cash + Σ (base × asset_weight + quote) + Σ (liabilities × liab_weight)  >= 0

    goes from "a $5M account" to "an account that can support a nine-figure borrow" purely by moving the number
    that `get_val` multiplies by.

Step 4 — borrow out ("rồi vay ra")

    withdraw with `allow_borrow = true`, repeatedly, across every asset the platform held: SOL, BTC, USDC, USDT,
    SRM. The gate is one inequality over freshly computed health (src.md §6); there is no per-token borrow cap, no
    cap per time window, and no check that the assets being withdrawn are related to the market whose price moved.
    More than $100,000,000 left the platform (charged as approximately $110,000,000).

Step 5 — the other leg

    Minutes later the MNGO price fell back. Account B's short was now deeply profitable — the mirror image of what
    had just been borrowed against, and again a paper gain that the program counts as collateral. That side was
    borrowed against too. The two accounts were then left with obligations the platform could not collect, and the
    bad debt landed on the protocol's lenders and on MNGO holders.

The costs the program did charge, and the one it did not

      paid      trading fees on both legs, funding on the perp pair, and the market impact of the squeeze
      paid      the short leg's loss while the price was up — real, and the reason the trade needed capital
      not paid  any penalty proportional to the *damage*: the program had no notion of a position whose collateral
                was created by its own owner's buying, and no rule that a borrow has to survive a price reversal.

What the numbers say about the design

    A platform whose solvency depends on one number must bound three things about that number: how fast it may move,
    who may move it, and how much can be borrowed against it. v3 bounded none of the three — freshness only. The
    rewrite bounds all three (fix.md): the price used for health is smoothed and delayed, borrows are capped per
    token per window, and collateral weights shrink as a bank fills. That is the technical content of the case, and
    it is why the trade was possible without touching a single line of code.
