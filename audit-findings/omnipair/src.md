Omnipair V1 — vulnerable code, verbatim

Omnipair is an oraceless Solana program that unifies a constant-product AMM with a lending market: one pair of
reserves (pair.reserve0, pair.reserve1) is simultaneously the swap pricing curve and the lending liquidity, and
bad debt is written off against those same reserves ("bad debt is socialized on LPs").

  https://github.com/omnipair/omnipair-rs @ main (84a8ef7, last push 2026-08-16 — the V1 code, unchanged since
  the exploit; program id omnixgS8fnqHfCcTGKWj6JtKjzpJZ1Y5y9pyFkQDkYE)

  §1 instructions/lending/liquidate.rs — Liquidate accounts + validate(): the liquidator is any signer, the
     position owner is unrelated to them, and no debt token is paid in. Self-liquidation is free.
  §2 same file, handle_liquidate(): the write-off call and the reserve rewrite that follows it — seized
     collateral is added straight into the collateral-side swap reserve.
  §3 state/user_position.rs — decrease_debt(): the WriteOff branch subtracts the forgiven debt from the
     debt-side swap reserve, with a silent unwrap_or(1) clamp on underflow.
  §4 state/pair.rs and instructions/spot/swap.rs — the price the curve uses, and the invariant check that is
     taken only at swap entry, i.e. after any liquidation in the same transaction has already moved the curve.

================================================================================
1. instructions/lending/liquidate.rs — who may liquidate, and what they must pay
================================================================================

pub struct Liquidate<'info> {
    #[account(
        mut,
        seeds = [
            PAIR_SEED_PREFIX,
            pair.token0.as_ref(),
            pair.token1.as_ref(),
            pair.params_hash.as_ref()
        ],
        bump = pair.bump
    )]
    pub pair: Account<'info, Pair>,

    #[account(
        mut,
        seeds = [
            POSITION_SEED_PREFIX,
            pair.key().as_ref(),
            position_owner.key().as_ref()
        ],
        bump = user_position.bump
    )]
    pub user_position: Account<'info, UserPosition>,

    #[account(
        mut,
        address = pair.rate_model,
    )]
    pub rate_model: Account<'info, RateModel>,

    #[account(
        seeds = [FUTARCHY_AUTHORITY_SEED_PREFIX],
        bump = futarchy_authority.bump
    )]
    pub futarchy_authority: Account<'info, FutarchyAuthority>,

    #[account(
        mut,
        seeds = [
            COLLATERAL_VAULT_SEED_PREFIX,
            pair.key().as_ref(),
            collateral_token_mint.key().as_ref(),
        ],
        bump = pair.get_collateral_vault_bump(&collateral_token_mint.key())
    )]
    pub collateral_vault: Box<Account<'info, TokenAccount>>,

    #[account(
        mut,
        constraint = caller_token_account.mint == collateral_vault.mint,
    )]
    pub caller_token_account: Box<Account<'info, TokenAccount>>,

    #[account(
        constraint = collateral_token_mint.key() == pair.token0 || collateral_token_mint.key() == pair.token1 @ ErrorCode::InvalidVault
    )]
    pub collateral_token_mint: Box<Account<'info, Mint>>,
    
    #[account(
        mut,
        seeds = [
            RESERVE_VAULT_SEED_PREFIX,
            pair.key().as_ref(),
            collateral_token_mint.key().as_ref(),
        ],
        bump = pair.get_reserve_vault_bump(&collateral_token_mint.key())
    )]
    pub reserve_vault: Box<Account<'info, TokenAccount>>,

    /// CHECK: This is the owner of the position being liquidated.
    #[account(address = user_position.owner)]
    pub position_owner: AccountInfo<'info>,
    pub payer: Signer<'info>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

    pub fn validate(&self) -> Result<()> {
        let user_position = &self.user_position;

        require!(user_position.is_initialized(), ErrorCode::UserPositionNotInitialized);
        
        // Check if user has enough debt
        match self.collateral_token_mint.key() == self.pair.token0 {
            true => require_gt!(
                user_position.debt1_shares,
                0,
                ErrorCode::ZeroDebtAmount
            ),
            false => require_gt!(
                user_position.debt0_shares,
                0,
                ErrorCode::ZeroDebtAmount
            ),
        }
        
        Ok(())
    }

================================================================================
2. instructions/lending/liquidate.rs — handle_liquidate(), two contiguous excerpts
================================================================================

