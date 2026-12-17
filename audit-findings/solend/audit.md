Solend — an admin instruction that asked the caller which market it was an admin of

name  : Solend (now Save) — `token-lending` program, `process_update_reserve_config`
date  : 2021-08-19, 12:40 UTC. Detected in 41 minutes, mitigated in 1h10m, patched in 1h38m
impact: **$16,000 actually lost, ~$2,000,000 at risk, $0 stolen.** The attacker did not extract anything: they made almost every borrowing account liquidatable at a 90% bonus, and then could not execute the liquidations — Solend's own liquidation bot got there first, liquidated five users at the inflated bonus, and those users were refunded out of the bot's "undue earnings" with a 2% premium. That refund is the $16K
type  : broken authorisation in an admin instruction. `process_update_reserve_config` checks that the caller is the owner of *a* lending market — it unpacks whatever `lending_market_info` it is given, compares `lending_market.owner` to the signer, and derives the market authority from those same caller-supplied keys. It never checks that the reserve being modified belongs to that lending market. So the attacker created their own lending market (permissionless), became its owner, passed it alongside Solend's real USDC/SOL/ETH/BTC reserves, and signed as the owner of the market they had made
src   : `solendprotocol/solana-program-library`, `token-lending/program/src/processor.rs` at `6ab9d7b2f8b16a1fb907cd324202e88f2c46c66c` — pre-fix, verbatim in src.md §1; the fix commit `132d74cf171dac66f896c4009ad6836f8c0b3799` in §2
        fix: four lines — `if &reserve.lending_market != lending_market_info.key { return Err(LendingError::InvalidAccountInput.into()) }` — added before the market is unpacked. fix.md §1
        PoC: nothing published, nothing needed; the attacker's ten transactions are public and the report names them. poc.md §1-§3 reconstructs the sequence and shows which check each parameter change passed through

## What the instruction was supposed to enforce

`UpdateReserveConfig` is the risk-parameter dial: liquidation threshold, liquidation bonus, borrow rate, fees. On
Solend it is reachable only by the protocol's own admin key. The program's model is that the admin authority of a
lending market signs, and the market vouches for its reserves — so a reserve can only be re-tuned by whoever
controls *that* reserve's market.

The implementation inverted the arrow. It took the market as an input, verified the signer owned the input, and
never asked whether the reserve was in it.

## Pre-fix code, and the missing line

Verbatim from `processor.rs` at `6ab9d7b2` (src.md §1 has the whole function):

    let mut reserve = Reserve::unpack(&reserve_info.data.borrow())?;
    if reserve_info.owner != program_id {
        ...
        return Err(LendingError::InvalidAccountOwner.into());
    }

    let lending_market = LendingMarket::unpack(&lending_market_info.data.borrow())?;
    if lending_market_info.owner != program_id {
        ...
        return Err(LendingError::InvalidAccountOwner.into());
    }
    if &lending_market.owner != lending_market_owner_info.key {
        msg!("Lending market owner does not match the lending market owner provided");
        return Err(LendingError::InvalidMarketOwner.into());
    }
    if !lending_market_owner_info.is_signer {
        msg!("Lending market owner provided must be a signer");
        return Err(LendingError::InvalidSigner.into());
    }

    let authority_signer_seeds = &[
        lending_market_info.key.as_ref(),
        &[lending_market.bump_seed],
    ];
    let lending_market_authority_pubkey =
        Pubkey::create_program_address(authority_signer_seeds, program_id)?;
    if &lending_market_authority_pubkey != lending_market_authority_info.key {
        ...
    }

Every check is internally consistent and none of them binds `reserve` to `lending_market`. The reserve is only
checked for *ownership by the program*, which every Solend reserve satisfies, including the ones being attacked.
The authority-PDA derivation in the last block looks like a strong check and is not one: it derives an address from
the attacker's market and compares it to an address the attacker supplied, so it validates the attacker's own
arithmetic.

The missing line, from the fix:

    if &reserve.lending_market != lending_market_info.key {
        msg!("Reserve lending market does not match the lending market provided");
        return Err(LendingError::InvalidAccountInput.into());
    }

## What the attacker changed, and what actually cost money

Per the incident report and the on-chain transactions, three parameters on the USDC, SOL, ETH and BTC reserves:

    liquidation_threshold   80  →  1     (almost every borrower instantly liquidatable)
    liquidation_bonus        5  →  90    (liquidator takes 90%, i.e. the attacker, if they got there first)
    min_borrow_rate          0  →  250   (debt grows at 250% APY, pushing accounts over the line)

~$2M of borrow positions became liquidatable at a 90% bonus. The attacker then failed to land any liquidation: the
transactions either did not simulate or lost the race. Solend's own bot ran and liquidated five users — at the
bonus the attacker had set — which is why the incident has a real, if small, loss figure attached and why that
figure is not theft but collateral damage caused by the protocol's automation obeying a forged configuration.

## Honest assessment

This is the smallest loss in the corpus and one of the two or three most instructive, because the failure is purely
authorisational and the rescue was operational rather than technical.

Three things are worth keeping:

  - **"Owner of a market you supplied" is not an authority check.** The question the program needed to answer was
    "is this reserve governed by this market", and it answered "does this market have an owner who signed" — a
    property of the attacker's own object.
  - **The 41 minutes are the finding.** Solend noticed the parameter changes on-chain and shut borrowing down
    before any liquidation landed. Without that monitoring the same bug is a multi-million-dollar event with the
    attacker as the liquidator, and no code change would have arrived in time.
  - **The patch is correct but narrow.** The same class — a program instruction that authorises against a
    caller-supplied parent account — recurs in Solana code constantly. The fix here is not a pattern, it is one
    `if`. A review checklist item ("for each admin instruction, which account is the root of authority and can the
    caller create it") is what generalises.
