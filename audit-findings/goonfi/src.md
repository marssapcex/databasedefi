GoonFi V2 — vulnerable code, verbatim

Provenance. GoonFi's program is closed-source. The code below is quoted from `renato-osec/goonfi-v2-decompiled`,
a byte-identical reconstruction of the program at address `goonuddtQRrWqqn5nFyczVKaie28f3kDkHWkHtURSLE`
**as originally deployed at slot 448984043** — i.e. the binary that was live in March 2026. That repository's
own README notes the on-chain program was **upgraded on 2026-10-06 to fix the reported bugs**, so this is the
pre-fix binary, not the current one. Everything below is quoted unmodified.

  https://github.com/renato-osec/goonfi-v2-decompiled  ·  main  ·  programs/goonfi-v2/src/
    instructions/swap.rs        §1 the price the swap is filled at, and the tolerance that is skipped when 0
    instructions/swap.rs        §2 the execution-price limit that is skipped when 0
    state/market_v2.rs          §3 the two config fields, and the only validation the quote path performs
    instructions/quote.rs       §4 the same adverse-move-only tolerance when publishing a quote
    utils/helpers.rs            §5 how the oracle account is read

================================================================================
1. instructions/swap.rs — the fill price is the oracle's first 16 bytes; the reserve-tolerance check compares the
   move from the last traded baseline, and returns Ok immediately when either the baseline or the tolerance is 0.
================================================================================

    let context_bytes = crate::pubkey::AccountPubkey(bytemuck::cast(read_oracle_prefix(oracle)?));
    let price_update_slot = u32::from_le_bytes(context_bytes.0[16..20].try_into().unwrap());
    let spread_multiplier = u32::from_le_bytes(context_bytes.0[20..24].try_into().unwrap());
    let (reference, price) = if request.direction {
        (
            market.ask_reserve_baseline,
            u64::from_le_bytes(context_bytes.0[8..16].try_into().unwrap()),
        )
    } else {
        (
            market.bid_reserve_baseline,
            u64::from_le_bytes(context_bytes.0[..8].try_into().unwrap()),
        )
    };
    let price_check: ProgramResult = if reference == 0 || market.reserve_tolerance == 0 {
        Ok(())
    } else {
        let adverse_move = if request.direction {
            if price < reference {
                Some(reference.saturating_sub(price))
            } else {
                None
            }
        } else if price > reference {
            Some(price.saturating_sub(reference))
        } else {
            None
        };
        if let Some(deviation) = adverse_move {
            let observed = (deviation as u128) * 1_000_000;
            let allowed = (market.reserve_tolerance as u128) * (reference as u128);
            if observed > allowed {
                Err(GoonFiError::ReservePriceToleranceExceeded.into())
            } else {
                Ok(())
            }
        } else {
            Ok(())
        }
    };
    price_check?;

================================================================================
2. instructions/swap.rs — the execution-price limit. Note both gates: the check is skipped when quote_limit == 0,
   and the helper only expresses "difference / (price * amount)" as a bound, so it can only reject an execution
   that is off by a configured fraction — it never asserts the price is non-zero or plausible.
================================================================================

fn quote_deviation_within_limit(
    difference: u128,
    quote_limit: u64,
    price: u128,
    quote_amount: u128,
) -> Option<()> {
    let deviation = difference.checked_mul(1_000_000)?;
    let limit = ((quote_limit as u128) * price).checked_mul(quote_amount)?;
    if deviation > limit {
        return None;
    }
    Some(())
}


... and where it is applied, after the quote has already been computed:

    let quote_check: ProgramResult = if market.quote_limit != 0 {
        let price_limit_error = ProgramError::from(GoonFiError::ExecutionPriceLimitCheckFailed);
        let scale = match 10u128.checked_pow(market.bid_decimals as u32) {
            Some(scale) => scale,
            None => return Err(price_limit_error),
        };
        let outside_limit = match scaled_quote_amounts(
            scale,
            request.direction,
            request.amount,
            outcome.quote_amount,
        ) {
            Ok((scaled_base, quote_amount)) => {
                let price = selected_price as u128;
                let priced_quote = price * quote_amount;
                let difference = if scaled_base > priced_quote {
                    scaled_base.saturating_sub(priced_quote)
                } else {
                    priced_quote.saturating_sub(scaled_base)
                };
                quote_deviation_within_limit(difference, market.quote_limit, price, quote_amount)
                    .is_none()
            }
            Err(_) => true,
        };
        let price_check: ProgramResult = if outside_limit {
            Err(price_limit_error)
        } else {
            Ok(())
        };
        price_check
    } else {
        Ok(())
    };
    quote_check?;

