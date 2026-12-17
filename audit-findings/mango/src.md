Mango v3 — the oracle, the collateral, and the gate, verbatim

Provenance. Mango Markets v3 is open source: `blockworks-foundation/mango-v3`, "Mango Markets V3 Smart Contract"
(last push 2023-02-15). The excerpts below are unmodified from that repository's `program/src/` — the program that
was deployed at address `4MangoMjqJ2firMokCjjGgoK8d4MXcrgL7XJaL3w6fVg` and that held the funds on 2022-10-11.
The rewrite (`mango-v4`) is quoted separately in fix.md. Nothing here is paraphrased.

  program/src/oracle.rs                        §1 three oracle types, one of which is a single number an admin writes
  program/src/processor.rs                     §2 set_oracle: any price, any time, no bound on the change
  program/src/processor.rs                     §3 the price the risk engine sees for that oracle
  program/src/state.rs                         §4 get_val: a perp position's value, unrealized profit included
  program/src/state.rs                         §5 get_health: the weights, and what counts as collateral
  program/src/processor.rs                     §6 withdraw (allow_borrow): the only gate between a position and the vault
  program/src/state.rs                         §7 the only test on a price: is it fresh?

================================================================================
1. program/src/oracle.rs — the whole file. `OracleType` is Stub, Pyth or Switchboard, decided by sniffing the
   account's first four bytes. A `StubOracle` is exactly three fields: a magic number, a price, and a timestamp.
================================================================================

use arrayref::array_ref;
use fixed::types::I80F48;
use mango_common::Loadable;
use mango_macro::{Loadable, Pod};
use solana_program::{account_info::AccountInfo, pubkey::Pubkey, rent::Rent};
use std::{cell::RefMut, mem::size_of};

use crate::error::{check_assert, MangoErrorCode, MangoResult, SourceFileId};

declare_check_assert_macros!(SourceFileId::Oracle);

// oracle can be of different types
#[derive(PartialEq)]
#[repr(C)]
pub enum OracleType {
    Stub,
    Pyth,
    Switchboard,
    Unknown,
}

pub const STUB_MAGIC: u32 = 0x6F676E4D;

#[derive(Copy, Clone, Pod, Loadable)]
#[repr(C)]
pub struct StubOracle {
    pub magic: u32,    // Magic byte
    pub price: I80F48, // unit is interpreted as how many quote native tokens for 1 base native token
    pub last_update: u64,
}

// TODO move to separate program
impl StubOracle {
    pub fn load_mut_checked<'a>(
        account: &'a AccountInfo,
        program_id: &Pubkey,
    ) -> MangoResult<RefMut<'a, Self>> {
        check_eq!(account.data_len(), size_of::<Self>(), MangoErrorCode::Default)?;
        check_eq!(account.owner, program_id, MangoErrorCode::InvalidOwner)?;

        let oracle = Self::load_mut(account)?;

        Ok(oracle)
    }

    pub fn load_and_init<'a>(
        account: &'a AccountInfo,
        program_id: &Pubkey,
        rent: &Rent,
    ) -> MangoResult<RefMut<'a, Self>> {
        check_eq!(account.owner, program_id, MangoErrorCode::InvalidOwner)?;
        check!(
            rent.is_exempt(account.lamports(), account.data_len()),
            MangoErrorCode::AccountNotRentExempt
        )?;

        let oracle = Self::load_mut(account)?;

        Ok(oracle)
    }
}

pub fn determine_oracle_type(account: &AccountInfo) -> OracleType {
    let borrowed = account.data.borrow();
    let magic = u32::from_le_bytes(*array_ref![borrowed, 0, 4]);
    if magic == pyth_client::MAGIC {
        OracleType::Pyth
    } else if borrowed.len() == 1000 {
        OracleType::Switchboard
    } else if magic == STUB_MAGIC {
        OracleType::Stub
    } else {
        OracleType::Unknown
    }
}

================================================================================
2. program/src/processor.rs — set_oracle. The instruction checks that the signer is the group admin and that the
   oracle exists; then it writes the price it was handed and stamps `last_update` with the current time. There is
   no comparison with the previous price, no cap on the move, no averaging, and no second source.
================================================================================

    fn set_oracle(program_id: &Pubkey, accounts: &[AccountInfo], price: I80F48) -> MangoResult<()> {
        const NUM_FIXED: usize = 3;
        let accounts = array_ref![accounts, 0, NUM_FIXED];
        let [
            mango_group_ai, // read
            oracle_ai,      // write
            admin_ai        // read
        ] = accounts;

        let mango_group = MangoGroup::load_checked(mango_group_ai, program_id)?;
        check!(admin_ai.is_signer, MangoErrorCode::SignerNecessary)?;
        check_eq!(admin_ai.key, &mango_group.admin, MangoErrorCode::InvalidAdminKey)?;
        check!(mango_group.find_oracle_index(oracle_ai.key).is_some(), MangoErrorCode::Default)?;

        let oracle_type = determine_oracle_type(oracle_ai);
        check_eq!(oracle_type, OracleType::Stub, MangoErrorCode::Default)?;

        let mut oracle = StubOracle::load_mut_checked(oracle_ai, program_id)?;
        oracle.price = price;
        let clock = Clock::get()?;
        oracle.last_update = clock.unix_timestamp as u64;
        Ok(())
    }

================================================================================
3. program/src/processor.rs — how that number becomes "the price" in the risk engine. No adjustment, no time
   weighting: the stored float is the price.
