# Source — Burrowland margin trading, pre-fix

Everything in this file is copied verbatim from `ref-finance/burrowland` at commit
`2110c7047f2d72a9189abcbaad5eafb4e4a87f9e` (the commit that the public post-mortems link to,
and the current `HEAD` of that mirror when this was written). Line numbers are the real ones.
Nothing here is illustrative, reconstructed, or paraphrased: the annotations after each block are
ours, the code is not.

| file | what it decides |
|---|---|
| `contracts/contract/src/margin_trading.rs` | the Ref-v1 swap message schema, the route parser, the echo/settlement handler |
| `contracts/contract/src/margin_position.rs` | the open-position gate (collateral, debt, liquidation, leverage) |
| `contracts/contract/src/utils.rs` | the oracle sanity check on the declared minimum |
| `contracts/contract/src/margin_config.rs` | which token triples the margin engine accepts |

Three notes before the code, because they bound every claim in the other files:

1. The mirror is a **pre-incident snapshot**. The last commit touching `margin_trading.rs` is
   `af5a524` (2025-08-27); the exploit ran on 2026-04-16. The deployed wasm at that date is not
   public, so the claim we make is "this is the logic that production was built from", plus the
   observation that the public incident write-ups link to *these exact lines* as the root cause.
2. The repository has **no post-incident patch**. There is no commit that changes the parser.
   That is consistent with the team's own statement that margin trading was retired rather than repaired.
3. `get_token_out()` first appears in `d32329d` (2023-12-28) and acquires the summed form in
   `baa55f7` (2024-05-29). Both are single-line `git log -S` results, so the defect predates the
   incident by roughly 23 months, not by a release cycle.

---

## 1. The Ref-v1 action schema (`margin_trading.rs` L13-L29)

```rust
/// ref-v1 swap instruction
#[derive(Serialize, Deserialize)]
#[serde(crate = "near_sdk::serde")]
pub struct RefV1SwapAction {
    /// Pool which should be used for swapping.
    pub pool_id: u64,
    /// Token to swap from.
    pub token_in: AccountId,
    /// Amount to exchange.
    /// If amount_in is None, it will take amount_out from previous step.
    /// Will fail if amount_in is None on the first step.
    pub amount_in: Option<U128>,
    /// Token to swap into.
    pub token_out: AccountId,
    /// Required minimum amount of token_out.
    pub min_amount_out: U128,
}
```

The comment on `amount_in` is the whole attack surface: a route is a **chain**, each action may
consume the previous action's output, and `min_amount_out` is a per-action guarantee supplied by
the caller. Ref Finance enforces it per action. Burrowland reads it as a claim about the *trade*.

## 2. The message envelope (`margin_trading.rs` L70-L84)

```rust
#[derive(Serialize, Deserialize)]
#[serde(crate = "near_sdk::serde")]
#[serde(untagged)]
pub enum RefV1TokenReceiverMessage {
    /// Alternative to deposit + execute actions call.
    Execute {
        referral_id: Option<AccountId>,
        /// List of sequential actions.
        actions: Vec<RefV1Action>,
        /// If not None, dex would use ft_transfer_call
        /// to send token_out back to predecessor with this msg.
        client_echo: Option<String>,
        skip_degen_price_sync: Option<bool>,
    },
}
```

This is the JSON the caller puts in `swap_action_text` of `SwapIndication`. It is passed through
`serde_json::from_str` in `parse_swap_indication()` unchanged — no normalisation, no route-shape
validation, no pool or token whitelist beyond the dex id being registered (see §7).

## 3. `get_token_in()` — the mirror image of the bug (`margin_trading.rs` L86-L99)

```rust
impl RefV1TokenReceiverMessage {
    /// get token_in, amount_in
    pub fn get_token_in(&self) -> (AccountId, Balance) {
        let RefV1TokenReceiverMessage::Execute {
            referral_id: _,
            actions,
            client_echo: _,
            skip_degen_price_sync: _,
        } = self;
        let action = actions.first().unwrap();
        let token_in = action.get_token_in();
        let amount_in = actions.iter().filter(|a| a.get_token_in() == token_in).map(|a| a.get_amount_in()).sum();
        (token_in, amount_in)
    }
```

Same shape, other end of the route: sum every action whose `token_in` equals the *first* action's
`token_in`. It exists to satisfy `verify_token_in(token_d_id, token_d_amount)`, i.e. to prove the
route spends exactly the borrowed amount. It is only safe because `amount_in` is not attacker-free
either — `get_amount_in()` calls `.expect("Action missing amount_in")`, so every counted leg must
carry an explicit `amount_in`. A route that spends USDC mid-way and returns to the borrowed token
can inflate this side too. Nobody exploited that in April because the output side was sufficient,
but it is the same defect and a patch that fixes only one side leaves the other.