================================================================================
3. state/market_v2.rs — the two fields live in the market body; no instruction in the program writes them, so
   their value is whatever the market was created with. And the quote path's only price validation is staleness:
   `price_update_slot + maximum_quote_age < current_slot`, never "is this price sane".
================================================================================

    pub fn calculate_quote_price(
        &self,
        input_quantity: u64,
        minimum_output: u64,
        current_slot: u64,
        direction: bool,
        vault_amount: u64,
        class: PricingClass,
        context: Oracle,
    ) -> Result<QuoteOutcome, ProgramError> {
        prologue_padding!(8, 3);
        let price_update_slot = u64::from(context.slot);
        let stored_restart_slot = super::read_u64(&self.0, Self::LAST_RESTART_SLOT_OFFSET);
        if stored_restart_slot != 0 {
            let last_restart_slot = read_last_restart_slot()?;
            if last_restart_slot > stored_restart_slot {
                return Err(GoonFiError::MarketRestartSlotStale.into());
            }
        }
        if price_update_slot + (self.0[Self::MAXIMUM_QUOTE_AGE_OFFSET] as u64) < current_slot {
            return Err(GoonFiError::StaleOraclePrice.into());
        }
        let balance = i64::try_from(vault_amount)
            .map_err(|_| ProgramError::from(GoonFiError::VaultBalanceOutOfRange))?;
        let inventory_limit_raw = super::read_u64(&self.0, Self::INVENTORY_LIMIT_OFFSET);
        if inventory_limit_raw > i64::MAX as u64 {
            return Err(GoonFiError::InvalidInventoryAdjustment.into());
        }
        let inventory_limit = inventory_limit_raw as i64;
        let deviation = balance - inventory_limit;
        let raw_price = if direction { context.ask_price } else { context.bid_price };
        let smoothing_mode = self.0[Self::SMOOTHING_MODE_OFFSET] != 0;

  ... followed by:

    pub grace_slots: u8,
    pub class_tiers: [u8; 14],
    pub reserve_tolerance: u64,
    pub bid_reserve_baseline: u64,
    pub ask_reserve_baseline: u64,
    pub quote_limit: u64,

================================================================================
4. instructions/quote.rs — the quoting path uses the same tolerance, and it too only counts an *adverse* move and
   short-circuits on `last_traded_price == 0 || tolerance == 0`.
================================================================================

fn exceeds_price_threshold(
    market: &MarketConfigurationState,
    current_price: u64,
    last_traded_price: u64,
    is_user_bid: bool,
) -> bool {
    let tolerance = market.reserve_tolerance();
    // Only adverse moves from the last traded price count against the tolerance.
    let deviation = if last_traded_price != 0 && tolerance != 0 {
        if is_user_bid {
            if current_price < last_traded_price {
                Some(last_traded_price.saturating_sub(current_price))
            } else {
                None
            }
        } else if current_price > last_traded_price {
            Some(current_price.saturating_sub(last_traded_price))
        } else {
            None
        }
    } else {
        None
    };
    deviation.is_some_and(|deviation| {
        let observed = u128::from(deviation) * 1_000_000;
        let allowed = u128::from(tolerance) * u128::from(last_traded_price);
        observed > allowed
    })
}


================================================================================
5. utils/helpers.rs — the oracle prefix is read with an owner check and a length check. No range check, no
   non-zero check, no cross-reference against a second source.
================================================================================

pub fn read_oracle_prefix(
    account: &AccountInfo,
) -> Result<Oracle, ProgramError> {
    if account.data_len() < Oracle::SIZE {
        return Err(ProgramError::InvalidAccountData);
    }
    if account.owner() != &oracle_asm::ID {
        return Err(ProgramError::InvalidAccountOwner);
    }
    let data = account.try_borrow_data()?;
    let oracle_bytes: [u8; Oracle::SIZE] = data[..Oracle::SIZE]
        .try_into()
        .map_err(|_| ProgramError::InvalidAccountData)?;
    Ok(Oracle::from_bytes(&oracle_bytes))
}


================================================================================
6. The defect in one paragraph
================================================================================

  The fill price of a swap is `bid_price`/`ask_price` out of the first 16 bytes of the oracle account (§1), and
  the resulting `quote_amount` is what leaves the vault. Two safeguards exist and both are silent when
  unconfigured: `reserve_tolerance` only fires on a move *away* from the last traded baseline and only when that
  baseline is non-zero (§1, §4), and `quote_limit` is skipped entirely when it is 0 (§2). Nothing anywhere
  requires the price to be positive or plausible (§3, §5). An oracle value that collapses from 82.7 to 2.658 to
  ~0 is therefore not a "deviation" the program can see — the tolerance is not evaluated, the limit is not
  evaluated — and the quote arithmetic happily sells the vault's WSOL at the collapsed price. The protections
  were present in the code and off in the deployed market; a zero-price or minimum-price guard is absent in both.