(a) the liquidation threshold and the insolvency test, evaluated at EMA price, not at spot:

        // Compute debt
        let (
            user_debt, 
            debt_reserve, 
            user_collateral, 
            collateral_reserve, 
            collateral_ema_nad
        )  = match is_collateral_token0 {
            true => (
                // collateral is token0, debt is token1
                user_position.calculate_debt1(pair.total_debt1, pair.total_debt1_shares)?,
                pair.reserve1, 
                user_position.collateral0, 
                pair.reserve0, 
                pair.ema_price0_nad()
            ),
            false => (
                // collateral is token1, debt is token0
                user_position.calculate_debt0(pair.total_debt0, pair.total_debt0_shares)?,
                pair.reserve0,
                user_position.collateral1, 
                pair.reserve1, 
                pair.ema_price1_nad()
            ),
        };

        // Construct virtual reserves at pessimistic price
        let (collateral_ema_reserve, debt_ema_reserve) = construct_virtual_reserves_at_pessimistic_price(
            collateral_reserve, debt_reserve, collateral_ema_nad, collateral_ema_nad
        )?;

        // Collateral value with impact: debt coverable by selling all collateral
        let collateral_value_with_impact = CPCurve::calculate_amount_out(collateral_ema_reserve, debt_ema_reserve, user_collateral)?;
        
        // Borrow limit = collateral_value * liquidation_cf
        let borrow_limit = (collateral_value_with_impact as u128)
            .checked_mul(liquidation_cf_bps as u128).ok_or(ErrorCode::DebtMathOverflow)?
            .checked_div(BPS_DENOMINATOR as u128).ok_or(ErrorCode::DebtMathOverflow)?;

        // Position is liquidatable if debt >= borrow_limit
        require_gte!(user_debt as u128, borrow_limit, ErrorCode::NotUndercollateralized);
 
        // Health Factor (HF) < 1: undercollateralized (liquidatable)
        // collateral_value > user_debt > borrow_limit: position can be liquidated partially
        // user_debt > collateral_value: insolvent (bad debt, collateral can't cover principal)
        // If insolvent, writeoff all debt; else, writeoff a portion using close factor (partial liquidation)
        let is_insolvent = user_debt > collateral_value_with_impact;

(b) the settlement: write the debt off, pay the caller an incentive out of the borrower's collateral, push the
    rest of that collateral into the pool vault, and — the operative lines — add it to the swap reserve and the
    cash reserve. There is no post-liquidation invariant check here; k0 is recorded for the event only.

        // Pass exact shares to writeoff to avoid edge cases where floor division leaves residual shares
        user_position.decrease_debt(pair, &debt_token, debt_to_writeoff, DebtDecreaseReason::WriteOff(shares_to_writeoff))?;
        user_position.set_liquidation_cf_for_debt_token(&debt_token, &pair, liquidation_cf_bps);

        // Transfer liquidation incentive to caller from collateral vault
        if caller_incentive > 0 {
            transfer_from_vault_to_user(
                pair.to_account_info(),
                collateral_vault.to_account_info(),
                caller_token_account.to_account_info(),
                collateral_token_mint.to_account_info(),
                match collateral_token_mint.to_account_info().owner == token_program.key {
                    true => token_program.to_account_info(),
                    false => token_2022_program.to_account_info(),
                },
                caller_incentive,
                collateral_token_mint.decimals,
                &[&generate_gamm_pair_seeds!(pair)[..]],
            )?;
        }

        // Transfer remaining collateral from collateral vault to reserve vault
        transfer_from_vault_to_vault(
            pair.to_account_info(),
            collateral_vault.to_account_info(),
            reserve_vault.to_account_info(),
            collateral_token_mint.to_account_info(),
            match collateral_token_mint.to_account_info().owner == token_program.key {
                true => token_program.to_account_info(),
                false => token_2022_program.to_account_info(),
            },
            collateral_to_reserves,
            collateral_token_mint.decimals,
            &[&generate_gamm_pair_seeds!(pair)[..]],
        )?;

        // Update user position collateral and pair reserves
        // Subtract the full seized amount from user position
        match is_collateral_token0 {
            true => {
                user_position.collateral0 = user_position.collateral0.checked_sub(collateral_final).unwrap();
                pair.total_collateral0 = pair.total_collateral0.checked_sub(collateral_final).unwrap();
                // Add remaining collateral (after incentive) to reserves
                pair.reserve0 = pair.reserve0.checked_add(collateral_to_reserves).unwrap();
                pair.cash_reserve0 = pair.cash_reserve0.saturating_add(collateral_to_reserves);
            }
            false => {
                user_position.collateral1 = user_position.collateral1.checked_sub(collateral_final).unwrap();
                pair.total_collateral1 = pair.total_collateral1.checked_sub(collateral_final).unwrap();
                // Add remaining collateral (after incentive) to reserves
                pair.reserve1 = pair.reserve1.checked_add(collateral_to_reserves).unwrap();
                pair.cash_reserve1 = pair.cash_reserve1.saturating_add(collateral_to_reserves);
            }
        }

