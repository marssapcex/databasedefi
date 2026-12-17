Hylo — vulnerable code, verbatim

Hylo's protocol logic is published as a Rust crate: hylo-core 2.7.7 on crates.io, the version the on-chain program
was built from (the PoC harness in poc.md pins hylo-core = "=2.7.7" and drives it directly). The vulnerable
where is that the protocol's total LST collateral comes from a per-epoch cache that is never reconciled against
the live stake-pool rate, while every valuation takes the live rate as a separate argument.

  https://crates.io/crates/hylo-core/2.7.7
  src/lst/total_sol_cache.rs      §1  the stored figure
  src/lst/stake_pool.rs           §2  the live figure
  src/exchange_context/lst.rs     §3  where the two meet — and are never compared

================================================================================
1. src/lst/total_sol_cache.rs — the stored collateral figure. `get_validated` checks the epoch and nothing
   else; `set` runs only in the price-update instruction at epoch start; everything between is raw
   increment/decrement by flow.
================================================================================

use anchor_lang::prelude::{
  borsh, AnchorDeserialize, AnchorSerialize, InitSpace,
};
use fix::prelude::*;
use serde::{Deserialize, Serialize};

use crate::error::CoreError;
use crate::error::CoreError::{
  TotalSolCacheDecrement, TotalSolCacheIncrement, TotalSolCacheOutdated,
  TotalSolCacheOverflow, TotalSolCacheUnderflow,
};

#[derive(
  AnchorSerialize,
  AnchorDeserialize,
  InitSpace,
  Clone,
  Copy,
  Serialize,
  Deserialize,
)]
pub struct TotalSolCache {
  pub current_update_epoch: u64,
  pub total_sol: UFixValue64,
}

impl TotalSolCache {
  #[must_use]
  pub fn new(current_update_epoch: u64) -> TotalSolCache {
    let total_sol = UFix64::<N9>::zero().into();
    TotalSolCache {
      current_update_epoch,
      total_sol,
    }
  }

  /// Adds lamports to the cached amount.
  pub fn increment(
    &mut self,
    sol_in: UFix64<N9>,
    current_epoch: u64,
  ) -> Result<(), CoreError> {
    if current_epoch == self.current_update_epoch {
      let prev_total: UFix64<N9> = self.total_sol.try_into()?;
      let new_total = prev_total
        .checked_add(&sol_in)
        .ok_or(TotalSolCacheOverflow)?;
      self.total_sol = new_total.into();
      Ok(())
    } else {
      Err(TotalSolCacheIncrement)
    }
  }

  /// Subtracts lamports from the cached amount.
  pub fn decrement(
    &mut self,
    sol_out: UFix64<N9>,
    current_epoch: u64,
  ) -> Result<(), CoreError> {
    if current_epoch == self.current_update_epoch {
      let prev_total: UFix64<N9> = self.total_sol.try_into()?;
      let new_total = prev_total
        .checked_sub(&sol_out)
        .ok_or(TotalSolCacheUnderflow)?;
      self.total_sol = new_total.into();
      Ok(())
    } else {
      Err(TotalSolCacheDecrement)
    }
  }

  /// Resets cache and current epoch. Used only in price update instruction.
  pub fn set(
    &mut self,
    total_sol: UFix64<N9>,
    current_epoch: u64,
  ) -> Result<(), CoreError> {
    self.current_update_epoch = current_epoch;
    self.total_sol = total_sol.into();
    Ok(())
  }

  /// Gets the total SOL cached value, if last update epoch is same as current.
  pub fn get_validated(
    &self,
    current_epoch: u64,
  ) -> Result<UFix64<N9>, CoreError> {
    if current_epoch == self.current_update_epoch {
      Ok(self.total_sol.try_into()?)
    } else {
      Err(TotalSolCacheOutdated)
    }
  }
}

================================================================================
2. src/lst/stake_pool.rs — the live figure: total_lamports / pool_token_supply, read straight out of the SPL
   stake pool account. Anyone who can change the pool's lamport balance changes this number.
================================================================================

//! Lightweight SPL stake pool deserialization.

use std::mem::size_of;

use fix::prelude::*;

use super::sol_price::LstSolPrice;
use crate::error::CoreError;

/// Byte offsets in [`StakePool`].
/// <https://docs.rs/spl-stake-pool/latest/spl_stake_pool/state/struct.StakePool.html>
const TOTAL_LAMPORTS_OFFSET: usize = 258;
const POOL_TOKEN_SUPPLY_OFFSET: usize = TOTAL_LAMPORTS_OFFSET + U64_SIZE;
const LAST_UPDATE_EPOCH_OFFSET: usize = POOL_TOKEN_SUPPLY_OFFSET + U64_SIZE;
const U64_SIZE: usize = size_of::<u64>();

/// Minimal view of stake pool PDA used in all SPL LST programs.
#[derive(Debug, Clone, Copy)]
pub struct SplStakePool {
  pub total_lamports: UFix64<N9>,
  pub pool_token_supply: UFix64<N9>,
  pub last_update_epoch: u64,
}

