# Fix — route accounting, floor-to-band, and settle-time enforcement

There is no upstream patch to diff against. `ref-finance/burrowland` has no commit that touches
`margin_trading.rs` after 2025-08-27, and the protocol's remedy was to retire margin trading rather
than repair it. So the diffs below are ours, written against the pre-fix source quoted in `src.md`
(commit `2110c7047f2d72a9189abcbaad5eafb4e4a87f9e`). They are not applied to any deployed contract
and we make no claim that they were.

Ranking: **F1 and F2 stop this attack.** F3 closes the class. F4 and F5 are the ones you want when
the next parser bug is written by someone else.

---

## F1 — a leg's guarantee counts only if its output is not spent downstream (`margin_trading.rs` L101-L113)

```diff
     // get token_out, min_amount_out
     pub fn get_token_out(&self) -> (AccountId, Balance) {
-        let RefV1TokenReceiverMessage::Execute {
-            referral_id: _,
-            actions,
-            client_echo: _,
-            skip_degen_price_sync: _,
-        } = self;
-        let action = actions.last().unwrap();
-        let token_out = action.get_token_out();
-        let min_amount_out = actions.iter().filter(|a| a.get_token_out() == token_out).map(|a| a.get_min_amount_out()).sum();
-        (token_out, min_amount_out)
+        let RefV1TokenReceiverMessage::Execute { actions, .. } = self;
+        let token_out = actions.last().expect("Empty route").get_token_out();
+        // A leg guarantees delivery only if nothing downstream spends its output.
+        // The shipped version tested `token_out == terminal` and therefore counted
+        // every intermediate hop that bounced through the position token.
+        let min_amount_out = actions
+            .iter()
+            .enumerate()
+            .filter(|(i, a)| {
+                a.get_token_out() == token_out
+                    && !actions[i + 1..].iter().any(|b| b.get_token_in() == token_out)
+            })
+            .map(|(_, a)| a.get_min_amount_out())
+            .sum();
+        (token_out, min_amount_out)
     }
```

This is the minimal correct fix and it keeps split-route support: parallel branches that all deliver
`token_out` and are never consumed downstream still sum, because their outputs are not spent. What
disappears is the intermediate hop — exactly the leg the attacker was counting.

`actions[i + 1..]` is `O(n)` and the whole check `O(n^2)`; routes are bounded by gas and `n` is tens
of legs at most, so this is not a concern. If it ever were, a single reverse pass carrying a
`HashSet` of consumed inputs does it in `O(n)`.

If split routes are not a product requirement, the one-line form is strictly safer and easier to
review:

```rust
        let action = actions.last().expect("Empty route");
        (action.get_token_out(), action.get_min_amount_out())
```

## F2 — pin the route shape so the accounting cannot drift again (`margin_trading.rs` L86-L99)

F1 fixes the arithmetic; F2 makes the assumptions behind it explicit and enforced, so the next
person to touch the parser gets a failing test instead of a payable bug.

```diff
+    /// Invariants the amount-derivation functions below rely on.
+    pub fn validate_route_shape(&self) {
+        let RefV1TokenReceiverMessage::Execute { actions, .. } = self;
+        assert!(!actions.is_empty(), "Empty route");
+        // 1. The position token is produced by deliveries only: no leg that produces
+        //    it may have its output consumed downstream.
+        let terminal = actions.last().unwrap().get_token_out();
+        for (i, a) in actions.iter().enumerate() {
+            if a.get_token_out() == terminal {
+                assert!(
+                    !actions[i + 1..].iter().any(|b| b.get_token_in() == terminal),
+                    "Leg {} produces the position token and spends it again",
+                    i
+                );
+            }
+        }
+        // 2. The borrowed token is introduced once. A route that re-earns it and spends
+        //    it again makes `get_token_in` ambiguous.
+        let root = actions.first().unwrap().get_token_in();
+        let root_legs: Vec<usize> = actions
+            .iter()
+            .enumerate()
+            .filter(|(_, a)| a.get_token_in() == root)
+            .map(|(i, _)| i)
+            .collect();
+        assert_eq!(root_legs, vec![0], "Route re-introduces the borrowed token");
+    }
+
     /// get token_in, amount_in
     pub fn get_token_in(&self) -> (AccountId, Balance) {
-        let action = actions.first().unwrap();
+        let action = actions.first().expect("Empty route");
         let token_in = action.get_token_in();
-        let amount_in = actions.iter().filter(|a| a.get_token_in() == token_in).map(|a| a.get_amount_in()).sum();
+        // With `validate_route_shape` enforced there is exactly one such leg, and it
+        // must carry an explicit amount. Keep the panic: a `None` here means the
+        // caller is asking the protocol to infer the borrowed amount.
+        let amount_in = actions
+            .iter()
+            .filter(|a| a.get_token_in() == token_in)
+            .map(|a| a.get_amount_in())
+            .sum();
         (token_in, amount_in)
     }
```