================================================================================
3. state/user_position.rs — decrease_debt(), the WriteOff branch
================================================================================

    pub fn decrease_debt(&mut self, pair: &mut Pair, debt_token: &Pubkey, amount: u64, reason: DebtDecreaseReason) -> Result<()> {
        match *debt_token == pair.token0 {
            true => {
                let shares = match reason {
                    DebtDecreaseReason::WriteOff(exact_shares) => exact_shares,
                    DebtDecreaseReason::Repayment => (amount as u128)
                        .checked_mul(pair.total_debt0_shares)
                        .ok_or(ErrorCode::DebtShareMathOverflow)?
                        .checked_div(pair.total_debt0 as u128)
                        .ok_or(ErrorCode::DebtShareDivisionOverflow)?
                }.min(self.debt0_shares);
                self.debt0_shares = self.debt0_shares.saturating_sub(shares);
                pair.total_debt0_shares = pair.total_debt0_shares.saturating_sub(shares);
                pair.total_debt0 = pair.total_debt0.saturating_sub(amount);
                // if debt is repaid, add the amount to the cash reserve (avoid adding to cash reserve if debt is written off)
                match reason {
                    DebtDecreaseReason::Repayment => pair.cash_reserve0 = pair.cash_reserve0.saturating_add(amount),
                    // r_virtual can't reach zero during write off
                    DebtDecreaseReason::WriteOff(_) => pair.reserve0 = pair.reserve0.checked_sub(amount).unwrap_or(1),
                };
                // Sync debt and shares: if shares reaches 0, reset debt to avoid orphaned state
                if pair.total_debt0_shares == 0 && pair.total_debt0 > 0 {
                    pair.total_debt0 = 0; 
                }
            }
            false => {
                let shares = match reason {
                    DebtDecreaseReason::WriteOff(exact_shares) => exact_shares,
                    DebtDecreaseReason::Repayment => (amount as u128)
                        .checked_mul(pair.total_debt1_shares)
                        .ok_or(ErrorCode::DebtShareMathOverflow)?
                        .checked_div(pair.total_debt1 as u128)
                        .ok_or(ErrorCode::DebtShareDivisionOverflow)?
                }.min(self.debt1_shares);
                self.debt1_shares = self.debt1_shares.saturating_sub(shares);
                pair.total_debt1_shares = pair.total_debt1_shares.saturating_sub(shares);
                pair.total_debt1 = pair.total_debt1.saturating_sub(amount);
                match reason {
                    DebtDecreaseReason::Repayment => pair.cash_reserve1 = pair.cash_reserve1.saturating_add(amount),
                    DebtDecreaseReason::WriteOff(_) => pair.reserve1 = pair.reserve1.checked_sub(amount).unwrap_or(1),
                };
                // Sync debt and shares: if shares reaches 0, reset debt to avoid orphaned state
                if pair.total_debt1_shares == 0 && pair.total_debt1 > 0 {
                    pair.total_debt1 = 0; 
                }
            }
        }
        Ok(())
    }

================================================================================
4. state/pair.rs and instructions/spot/swap.rs — which reserves price a swap, and when the invariant is checked
================================================================================

    pub fn k(&self) -> u128 {
        self.reserve0 as u128 * self.reserve1 as u128
    }

        let last_k = (pair.reserve0 as u128).checked_mul(pair.reserve1 as u128).ok_or(ErrorCode::InvariantOverflow)?;
        let is_token0_in = user_token_in_account.mint == pair.token0;

================================================================================
5. The defect in one paragraph
================================================================================

  A liquidation settles debt by editing the AMM curve. The forgiven amount is subtracted from pair.reserve{debt}
  (§3) and the seized collateral is added to pair.reserve{collateral} (§2), so the price
  P = reserve_debt / reserve_collateral moves by the full size of the write-off — and the write-off is the entire
  debt of an insolvent position, sized by the attacker. Because the borrower may be the liquidator (§1: payer is
  any Signer, position_owner is only constrained to be the position's owner), and because the liquidator pays no
  debt token, the manoeuvre costs nothing but rent and fees. The only guard that survives is the swap's own
  last_k (§4), computed at the start of the swap — after the curve has already been bent, so the swap is
  internally consistent with a price that no longer means anything. The health checks that would have noticed use
  the EMA (§2a), which is deliberately slow; the trade happens at spot.