## 4. The bug (`margin_trading.rs` L101-L113)

```rust
    // get token_out, min_amount_out
    pub fn get_token_out(&self) -> (AccountId, Balance) {
        let RefV1TokenReceiverMessage::Execute {
            referral_id: _,
            actions,
            client_echo: _,
            skip_degen_price_sync: _,
        } = self;
        let action = actions.last().unwrap();
        let token_out = action.get_token_out();
        let min_amount_out = actions.iter().filter(|a| a.get_token_out() == token_out).map(|a| a.get_min_amount_out()).sum();
        (token_out, min_amount_out)
    }
```

Line 109 takes the **last** action: the terminal token is correct. Line 111 then throws that
structure away. The intended semantics — visible in the `.filter(...).sum()` idiom — is *split
route*: if the message contains several parallel branches that all end in `token_out`, the total
delivered is the sum of their minima. That is true only if no branch's output is spent again.
The predicate `a.get_token_out() == token_out` does not test "terminal"; it tests "produces the
final token", which is also true of every intermediate leg that bounces through the final token
and hands it to the next pool.

This one expression is what the incident reports call `verify_token_out()`; the function below it
is the only consumer.

## 5. The consumer (`margin_trading.rs` L234-L248)

```rust
    pub fn verify_token_out(&self, token_out: &AccountId, min_amount_out: Balance) -> bool {
        match &self.dex_msg {
            MsgToDex::RefV1(refv1_msg) => {
                let (msg_token_out, msg_min_amount_out) = refv1_msg.get_token_out();
                &msg_token_out == token_out && msg_min_amount_out == min_amount_out
            }
            MsgToDex::RefV2(refv2_msg) => {
                let (msg_token_out, msg_min_amount_out, skip_unwrap_near) =
                    refv2_msg.get_token_out();
                &msg_token_out == token_out
                    && msg_min_amount_out == min_amount_out
                    && skip_unwrap_near.is_some()
                    && skip_unwrap_near.unwrap()
            }
        }
    }
```

This is not an independent check. `min_amount_out` arrives from the caller, and the function's job
is to confirm that the *same* caller's route parses to the number the caller just declared —
`msg_min_amount_out == min_amount_out`. Both sides of the comparison are attacker-controlled, so
it can only ever fail on a malformed message, never on a dishonest one. It converts the parser's
output into an assertion about itself.

## 6. The oracle sanity check — a floor, never a ceiling (`utils.rs` L39-L53)

```rust
pub(crate) fn is_min_amount_out_reasonable(
    amount_in: Balance,
    asset_in: &Asset,
    price_in: &Price,
    asset_out: &Asset,
    price_out: &Price,
    min_amount_out: Balance,
    max_slippage_rate: u32,
) -> bool {
    let value_in =
        BigDecimal::from_balance_price(amount_in, price_in, asset_in.config.extra_decimals);
    let amount_out = value_in.to_balance_in_price(price_out, asset_out.config.extra_decimals);
    min_amount_out
        >= amount_out - u128_ratio(amount_out, max_slippage_rate as u128, MAX_RATIO as u128)
}
```

`MAX_RATIO` is `10_000` (`big_decimal.rs` L19). The predicate is `declared >= oracle_value - slippage`.
It is a **one-sided lower bound**: it rejects a minimum that is too *low* and accepts any minimum
that is arbitrarily *high*. Its purpose is consumer protection — stop the protocol from signing a
trade that will execute far worse than the oracle implies. It cannot function as a solvency control,
because the solvency gates do not read the oracle's number, they read the declared one (§8, §9).
This is the single most important line in the audit: the class of bug here is not "the oracle was
manipulated", it is "the oracle was asked a question that has no upper answer".

## 7. What a route has to satisfy to be parsed at all (`margin_trading.rs` L331-L355)

```rust
impl Contract {
    pub(crate) fn parse_swap_indication(&self, swap_indication: &SwapIndication) -> SwapDetail {
        let margin_config = self.internal_margin_config();
        let ver = margin_config
            .registered_dexes
            .get(&swap_indication.dex_id)
            .expect("Unregistered dex");
        if ver == &1_u8 {
            let v1msg = serde_json::from_str::<RefV1TokenReceiverMessage>(
                &swap_indication.swap_action_text,
            )
            .expect("Invalid swap_action_text");
            SwapDetail {
                dex_id: swap_indication.dex_id.clone(),
                dex_msg: MsgToDex::RefV1(v1msg),
            }
        } else if ver == &2_u8 {
```