The input side is deliberately left panicking rather than made lenient. A leg with `amount_in: None`
that also carries the borrowed token is the caller asking the protocol to infer how much was
borrowed; the correct answer is a revert with a clear message, not a silent skip. The shipped code
already panics via `get_amount_in()`'s `expect("Action missing amount_in")` — the risk is that
someone "fixes the panic" by filtering on `is_some`, which would convert a revert into a
verification bypass. Both F1 and F2 should land with that test.

Call `validate_route_shape()` from `parse_swap_indication()` before constructing `SwapDetail`, so no
path can read a route that fails it.

## F3 — the oracle check needs an upper half (`utils.rs` L39-L53)

```diff
     let value_in =
         BigDecimal::from_balance_price(amount_in, price_in, asset_in.config.extra_decimals);
     let amount_out = value_in.to_balance_in_price(price_out, asset_out.config.extra_decimals);
-    min_amount_out
-        >= amount_out - u128_ratio(amount_out, max_slippage_rate as u128, MAX_RATIO as u128)
+    let slippage = u128_ratio(amount_out, max_slippage_rate as u128, MAX_RATIO as u128);
+    // The caller may not promise itself more than the oracle says the trade can
+    // deliver. Below the band protects the user; above the band protects the protocol.
+    min_amount_out >= amount_out.saturating_sub(slippage)
+        && min_amount_out <= amount_out.saturating_add(slippage)
 }
```

`saturating_sub` also removes a real panic: `amount_out - slippage` underflows for tiny
`amount_out` (the existing code is only safe when `amount_out >= 0.1 * amount_out`, which holds for
`MAX_RATIO = 10_000` and `slippage <= 10%`, but not for any slippage a guardian might configure at
the top of `max_common_slippage_rate_gur`).

This is the fix that makes the *number* honest regardless of the parser: with a band,
`min_token_p_amount` can no longer be an unbounded dial even if someone reintroduces a summing bug,
and the four gates in `internal_margin_open_position` become real constraints on reality rather than
on a declaration.

## F4 — settle-time enforcement (`margin_trading.rs` L328-L398 + `SwapReference`)

The echo the protocol sends to the DEX is its own record of what it approved; Ref returns it
verbatim, and the receiver already authenticates the sender as the registered exchange. So the
approval can be carried round-trip and compared at settle without trusting anything new:

```diff
 pub struct SwapReference {
     pub account_id: AccountId,
     pub pos_id: String,
     pub amount_in: U128,
     pub action_ts: U64,
     pub op: String,
     pub liquidator_id: Option<AccountId>,
+    /// Copied from the validated route at authorisation time; compared at settlement.
+    pub min_token_out: U128,
 }
```

```diff
     pub(crate) fn on_open_trade_return(
         &mut self,
         mut account: MarginAccount,
         amount: Balance,
         sr: &SwapReference,
     ) {
+        // The swap must deliver what authorisation approved. Not "something" — that.
+        if amount < sr.min_token_out.0 {
+            self.internal_revert_open_position(&mut account, sr, amount);
+            return;
+        }
         let account_id = account.account_id.clone();
```

with the revert path reusing the unwinding already written for the refund case in
`callback_dex_trade` (`margin_position.rs` L757-L772: remove the position, restore
`margin_pending_debt`, re-deposit the collateral shares, emit `margin_open_failed`), plus one
difference — the borrowed tokens are now inside the closed pool cluster, not refunded, so the
revert must also book the shortfall. That bookkeeping is the reason F1/F2/F3 are the fixes to lead
with: they make the situation impossible instead of making it recoverable.

Second half of F4: re-check health on the *settled* position, not only on the declaration.

```rust
        // after `mt.token_p_amount += amount`
        let prices = self.internal_prices_with_pyth(); // same snapshot the open path used
        assert!(
            !self.is_mt_forcecloseable(&mt, &prices),
            "Position is already forcecloseable at settlement"
        );
```

If that assertion trips, the position must be unwound, not merely rejected — reverting a receipt
after the DEX leg has completed leaves the trade and the loan in different states. In practice this
means F4 needs a pull-based settlement (an operator or keeper finalises) rather than a callback.
That is a redesign, and it is worth stating plainly rather than hiding behind an `assert!`.

