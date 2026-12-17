Mango v4 — what the rewrite does differently

There is no patch to v3 for this. Mango v3 was wound down; the successor is `blockworks-foundation/mango-v4`, and
its risk engine answers the three questions v3 left open. Quoted unmodified from `programs/mango-v4/src/state/`
(`main` branch). This is not the incident's patch — it is the same team's later answer, and it is included because
"what would have stopped it" is otherwise an opinion. Note that v4 still ships a stub oracle
(`instructions/stub_oracle_set.rs`): the oracle type was never the bug. What changed is what the program does with
the number.

  state/stable_price.rs   §1 health uses a price that cannot move 13x in half an hour
  state/bank.rs           §2 borrows are capped per token per time window
  state/bank.rs           §3 the cap arithmetic, and the price it is measured at
  state/bank.rs           §4 collateral weights shrink as a bank fills

================================================================================
1. state/stable_price.rs — the `StablePriceModel` doc comment and fields. The price used for health is not the
   oracle price: it follows the oracle with a limited relative rate of change, and is further slowed when it
   disagrees with a 24-hour delayed average. A position's buying pressure can move the oracle; it cannot move this.
================================================================================

///
/// The stable price follows the oracle price, but its relative rate of
/// change is limited (to `stable_growth_limit`) and futher reduced if
/// the oracle price is far from the `delay_price`.
///
/// Conceptually the `delay_price` is itself a time delayed
/// (`24 * delay_interval_seconds`, assume 24h) and relative rate of change limited
/// function of the oracle price. It is implemented as averaging the oracle
/// price over every `delay_interval_seconds` (assume 1h) and then applying the
/// `delay_growth_limit` between intervals.
#[zero_copy]
#[derive(Derivative)]
#[derivative(Debug)]
pub struct StablePriceModel {
    /// Current stable price to use in health
    pub stable_price: f64,

    pub last_update_timestamp: u64,

    /// Stored delay_price for each delay_interval.
    /// If we want the delay_price to be 24h delayed, we would store one for each hour.
    /// This is used in a cyclical way: We use the maximally-delayed value at delay_interval_index
    /// and once enough time passes to move to the next delay interval, that gets overwritten and
    /// we use the next one.
    pub delay_prices: [f64; 24],

    /// The delay price is based on an average over each delay_interval. The contributions
    /// to the average are summed up here.
    pub delay_accumulator_price: f64,

    /// Accumulating the total time for the above average.
    pub delay_accumulator_time: u32,

    /// Length of a delay_interval
    pub delay_interval_seconds: u32,

    /// Maximal relative difference between two delay_price in consecutive intervals.
    pub delay_growth_limit: f32,

    /// Maximal per-second relative difference of the stable price.
    /// It gets further reduced if stable and delay price disagree.
    pub stable_growth_limit: f32,

    /// The delay_interval_index that update() was last called on.
    pub last_delay_interval_index: u8,

    /// If set to 1, the stable price will reset on the next non-zero price it sees.
    pub reset_on_nonzero_price: u8,

    #[derivative(Debug = "ignore")]

================================================================================
2. state/bank.rs — the net-borrow window. Every bank carries a window size, a per-window quote limit, and the
   running total inside the window. Set the limit to -1 and the check is off, which is the same footgun as v3's
   unset tolerance — but the field and the check now exist.
================================================================================

    /// WARNING: Outdated name, kept for IDL compatibility
    pub min_vault_to_deposits_ratio: f64,

    /// Size in seconds of a net borrows window
    pub net_borrow_limit_window_size_ts: u64,
    /// Timestamp at which the last net borrows window started
    pub last_net_borrows_window_start_ts: u64,
    /// Net borrow limit per window in quote native; set to -1 to disable.
    pub net_borrow_limit_per_window_quote: i64,
    /// Sum of all deposits and borrows in the last window, in native units.
    pub net_borrows_in_window: i64,

    /// Soft borrow limit in native quote
    ///
    /// Once the borrows on the bank exceed this quote value, init_liab_weight is scaled up.
    /// Set to f64::MAX to disable.
    ///
    /// See scaled_init_liab_weight().
    pub borrow_weight_scale_start_quote: f64,

================================================================================
3. state/bank.rs — the arithmetic. The window resets on a time boundary; `remaining_net_borrows_quote` values the
   outstanding window borrows at `max(oracle_price, stable_price)` and subtracts from the limit;
   `check_net_borrows` fails when that goes negative.
================================================================================

    ///
    /// If oracle_price is set, also do a net borrows check and error if the threshold is exceeded.
    pub fn update_net_borrows(&mut self, native_amount: I80F48, now_ts: u64) {
        let in_new_window =
            now_ts >= self.last_net_borrows_window_start_ts + self.net_borrow_limit_window_size_ts;

        let amount = native_amount.ceil().clamp_to_i64();

        self.net_borrows_in_window = if in_new_window {
            // reset to latest window
            self.last_net_borrows_window_start_ts = now_ts / self.net_borrow_limit_window_size_ts
                * self.net_borrow_limit_window_size_ts;
            amount
        } else {
            self.net_borrows_in_window + amount
        };
    }

    pub fn remaining_net_borrows_quote(&self, oracle_price: I80F48) -> I80F48 {
        if self.net_borrows_in_window < 0 || self.net_borrow_limit_per_window_quote < 0 {
            return I80F48::MAX;
        }

        let price = oracle_price.max(self.stable_price());
        let net_borrows_quote = price
            .checked_mul_int(self.net_borrows_in_window.into())
            .unwrap();

        I80F48::from(self.net_borrow_limit_per_window_quote) - net_borrows_quote
    }

    pub fn check_net_borrows(&self, oracle_price: I80F48) -> Result<()> {
        let remaining_quote = self.remaining_net_borrows_quote(oracle_price);
        if remaining_quote < 0 {
            return Err(error_msg_typed!(MangoError::BankNetBorrowsLimitReached,
                    "net_borrows_in_window: {:?}, remaining quote: {:?}, net_borrow_limit_per_window_quote: {:?}, last_net_borrows_window_start_ts: {:?}",

================================================================================
4. state/bank.rs — collateral weights are scaled down as deposits grow (`scaled_init_asset_weight`), so a large
   position in a thin asset is worth less per unit than a small one. v3 applied one flat weight to any size.
================================================================================

    }

    pub fn stable_price(&self) -> I80F48 {
        I80F48::from_num(self.stable_price_model.stable_price)
    }

    /// Returns the init asset weight, adjusted for the number of deposits on the bank.
    ///
    /// If max_collateral is 0, then the scaled init weight will be 0.
    /// Otherwise the weight is unadjusted until max_collateral and then scaled down
    /// such that scaled_init_weight * deposits remains constant.
    #[inline(always)]
    pub fn scaled_init_asset_weight(&self, price: I80F48) -> I80F48 {
        if self.deposit_weight_scale_start_quote == f64::MAX {
            return self.init_asset_weight;
        }
        let all_deposits =

================================================================================
5. What still would not have stopped the trade, stated plainly
================================================================================

  None of this makes manipulation impossible; it makes it unprofitable to do in one block. With a stable price that
  lags by hours and a per-window borrow cap, the position described in poc.md could not have converted a 30-minute
  price squeeze into a nine-figure withdrawal: the borrow would have been refused until the smoothed price caught up,
  and the cap would have refused the size. The residual risk moves to whoever is willing to hold the position and
  wait — which is a market risk with a cost, not a free option on the protocol's treasury. That, rather than the
  oracle's type, is the lesson v4 encodes.
