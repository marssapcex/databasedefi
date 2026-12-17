Papertrade — two legs, one price, and the arithmetic that paid

The attacker published no tooling; the account did not need any. §1 the two-leg construction, §2 the settlement
reproduced from the published formula (exact match to CertiK's figures), §3 why size did not enter the haircut, §4 the
economics of moving the book, §5 the final batch and the counter, §6 what is verified.

================================================================================
§1  The construction

Two accounts of activity, two venues, one loop:

    leg 1  (Papertrade, HyperEVM)   open a synthetic position at the current BBO mid, up to $10M notional per position,
                                    margin × leverage; 1000× available, 500–660× used
    leg 2  (Hyperliquid, HyperCore) buy or sell ETH in size on the venue whose inside quotes are the oracle input,
                                    moving the mid by 1–20 bps
    leg 3  (Papertrade)             close at the new mid; PnL settles against the Martingaler LP, subject to deadband,
                                    impact haircut, 2% win fee
    leg 4  (Hyperliquid)            unwind the inventory at roughly the price it was acquired

For a long: leg 2 is a buy, leg 3 closes higher. For a short: leg 2 is a sell. The same account does both, in sequence,
because the oracle is a snapshot of a book it is allowed to touch.

**Recorded instance (position 72098).** Opened 2026-10-10 21:41:36 UTC with 20,000 USDC margin at 500× = $10M notional
at $2,506.45 (bid 250640 / ask 250650). Closed 21:47:36 UTC at $2,510.85 (bid 251080 / ask 251090). Six minutes,
+17.355 bps.

================================================================================
§2  The payout, reproduced from the v1 formula

Inputs: entry 2506.45, exit 2510.85, notional 10,000,000, `baseRate` 0.10, `rateMultiplier` 15,000,
`positionMultiplier` 483.979 (ETH), `referenceNotional` 100,000, win fee 2%.

    deadband  = floor(250645 / 50000) cents = 5 cents = $0.05   (integer, in $0.01 quote units)
    move      = (|2510.85 − 2506.45| − 0.05) / 2506.45 = 4.35 / 2506.45 = 0.00173550  (17.355 bps)
    rawPnl    = 10,000,000 × 0.00173550                              = 17,355.223523 USDC
    term1     = 1 / (0.00173550 × 15,000)                            =  0.038414
    term2     = 100,000 / (10⁶ × 0.00173550 × 483.979)               =  0.119057
    scale     = 0.90 / (1 + term1 + term2)                           =  0.777560
    haircut   = 1 − scale                                            = 22.2440%
    adjusted  = 17,355.223523 × 0.777560                             = 13,494.728986 USDC
    win fee   = 2% of adjusted                                       =    269.894580 USDC
    net       =                                                        13,224.834407 USDC

These are exactly the figures CertiK records for the same position from the receipts (raw 17,355.223523, adjusted
13,494.728986, fee 269.894580, net 13,224.834407). The published formula, the documented parameters and the on-chain
settlement agree to the last digit — which is the strongest available statement that the deployed code did what the docs
said, and that the loss is a *designed* payout rather than a bug.

================================================================================
§3  Why the size did not enter the haircut

`term2` uses `referenceNotional = 100,000` — a constant — where Rollbit's original uses the position's notional.
Consequence, same prices, same parameters:

    notional   $10,000,000   raw 17,355.223523   haircut 22.2440%   net 13,224.834407
    notional      $500,000   raw    867.761176   haircut 22.2440%   net    661.241720   ← 1/20th for 1/20th the size

The haircut **percentage** is identical; the **dollars** scale linearly with exposure. Under the original formulation a
$10M position would have carried a larger haircut than a $500K one — that is exactly the property the team removed,
documented in src.md §3, and it is what made a $10M position a $10M-sized weapon instead of a $10M-sized liability.

================================================================================
§4  The economics of moving the book

    10:00 ET (14:00 UTC)  launch
    18:01–18:02 ET        buy ~6,060 ETH on HL → mid +~$3 (+0.12%)
    18:03 ET              sell ~5,210 ETH → mid −~$3.50
    19:13 ET (23:13 UTC)  30 ETH shorts, 660×, ~$9.9M each = $297M notional, entry 2507.35
                          sell ~6,590 ETH over three minutes → mid 2504.40 (−11.6 bps)
    22:31 ET (02:31 UTC)  the shorts are liquidated at 2509.95 for −$450K

Cost of leg 2 over the day: ~$231.84M of ETH turnover across 10,427 fills, ~$52K of Hyperliquid fees, plus the
inventory risk between legs (which is real — the position is naked on Hyperliquid while the Papertrade leg is open).

Revenue per close, from the formula: a $10M position and a 0.12% move pays ~$9.4K net; a 3.5 bps move pays ~$2.6K; the
observed sequence at 22:01–22:04 (longs then shorts, ~$200M of notional per flip) paid +$168K then +$97K per the public
trace. 337 settled ETH positions, 296 of them profitable, typical hold ~98 seconds.

The structural reason this was arbitrage rather than gambling: at 1000×, **0.1% of price equals 1× the margin**. The
deadband is 0.02% of that. So every manipulation large enough to matter (0.1%+) is worth between 0.5× and 1.5× the
margin of the position it is applied to — and the position size is capped only per position, not per account.

The size arithmetic is the whole incident: 30 × $9.9M = $297M under a $10M cap. Directional OI headroom was ~$1B per
side, so the aggregate fit comfortably.

================================================================================
§5  The last batch, and the "counter"

The 30 shorts were opened at 23:13 UTC at 2507.35 with the mid driven to 2504.40 — an 11.6 bps favourable move worth
~$245K net at the formula above. **The close never settled.** Three hours and eighteen minutes later, on 2026-10-11 at
02:31 UTC, all thirty were liquidated at $2,509.95: −$450K, and 17.6M PAPER was minted to the same account, because
PAPER is minted from realised losses.

Two readings, both consistent with the public record and neither proven:

  - **Operational gating.** Papertrade said on 11 October that it had tightened caps "onchain and at the relayer level";
    all trades go through the protocol's relayer. Refusing to relay one account's closes would look exactly like this.
    The most-cited third-party reading (butler, 2026-10-11) is explicitly a guess: "my guess is the team blocked
    0x2025's closes to stop the attack. this is a temporary fix".
  - **Price reversion.** ETH's mid came back above $2,509.95 while the position sat open; any close after that is a
    loss, so holding it changes nothing. A position that cannot be closed profitably is simply an open losing position.

The liquidations themselves were public and permissionless — the protocol's own liquidation path executed the shorts,
not a privileged call. What distinguishes "counter" from "liquidation" is only whether the owner *could* have closed at
a profit and chose not to; nothing on-chain in the published trace settles that.

================================================================================
§6  Verified, observed, derived

    verified against spec    the pricing path (§src.md §1), the settlement formula and parameters (§src.md §2-§3), and
                             the settled amount for position 72098 — reproduced above to the last digit
    observed on-chain        position 72098's receipts, the precompile values 251080/251090, the 17.355 bps move, the
                             five withdrawals totalling 2,479,206.694038 USDC against 1,200,100.502854 of deposits,
                             the −$450K liquidation and the 17.6M PAPER mint
    reported, not verified   the count of 337 settled positions / 296 profitable closes (CertiK's aggregation), the
                             $231.84M turnover and ~$52K fees (The Block's aggregation of HL fills), the claim that the
                             profits were returned through new accounts, and the LP's $5M → $2.4M drawdown
    derived here             §4's per-close economics and the "30 × $9.9M = $297M" framing of the cap, and the two
                             readings of §5. All arithmetic above is reproducible from the published parameters
    explicitly unresolved    whether the 30-short close was refused by the relayer or simply unprofitable, and whether
                             the trader is the same party across the "new accounts" the team describes

Note on the evidence: CertiK is careful that no single transaction proves manipulation — 62 of the 296 profitable closes
fall within one second of a same-account Hyperliquid fill, and only 10 of those include aggressive (taker) fills. The
manipulation case rests on the *aggregate*: 296/305 wins at ~98-second holds, $231.84M of contemporaneous turnover on the
venue that supplies the price, and the operator's own acknowledgement that BTC and ETH BBO manipulation attempts occurred.