## F5 — constrain the route to assets the protocol knows (`margin_trading.rs` L331-L355)

```diff
         if ver == &1_u8 {
             let v1msg = serde_json::from_str::<RefV1TokenReceiverMessage>(
                 &swap_indication.swap_action_text,
             )
             .expect("Invalid swap_action_text");
+            v1msg.validate_route_shape();
+            // Every leg must trade assets the margin engine can price. A route through
+            // an asset with no Pyth price cannot be validated and must not be opened.
+            for action in v1msg.actions() {
+                let t_in = action.get_token_in();
+                let t_out = action.get_token_out();
+                assert!(
+                    self.internal_margin_config().registered_tokens.contains_key(&t_in)
+                        || self.internal_margin_config().registered_tokens.contains_key(&t_out),
+                    "Route trades unregistered assets"
+                );
+            }
             SwapDetail {
                 dex_id: swap_indication.dex_id.clone(),
                 dex_msg: MsgToDex::RefV1(v1msg),
             }
```

This one is a judgement call, not a theorem. It does not stop a route through *registered* but thin
pools, and requiring **every** leg to be registered would forbid legitimate routes through
non-collateral assets. The attack-relevant property is narrower: at least one endpoint of a leg must
be a registered asset, and no leg may be entirely composed of assets the protocol cannot price.
Combined with a per-pool liquidity sanity check it would have made the fake clusters unusable
without a governance transaction.

---

## Tests

Cheapest regression test, against the parser only — no chain, no mocks:

```rust
#[test]
fn recycled_token_out_is_not_a_delivery() {
    let msg: RefV1TokenReceiverMessage = serde_json::from_str(r#"{
        "actions": [
            {"pool_id":1,"token_in":"zec.omft.near","amount_in":"1000","token_out":"fake1","min_amount_out":"1"},
            {"pool_id":2,"token_in":"fake1","token_out":"usdc","min_amount_out":"1000000"},
            {"pool_id":3,"token_in":"usdc","token_out":"fake2","min_amount_out":"1"},
            {"pool_id":4,"token_in":"fake2","token_out":"usdc","min_amount_out":"1000000"}
        ]}"#).unwrap();
    // pre-fix: get_token_out() == ("usdc", 2_000_000)   <- the bug, as a test
    assert_eq!(msg.get_token_out(), ("usdc".parse().unwrap(), 1_000_000));
}
```

Second test, the band:

```rust
#[test]
fn declared_minimum_above_oracle_band_is_rejected() {
    // oracle implies 1_000_000_000; 10% slippage band
    assert!( is_min_amount_out_reasonable(/* ... */ 1_000_000_000, 1_000));
    assert!( !is_min_amount_out_reasonable(/* ... */ 1_000_000_000_000_000_000, 1_000));
}
```

Third, the settle path: a `sim-tests` scenario where the dex returns one atomic unit — assert the
position is not written as `margin_open_succeeded` and that the collateral returns to the account.

---

## Scorecard

| dimension | pre-fix | after F1+F2+F3 |
|---|---|---|
| attacker control over the number that authorises the loan | total (declares its own value, unbounded above) | bounded by the oracle band; equals the terminal leg's guarantee |
| authorise-vs-settle mismatch | no comparison anywhere | structurally impossible: the declared minimum is the terminal guarantee, and the band ties it to the oracle |
| oracle manipulation required | none | none |
| privileged access required | none | none |
| detection by the protocol at open time | impossible — every check passes | inflated minimum fails the band |
| detection after the fact | a `margin_open_succeeded` event carrying dust | same, unless F4 ships |
| blast radius of the class | any route shape the parser misreads | limited to registered, priced assets |
| capital required per unit of loss | `C >= loss / (L-1)` | n/a |
| does it stop *this* attack | — | yes |
| does it stop the next parser bug | — | yes for the declared-number class (the band), no for a wrong-token or wrong-decimal class (needs F5) |
| effort | — | F1 ~10 lines, F2 ~25, F3 ~5, F5 ~15; F4 is a design change |
| what actually happened upstream | feature retired | no patch shipped |

## The one-line lesson to carry

If a validation function computes a number **from the caller's own input** and then compares it to
another number **derived from the same input**, it has not validated anything; it has parsed twice.
The Burrowland gate would have been correct if `min_token_p_amount` had come from the DEX, or from
the oracle, or from a settle that already happened. It came from the borrower, and the only place
the protocol could have learned otherwise — `on_open_trade_return` — was the one place that never
looked.