and the token triple (`margin_config.rs` L46-L65):

```rust
    pub fn check_pair(
        &self,
        debt_token_id: &AccountId,
        position_token_id: &AccountId,
        margin_token_id: &AccountId,
    ) {
        let position_party = self
            .registered_tokens
            .get(position_token_id)
            .expect("Illegal position token");
        let debt_party = self
            .registered_tokens
            .get(debt_token_id)
            .expect("Illegal debt token");
        assert!(position_party != debt_party, "Illegal debt<>position pairs");
        assert!(
            margin_token_id == debt_token_id || margin_token_id == position_token_id,
            "Margin token should be same as debt or position"
        );
    }
```

Read together: the dex must be registered, `token_p` and `token_d` must be registered Burrowland
assets, and `token_c` must equal one of them. **The pools and tokens inside the route are never
checked against anything.** Ref v1 as a dex is a registered dex; after that the engine trusts the
route's own arithmetic. This is why the attacker needed no privileged access and no registered
fake asset — only a route through pools the protocol had never seen.

## 8. The open-position gate (`margin_position.rs` L268-L392)

Signature and asset checks:

```rust
    pub(crate) fn internal_margin_open_position(
        &mut self,
        ts: Timestamp,
        account: &mut MarginAccount,
        token_c_id: &AccountId,
        token_c_amount: Balance,
        token_d_id: &AccountId,
        token_d_amount: Balance,
        token_p_id: &AccountId,
        min_token_p_amount: Balance,
        swap_indication: &SwapIndication,
        prices: &Prices,
    ) -> EventDataMarginOpen {
```

The parameter is named `min_token_p_amount`, not `token_p_amount`: from the first line of the
function, the number is a promise about the future, and it is the only estimate of the position's
value the protocol will ever have before it hands out the debt.

```rust
        let ft_p_amount =
            min_token_p_amount / 10u128.pow(asset_p.config.extra_decimals as u32);
        assert!(
            swap_detail.verify_token_out(token_p_id, ft_p_amount),
            "token_out check failed"
        );

        // check safety:
        //   min_position_amount reasonable
        assert!(
            is_min_amount_out_reasonable(
                token_d_amount,
                &asset_d,
                prices.get_unwrap(&token_d_id),
                &asset_p,
                prices.get_unwrap(&token_p_id),
                min_token_p_amount,
                mbtl.max_common_slippage_rate,
            ),
            "min_position_amount is too low"
        );
        assert!(
            !self.is_open_position_liquidatable(
                token_c_amount,
                prices.get_unwrap(&token_c_id),
                asset_c.config.extra_decimals,
                token_d_amount,
                prices.get_unwrap(&token_d_id),
                asset_d.config.extra_decimals,
                min_token_p_amount,
                prices.get_unwrap(&token_p_id),
                asset_p.config.extra_decimals,
                mbtl.min_safety_buffer,
            ),
            "Debt is too much"
        );
        assert!(
            !self.is_open_position_forcecloseable(
```

and the leverage cap, which is computed from `token_c` alone:

```rust
        //   leverage rate less than max leverage rate
        assert!(
            self.get_open_position_lr(
                token_c_amount,
                prices.get_unwrap(&token_c_id),
                asset_c.config.extra_decimals,
                token_d_amount,
                prices.get_unwrap(&token_d_id),
                asset_d.config.extra_decimals,
            ).unwrap()
                <= BigDecimal::from(mbtl.max_leverage_rate as u32),
            "Leverage rate is too high"
        );
```

`get_open_position_lr` (L242-L264) is `debt_value / collateral_value`, where collateral is
`token_c_amount` only. So `token_p` never enters the leverage ratio — it enters *only* the two
health gates, and only in the form of `min_token_p_amount`. Concretely: the leverage cap is a hard
`borrow <= L * collateral`, and the health gates are the only thing standing between a legal
leverage ratio and an insane one. Both read the declared minimum.

## 9. The health gates (`margin_position.rs` L158-L230)

```rust
    pub(crate) fn is_open_position_liquidatable(
        &self,
        token_c_amount: Balance,
        token_c_price: &Price,
        token_c_extra_decimals: u8, 
        token_d_amount: Balance,
        token_d_price: &Price,
        token_d_extra_decimals: u8,
        token_p_amount: Balance,
        token_p_price: &Price,
        token_p_extra_decimals: u8,
        safety_buffer_rate: u32,
    ) -> bool {
        let total_cap = BigDecimal::from_balance_price(
            token_c_amount,
            token_c_price,
            token_c_extra_decimals,
        ) + BigDecimal::from_balance_price(
            token_p_amount,
            token_p_price,
            token_p_extra_decimals,
        );
```

