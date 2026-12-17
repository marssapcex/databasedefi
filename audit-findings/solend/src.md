Solend — `process_update_reserve_config` as it stood the morning of 2021-08-19, and the four lines that closed it

Provenance. `solendprotocol/solana-program-library`, fork of the SPL token-lending program. Pre-fix: `token-lending/program/src/processor.rs` at
`6ab9d7b2f8b16a1fb907cd324202e88f2c46c66c`, fetched verbatim 2026-12-16 via `api.github.com`. Fix: `132d74cf171dac66f896c4009ad6836f8c0b3799`, "Check reserve is owned by
lending market", parent `871935cafc590bf1985bebfbc7e6399b153a5b40`. §1 is the function complete, §2 the fix hunk, §3 the two account structs the function relies on.

================================================================================
§1  The function, pre-fix, complete
================================================================================

    fn process_update_reserve_config(
        program_id: &Pubkey,
        config: ReserveConfig,
        accounts: &[AccountInfo],
    ) -> ProgramResult {
        validate_reserve_config(config)?;
        let account_info_iter = &mut accounts.iter();
        let reserve_info = next_account_info(account_info_iter)?;
        let lending_market_info = next_account_info(account_info_iter)?;
        let lending_market_authority_info = next_account_info(account_info_iter)?;
        let lending_market_owner_info = next_account_info(account_info_iter)?;
        let pyth_product_info = next_account_info(account_info_iter)?;
        let pyth_price_info = next_account_info(account_info_iter)?;
        let switchboard_feed_info = next_account_info(account_info_iter)?;

        let mut reserve = Reserve::unpack(&reserve_info.data.borrow())?;
        if reserve_info.owner != program_id {
            msg!(
                "Reserve provided is not owned by the lending program {} != {}",
                &reserve_info.owner.to_string(),
                &program_id.to_string(),
            );
            return Err(LendingError::InvalidAccountOwner.into());
        }

        let lending_market = LendingMarket::unpack(&lending_market_info.data.borrow())?;
        if lending_market_info.owner != program_id {
            msg!(
                "Lending market provided is not owned by the lending program  {} != {}",
                &lending_market_info.owner.to_string(),
                &program_id.to_string(),
            );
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
            msg!(
                "Derived lending market authority does not match the lending market authority provided"
            );
            return Err(LendingError::InvalidMarketAuthority.into());
        }

        if *pyth_price_info.key != reserve.liquidity.pyth_oracle_pubkey {
            validate_pyth_keys(&lending_market, pyth_product_info, pyth_price_info)?;
            reserve.liquidity.pyth_oracle_pubkey = *pyth_product_info.key;
        }

        if *switchboard_feed_info.key != reserve.liquidity.switchboard_oracle_pubkey {
            validate_switchboard_keys(&lending_market, switchboard_feed_info)?;
            reserve.liquidity.switchboard_oracle_pubkey = *switchboard_feed_info.key;
        }

        reserve.config = config;
        Reserve::pack(reserve, &mut reserve_info.data.borrow_mut())?;
        Ok(())
    }

Six checks precede the write, and the write is unconditional:

    reserve_info.owner == program_id          "the reserve is one of ours"  → true for the victim's pool
    lending_market_info.owner == program_id   "the market is one of ours"   → true for the attacker's own market
    market.owner == owner_info.key            "the signer owns that market" → true, the attacker does
    owner_info.is_signer                      → true
    derived authority == supplied authority   "the authority key is right"  → true; derivation uses the attacker's
                                                                              market and the attacker's expected key
    (oracle keys unchanged → oracle checks skipped)

`reserve.lending_market` is read by the program in the liquidation and borrow paths. It exists in the account
data. This function simply never looks at it — so the reserve and the market are the only pair in the instruction
that are never compared.

================================================================================
§2  The fix
================================================================================

`132d74cf`, four added lines, placed immediately after the `Reserve::unpack`:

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
+   if &reserve.lending_market != lending_market_info.key {
+       msg!("Reserve lending market does not match the lending market provided");
+       return Err(LendingError::InvalidAccountInput.into());
+   }
    if &lending_market.owner != lending_market_owner_info.key {
        ...

The commit message is one line: "Check reserve is owned by lending market". The check is placed before the owner
comparison, which is the right order — the market-supplied-versus-reserve question is answered before the
signature question is asked about that market.

================================================================================
§3  Why the upstream design expected this to be safe
================================================================================

The SPL token-lending program (and this fork) creates one lending market per protocol with a program-derived
authority. `NewLendingMarket` is *permissionless*: the instruction is in the same public program, requires no
allow-list, and any signer can create a market of their own — the attacker created `cREgLF54…msyM` for exactly
this reason. So "market is owned by the lending program" identifies the program, not the protocol.

The reserve's own record of its market is the intended binding:

    pub struct Reserve {
        pub version: u8,
        pub last_update: LastUpdate,
        pub lending_market: Pubkey,     // ← the parent, set at init_reserve
        ...
        pub config: ReserveConfig,      // ← what update_reserve_config overwrites
    }

`init_reserve` stores the market, and `Liquidation` / `RefreshReserve` compare against it. `UpdateReserveConfig`
was the one instruction that forgot.