impl SplStakePool {
  /// Computes true price of this stake pool's LST as an
  /// [`LstSolPrice`] tagged with `last_update_epoch`.
  ///
  /// # Errors
  /// * `pool_token_supply` is zero
  pub fn true_price(&self) -> Result<LstSolPrice, CoreError> {
    let price = SplStakePool::true_price_inner(
      self.total_lamports,
      self.pool_token_supply,
    )
    .ok_or(CoreError::StakePoolDivByZero)?;
    Ok(LstSolPrice::new(price.into(), self.last_update_epoch))
  }

  fn true_price_inner(
    total_lamports: UFix64<N9>,
    pool_token_supply: UFix64<N9>,
  ) -> Option<UFix64<N9>> {
    (pool_token_supply != UFix64::zero())
      .then_some(total_lamports)
      .and_then(|tl| tl.mul_div_floor(UFix64::one(), pool_token_supply))
  }
}

================================================================================
3. src/exchange_context/lst.rs — LstExchangeContext::load takes total collateral from the cache (§1) and holds
   it as `total_sol`; every valuation then takes a *separate* `&LstSolPrice` built from the live rate (§2).
   Nothing in this file compares the two. (from_bytes of §2 removed here for length; it is in the crate.)
================================================================================

  pub fn load(
    clock: C,
    total_sol_cache: &TotalSolCache,
    stablecoin_mint_threshold: UFix64<N9>,
    oracle_config: OracleConfig,
    levercoin_fees: LevercoinFees,
    sol_usd_pyth_feed: &PriceUpdateV2,
    virtual_stablecoin: VirtualStablecoin,
    levercoin_mint: Option<&Mint>,
    sell_curve_config: RebalanceCurveConfig,
    buy_curve_config: RebalanceCurveConfig,
  ) -> Result<LstExchangeContext<C>, CoreError> {
    let total_sol = total_sol_cache.get_validated(clock.epoch())?;
    let sol_usd_oracle =
      query_pyth_oracle(&clock, sol_usd_pyth_feed, oracle_config)?;
    let sol_usd_price = sol_usd_oracle.price_range()?;
    let stablecoin_mint_fees = InterpolatedMintFees::new(mint_fee_curve()?);
    let stablecoin_redeem_fees =
      InterpolatedRedeemFees::new(redeem_fee_curve()?);
    let stablecoin_supply = virtual_stablecoin.supply()?;
    let levercoin_supply = levercoin_mint.map(|m| UFix64::new(m.supply));
    let collateral_ratio =
      CollateralRatio::new(total_sol, sol_usd_price.lower, stablecoin_supply)?;
    let rebalance_mode = RebalanceMode::from_cr(collateral_ratio);
    Ok(LstExchangeContext {
      clock,
      total_sol,
      sol_usd_oracle,
      sol_usd_price,
      virtual_stablecoin,
      levercoin_supply,
      collateral_ratio,
      stablecoin_mint_threshold,
      rebalance_mode,
      stablecoin_mint_fees,
      stablecoin_redeem_fees,
      levercoin_fees,
      sell_curve_config,
      buy_curve_config,
    })
  }

  /// Post-trade state used by the stablecoin mint fee projection.
  pub fn projected_mint_state(
    &self,
    lst_sol_price: &LstSolPrice,
    amount_lst_in: UFix64<N9>,
  ) -> Result<ProjectedState, CoreError> {
    let new_sol =
      lst_sol_price.convert_lst_to_sol(amount_lst_in, self.clock.epoch())?;
    let total_collateral = self
      .total_sol
      .checked_add(&new_sol)
      .ok_or(DestinationCollateral)?;
    let stablecoin_supply = self
      .token_conversion(lst_sol_price)?
      .lst_to_token(amount_lst_in, self.stablecoin_nav()?)?
      .checked_add(&self.virtual_stablecoin_supply()?)
      .ok_or(DestinationStablecoin)?;
    let collateral_ratio = CollateralRatio::new(
      total_collateral,
      self.sol_usd_price.lower,
      stablecoin_supply,
    )?;
    Ok(ProjectedState {
      total_collateral,
      stablecoin_supply,
      collateral_ratio,
    })
  }

  /// LST/SOL token conversion helper.
  ///
  /// # Errors
  /// * Epoch price lookup failure
  pub fn token_conversion(
    &self,
    lst_sol_price: &LstSolPrice,
  ) -> Result<Conversion, CoreError> {
    let lst_sol = lst_sol_price.get_epoch_price(self.clock.epoch())?;
    Ok(Conversion::new(self.sol_usd_price, lst_sol))
  }

================================================================================
4. The defect in one paragraph
================================================================================

  `total_sol` (the collateral base, the denominator of the collateral ratio, and the value used when the
  protocol books an LST deposit or withdrawal) is whatever the epoch cache says (§1, §3). `lst_sol_price`, the
  per-token rate used to convert an LST amount into SOL, is read live from the stake pool's lamport balance
  (§2). The two are queried in the same instruction and never reconciled: no check compares
  `total_sol / lst_supply` against `true_price()`, and `get_validated` only asks whether the epoch matches. A
  deposit that raises the pool's lamport balance therefore raises the live rate used for valuation while the
  cached total stays put — a 13% divergence in the incident — and any path that books one side at the live rate
  and the other at the cached rate realises the difference out of the Earn Pool.