```rust
    pub(crate) fn is_open_position_forcecloseable(
        &self,
        token_c_amount: Balance,
        token_c_price: &Price,
        token_c_extra_decimals: u8, 
        token_d_amount: Balance,
        token_d_price: &Price,
        token_d_extra_decimals: u8,
        token_p_amount: Balance,
        token_p_price: &Price,
        token_p_extra_decimals: u8,
    ) -> bool {
```

Both take `token_p_amount` as an input; in the open path it is always `min_token_p_amount`
(passed through from the gate in §8). The prices are real Pyth prices of registered assets — the
attacker did not touch them. They inflated the *quantity* that is multiplied by them.

## 10. What the position actually stores (`margin_position.rs` L56-L75, L395-L414)

The constructor zeroes the position's token-p amount:

```rust
    fn new(
        open_ts: Timestamp,
        token_c_id: TokenId,
        token_c_shares: Shares,
        token_d_id: TokenId,
        token_p_id: TokenId,
    ) -> Self {
        MarginTradingPosition {
            open_ts,
            uahpi_at_open: 0_u128,
            debt_cap: 0_u128,
            token_c_id,
            token_c_shares,
            token_d_id,
            token_d_shares: U128(0),
            token_p_id,
            token_p_amount: 0,
            is_locking: true,
        }
    }
```

and the stored position is inserted with that zero (`margin_position.rs` L395-L420); only the
*event* records the declared minimum:

```rust
        let event = EventDataMarginOpen {
            account_id: account.account_id.clone(),
            pos_id: pos_id.clone(),
            token_c_id: token_c_id.clone(),
            token_c_amount,
            token_c_shares: mt.token_c_shares,
            token_d_id: token_d_id.clone(),
            token_d_amount,
            token_p_id: token_p_id.clone(),
            token_p_amount: min_token_p_amount,
        };
        account.withdraw_supply_shares(token_c_id, &mt.token_c_shares);
```

This distinction matters for reading the exploit correctly: the **declared minimum is used only
to authorise the loan**. It is never written into the position. What the position ends up holding
is the amount that actually arrived (§11). So the protocol lends against a promise, and then keeps
books on the delivery — which is how a position can be healthy at authorisation and insolvent one
message later without anything reverting.

## 11. The settlement — where the promise is never compared (`margin_trading.rs` L328-L398)

```rust
impl Contract {
    pub(crate) fn on_open_trade_return(
        &mut self,
        mut account: MarginAccount,
        amount: Balance,
        sr: &SwapReference,
    ) {
        let account_id = account.account_id.clone();
        let margin_config = self.internal_margin_config();
        let mut mt = account.margin_positions.get(&sr.pos_id).unwrap().clone();
        let mut asset_debt = self.internal_unwrap_asset(&mt.token_d_id);
        let mut asset_position = self.internal_unwrap_asset(&mt.token_p_id);

        asset_debt.margin_pending_debt -= sr.amount_in.0;
        let debt_shares = asset_debt
            .margin_debt
            .amount_to_shares(sr.amount_in.0, true);
        asset_debt.margin_debt.deposit(debt_shares, sr.amount_in.0);
        asset_position.margin_position += amount;
```

```rust
        mt.debt_cap = sr.amount_in.0;
        mt.uahpi_at_open = asset_debt.unit_acc_hp_interest;
        mt.token_d_shares.0 += debt_shares.0;
        mt.token_p_amount += amount;
        mt.is_locking = false;
        // Update existing margin_position storage
        account.margin_positions.insert(&sr.pos_id, &mt);

        self.internal_set_asset_without_asset_basic_check(&mt.token_d_id, asset_debt);
        self.internal_set_asset_without_asset_basic_check(&mt.token_p_id, asset_position);

        let event = EventDataMarginOpenResult {
            account_id: account_id.clone(),
            pos_id: sr.pos_id.clone(),
            token_c_id: mt.token_c_id.clone(),
            token_c_shares: mt.token_c_shares,
            token_d_id: mt.token_d_id.clone(),
            token_d_amount: sr.amount_in.0,
            token_d_shares: mt.token_d_shares,
            token_p_id: mt.token_p_id.clone(),
            token_p_amount: mt.token_p_amount,
            open_fee: open_fee_amount,
        };
        events::emit::margin_open_succeeded(event);
        self.internal_set_margin_account(&account_id, account);
    }
```

