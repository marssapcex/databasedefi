Solend — ten transactions, and why each of the six pre-fix checks let them through

Everything here is on Solana mainnet and public. §1 the transactions and addresses, §2 the step-by-step with the
authorisation traced, §3 what the attacker tried and why nothing was extracted, §4 what is reconstruction.

================================================================================
§1  The transactions
================================================================================

Attacker: `5ELHytHM4cvKUPCWX8HPwkwtw3J866Wtexdpo8PPxp2u`.
Solend lending program: `So1endDq2YkqhipRh3WViPa8hdiSpxWy6z3Z6tMCpAo`.
Port Finance (the other target, unsucceeded): `Port7uDYB3wk6GJAw4KT1WpTeMtSu9bTcChBHkX2LfR`.
Attacker's lending market: `cREgLF54…msyM` (created in the first Solend transaction of the sequence).

    tx 1        create lending market (attacker as owner), 12:40 UTC
    tx 2        update_reserve_config — SOL reserve
                signature ... `USfM4hoy…CeSC`
    tx 3-9      update_reserve_config on the remaining reserves (USDC, ETH, BTC and others),
                and accompanying setup: authority accounts, oracle accounts left untouched
    tx 10       first liquidation attempt (did not land)

    the attacker also sent one transaction to Port Finance; it failed, and Port was unaffected.

================================================================================
§2  Step by step
================================================================================

**Step 1 — create a lending market.** `NewLendingMarket` requires an owner key and a quote currency; there is no
gate. The attacker is now the owner of `cREgLF…`, a market the program itself created and therefore "owns" in the
sense the victim's market is owned.

**Step 2 — call `update_reserve_config` with the victim's reserve and the attacker's market.** Accounts:

    reserve                    = Solend's real SOL reserve        (owner = lending program ✓)
    lending_market             = cREgLF…, the attacker's          (owner = lending program ✓)
    lending_market_authority   = PDA(cREgLF…, bump)               (derived ✓, because it derives from cREgLF…)
    lending_market_owner       = 5ELHyt…                          (== cREgLF….owner ✓, and is a signer ✓)
    pyth_product/price,
    switchboard_feed           = the reserve's existing oracle keys, so the two `if` blocks are skipped

The four checks in §1 of src.md all pass, because three of the six accounts are the attacker's own and the fourth
(reserve) only has to be *owned by the program*. The fifth — the authority derivation — is self-referential: it
computes `create_program_address([cREgLF…, bump])` and compares it against a key the attacker passed in, having
computed the same value off-chain. It proves the attacker can do arithmetic.

Then: `reserve.config = config; Reserve::pack(...)`. The SOL reserve's parameters are now whatever the attacker
passed.

**Step 3 — repeat on every other reserve.** Same instruction, same attacker market, different `reserve_info`.
USDC, ETH, BTC.

**Step 4 — the parameters set.**

    liquidation_threshold   80  ->  1     a borrow position becomes liquidatable almost immediately
    liquidation_bonus        5  ->  90    whoever liquidates keeps 90% of the seized collateral
    min_borrow_rate          0  ->  250   debt accrues at 250% APY, forcing positions over the line

The intent is unambiguous: make every borrower liquidatable at a bonus that would pay the attacker ~90% of ~$2M,
and be the liquidator.

**Step 5 — attempt to liquidate, and lose.** The liquidation transactions did not succeed — either failing
simulation or losing the account-lock race. Meanwhile Solend's own liquidation bot, running against the same
forged parameters, liquidated five users. Those five are the $16K.

================================================================================
§3  Why the loss is $16K and not $2M
================================================================================

    12:40   parameters changed on-chain
    13:21   Solend's monitoring notices (41 minutes)
    13:50   borrowing/liquidation mitigated — the lending market is frozen (1h10m)
    14:18   patched program deployed (1h38m)

    attacker's proceeds                    $0
    at risk (borrow positions)             ~$2,000,000
    executed liquidations                  5, all by Solend's bot, at the forged 90% bonus
    affected users' loss                   ~$16,000 of collateral, valued at the inflated bonus
    resolution                             refunded from the bot's undue earnings, plus a 2% premium
    net loss to users                      $0

So the report's "$16K" is the size of a reimbursement, not the size of a theft. The attacker's return was zero —
the exploit was an authorisation bug whose exploitation was racing a bot that was already pointed at the same
positions.

================================================================================
§4  Reconstruction vs replay
================================================================================

    verified from source    the pre-fix function (src.md §1) and the four-line patch (src.md §2)
    verified from reporting transaction signatures, account addresses, parameter values, timings, the $16K refund
    reconstructed here      the mapping of each check to "why it passed", and the ordering of the ten transactions.
                            Quadratic/Helius/superteam reports give the sequence and the named transactions; the
                            per-transaction parameter payloads for the middle transactions were not fetched
                            individually, so the aggregate change (80/5/0 → 1/90/250) is reported, not per-tx.

A pre-fix build and a scratch lending market reproduce this in a validator in a few minutes; that is the cheapest
possible confirmation of the finding, and no published PoC was needed to write this.
