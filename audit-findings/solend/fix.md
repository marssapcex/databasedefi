Solend — four lines, and the ninety-eight minutes around them

§1 the patch, §2 why it is sufficient, §3 the operational response that made a $2M bug cost $16K, §4 what to carry
forward.

================================================================================
§1  The patch

`132d74cf171dac66f896c4009ad6836f8c0b3799`, deployed 2021-08-19 ~14:18 UTC, 1h38m after the first malicious
transaction:

    +   if &reserve.lending_market != lending_market_info.key {
    +       msg!("Reserve lending market does not match the lending market provided");
    +       return Err(LendingError::InvalidAccountInput.into());
    +   }

placed between the market-ownership check and the market-owner check. Nothing else changed. The commit message:
"Check reserve is owned by lending market".

================================================================================
§2  Why that is sufficient here

`reserve.lending_market` is written once, at `init_reserve`, and is immutable thereafter — there is no instruction
in the program that rewrites it. Comparing it to the caller's market makes the pair (reserve, market) a fact about
the reserve rather than an assertion by the caller:

    before:  authority = owner(supplied market)      attacker creates a market, becomes its owner
    after:   authority = owner(market in reserve.lending_market)   the market is fixed by the reserve

Since a market's owner is a single key, and the victim's reserves point at the victim's market, the only signer who
can now re-tune those reserves is Solend's own admin. The five checks that were already there stay, and are now
asked about the right market.

Residual, and not fixed by this patch: the instruction still takes `pyth_product_info`, `pyth_price_info` and
`switchboard_feed_info` and rewrites the reserve's oracle keys when they differ, validated against the market
(via `validate_pyth_keys` / `validate_switchboard_keys`). Post-fix the market is the real one, so this is gated by
the same authority — but the pattern "one instruction that can change both risk parameters and price sources" is
broader than it needs to be. Later versions split configuration changes into their own guarded paths.

================================================================================
§3  The response, which is the actual lesson

    12:40  attacker's first transaction
    13:21  detection — 41 minutes, by watching the parameters change on-chain
    13:50  mitigation — 1h10m, lending market frozen so no liquidation could execute
    14:18  fix deployed — 1h38m

The freeze is what capped the loss. At 12:40 the attacker had already written a 90% liquidation bonus into four
reserves; the only thing between that and $2M was whether anyone executed a liquidation before the parameters were
put back. Solend's team could not patch faster than an attacker can send a transaction, so they did the thing that
does not require a deploy: stopped the market. Every protocol with a pause authority should know, in advance, the
exact command and the exact multisig threshold to use it — here it was used within 70 minutes.

The $16K is the second half of the response, not part of the attack. Solend's own liquidation bot had executed five
liquidations at the forged bonus before the freeze; those users were made whole out of the bot's undue earnings with
a 2% premium. Paying for your own automation's mistakes is the right call and it is worth stating plainly: the
"loss" figure in this incident is a refund.

================================================================================
§4  What to carry forward

**Admin instructions need the parent, not just the owner.** For every privileged instruction, name the account
whose authority is being invoked and ask whether the caller supplied it. If yes, the instruction needs an
independent binding — here, the reserve's own record of its market. "The program owns both accounts" is not a
binding when the program lets anyone create one of them.

**Permissionless parents are the trap.** `NewLendingMarket` was a feature (anyone can run a market on the code) and
it converted every "is this a real market" check into a no-op. Same shape as Cashio's `bankman`: protocol code that
lets users instantiate configuration objects must assume those objects will be presented as official.

**Know your pause path before you need it.** 41 minutes to notice, 70 to stop, 98 to patch is a good outcome that
was decided by preparation. The window in which the attacker could have taken $2M was the same 98 minutes.

**Don't believe your own PoC.** The attacker's plan was sound and their execution was not: ten transactions, no
proceeds. Exploit tooling failing is common — which is also why "nobody exploited it" is not evidence a bug is not
real.