`amount` is whatever Ref transferred back. There is no reference to `min_token_p_amount` in this
function, no recomputation of `total_cap`, no health factor, no leverage check. The position was
inserted with `token_p_amount: 0` (§10); `mt.token_p_amount += amount` sets the book value to the
actual delivery, and `events::emit::margin_open_succeeded` fires unconditionally. The declared
minimum and the delivered amount are never compared in either direction, and the book value of the
position silently becomes the dust.

The settle path itself (`fungible_token.rs` L100-L120) is an `ft_transfer_call` receiver branch on
Burrowland, keyed by the `client_echo` the protocol attached to the swap:

```rust
                TokenReceiverMsg::SwapReference { swap_ref } => {
                    let config = self.internal_config();
                    let mut account = self.internal_unwrap_margin_account(&swap_ref.account_id);
                    let action_ts = account.position_latest_actions.remove(&swap_ref.pos_id).expect("There is no action for the position").0;
                    if sender_id == config.owner_id {
                        require!(env::block_timestamp() - action_ts >= sec_to_nano(self.internal_margin_config().max_position_action_wait_sec), "Please wait for the position action");
                    } else {
                        require!(sender_id == config.ref_exchange_id || sender_id == config.dcl_id.expect("Missing dcl id"), "Not allow");
                    }
                    if swap_ref.op == "open" {
                        self.on_open_trade_return(account, amount, &swap_ref);
                    } else if swap_ref.op == "decrease"
                        || swap_ref.op == "close"
                        || swap_ref.op == "liquidate"
                        || swap_ref.op == "forceclose"
                    {
                        let event = self.on_decrease_trade_return(account, amount, &swap_ref);
                        events::emit::margin_decrease_succeeded(&swap_ref.op, event);
                    }
                    return PromiseOrValue::Value(U128(0));
                }
```

The only thing authenticated here is the *sender* (the registered Ref exchange) and the *position
id* (echoed back). The amount is taken on faith, and `amount` is the parameter that flows straight
into `asset_position.margin_position += amount`.

## 12. The only abort condition (`margin_position.rs` L742-L797)

```rust
    pub fn callback_dex_trade(
        &mut self,
        account_id: AccountId,
        pos_id: PosId,
        amount_in: U128,
        pre_token_p_amount: U128,
        op: String,
    ) {
        let amount_in_used = if let Some(cross_call_result) = promise_result_as_success() {
            serde_json::from_slice::<U128>(&cross_call_result)
                .unwrap()
                .0
        } else {
            0_u128
        };
        if amount_in_used == 0 {
            // trading failed, revert margin operation
            let mut account = self.internal_unwrap_margin_account(&account_id);
            account.position_latest_actions.remove(&pos_id);
            if op == "open" {
                let mt = account.margin_positions.get(&pos_id).unwrap().clone();
                let mut asset_d = self.internal_unwrap_asset(&mt.token_d_id);
                asset_d.margin_pending_debt -= amount_in.0;
                self.internal_set_asset(&mt.token_d_id, asset_d);
                account.deposit_supply_shares(&mt.token_c_id, &mt.token_c_shares);
                // Remove margin_position storage
                account.storage_tracker.start();
                account.margin_positions.remove(&pos_id);
                account.storage_tracker.stop();
                events::emit::margin_open_failed(&account_id, &pos_id);
                
            } else if op == "decrease" {
```

`amount_in_used` is the value returned by the dex promise — Ref returns the unused input amount,
which is `0` when the whole input was consumed (success) and the full input when the call was
refunded (failure). So `amount_in_used == 0` means "the trade ran", **not** "the trade produced
what was promised". The unwinding path is reachable only by a fully refunded swap. A swap that
consumes everything and returns one atomic unit is indistinguishable, at this boundary, from a
perfect fill.

## 13. Summary of the invariants the code assumes and does not check


| assumed | actually enforced | who controls it |
|---|---|---|
| "`token_out` in the message appears once, at the end" | nothing | caller |
| "`min_amount_out` per leg is a guarantee, not a claim" | Ref enforces per leg; Burrowland enforces nothing | caller |
| "sum of minima = delivered amount" | nothing | caller |
| "declared minimum is not larger than the oracle implies" | `declared >= oracle - slippage` (lower bound only) | caller |
| "delivery ≈ declared minimum" | nothing | dex |
| "position is healthy after settlement" | only before settlement | — |