================================================================================

        OracleType::Stub => {
            let oracle = StubOracle::load(oracle_ai)?;
            I80F48::from_num(oracle.price)
        }
        OracleType::Switchboard => {

================================================================================
4. program/src/state.rs — get_val, the value of one perp position at that price. `base` is the position's size
   times the price; `quote` is the unsettled profit/loss at the same price, plus the effect of resting orders. Both
   halves move with the oracle, linearly, in the same direction for a long.
================================================================================

    pub fn get_val(
        &self,
        pmi: &PerpMarketInfo,
        pmc: &PerpMarketCache,
        price: I80F48,
    ) -> MangoResult<(I80F48, I80F48)> {
        let curr_pos = self.base_position + self.taker_base;
        let bids_base_net = curr_pos.checked_add(self.bids_quantity).unwrap();
        let asks_base_net = curr_pos.checked_sub(self.asks_quantity).unwrap();

        if bids_base_net.checked_abs().unwrap() > asks_base_net.checked_abs().unwrap() {
            let base = I80F48::from_num(bids_base_net.checked_mul(pmi.base_lot_size).unwrap())
                .checked_mul(price)
                .unwrap();
            let quote = self.get_quote_position(pmc)
                + I80F48::from_num(self.taker_quote * pmi.quote_lot_size)
                - I80F48::from_num(self.bids_quantity.checked_mul(pmi.base_lot_size).unwrap())
                    .checked_mul(price)
                    .unwrap();
            Ok((base, quote))
        } else {
            let base = I80F48::from_num(asks_base_net.checked_mul(pmi.base_lot_size).unwrap())
                .checked_mul(price)

================================================================================
5. program/src/state.rs — get_health. Everything the account holds is added with a weight; `self.quote` is the
   account's cash. Because `get_val` folded the unrealized profit into the `quote` term of each position, a paper
   gain is spendable collateral in the same instruction, at that weight, with no settlement delay and no discount
   for how the price was reached.
================================================================================

    pub fn get_health(&mut self, mango_group: &MangoGroup, health_type: HealthType) -> I80F48 {
        let health_index = health_type as usize;
        match self.health[health_index] {
            None => {
                // apply weights, cache result, return health
                let mut health = self.quote;
                for i in 0..mango_group.num_oracles {
                    let spot_market_info = &mango_group.spot_markets[i];
                    let perp_market_info = &mango_group.perp_markets[i];

                    let (spot_asset_weight, spot_liab_weight, perp_asset_weight, perp_liab_weight) =
                        match health_type {
                            HealthType::Maint => (
                                spot_market_info.maint_asset_weight,
                                spot_market_info.maint_liab_weight,
                                perp_market_info.maint_asset_weight,
                                perp_market_info.maint_liab_weight,
                            ),
                            HealthType::Init => (
                                spot_market_info.init_asset_weight,
                                spot_market_info.init_liab_weight,
                                perp_market_info.init_asset_weight,
                                perp_market_info.init_liab_weight,
                            ),
                            HealthType::Equity => (ONE_I80F48, ONE_I80F48, ONE_I80F48, ONE_I80F48),
                        };

                    if self.active_assets.spot[i] {
                        let (base, quote) = self.spot[i];
                        if base.is_negative() {
                            health += base * spot_liab_weight + quote;
                        } else {
                            health += base * spot_asset_weight + quote
                        }
                    }

                    if self.active_assets.perps[i] {
                        let (base, quote) = self.perp[i];
                        if base.is_negative() {
                            health += base * perp_liab_weight + quote;
                        } else {
                            health += base * perp_asset_weight + quote
                        }
                    }
                }

                self.health[health_index] = Some(health);
                health
            }
            Some(h) => h,
        }
    }

================================================================================
6. program/src/processor.rs — withdraw (the borrow path). The tokens leave the vault first, then the account's
   positions are valued and the health cache is built, and the gate is a single inequality: initial health must not
   be negative. Reverting the instruction undoes the transfer, so this is the gate. Nothing checks the size of the
   withdrawal against the depth of the market that produced the price, and nothing caps borrows per token — grep
   the whole program for `borrow_limit`, `deposit_limit`, `withdraw_limit`, `max_borrow` or `supply_cap`: there are
   none in this version.
================================================================================

            signer_ai,
            &[&signers_seeds],
            quantity,
        )?;

        let mut health_cache = HealthCache::new(active_assets);
        health_cache.init_vals(&mango_group, &mango_cache, &mango_account, open_orders_ais)?;
        let health = health_cache.get_health(&mango_group, HealthType::Init);

        check!(health >= ZERO_I80F48, MangoErrorCode::InsufficientFunds)?;

================================================================================
7. program/src/state.rs — check_valid, the only test applied to a cached price. It asks whether the price is
   recent; the comment above it is about liveness, not correctness. A price that is fresh, wrong and 13x higher
   than an hour ago passes.
================================================================================

    pub fn check_valid(&self, mango_group: &MangoGroup, now_ts: u64) -> MangoResult<()> {
        // Hack: explicitly double valid_interval as a quick fix to make Mango
        // less likely to become unusable when solana reliability goes bad.
        // There's currently no instruction to change the valid_interval.
        check!(
            self.last_update >= now_ts - (2 * mango_group.valid_interval),
            MangoErrorCode::InvalidPriceCache
        )
    }
}

================================================================================
8. The defect in one sentence
================================================================================

  Mango v3 valued an account by multiplying position sizes by a number that a single key wrote down, added the
  resulting unrealized profit to the account's collateral, and then let the account borrow against it in the same
  transaction — with freshness as the only property of that number the program ever tested.
