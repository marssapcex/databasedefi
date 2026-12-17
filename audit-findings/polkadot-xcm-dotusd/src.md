Polkadot XCM executor — the `WithdrawAsset` arm that built its credits outside the transactional layer

Provenance. `paritytech/polkadot-sdk`, fetched 2026-12-16 via `api.github.com`.

  pre-fix    `polkadot/xcm/xcm-executor/src/lib.rs` at `eff6017465e6` — master immediately before the fix.
             §1 the `WithdrawAsset` arm verbatim, §2 the neighbouring `ReserveAssetDeposited` arm (which does it
             right), §3 `AssetsInHolding`, §4 the `pallet-assets` accessor that turned the leak into a price.
  fix        PR #11910, merged 2026-06-25 as `764925dbff…` (squashed, parent `eff6017465e6`). §5 the diff verbatim,
             §6 the regression test verbatim.
  intro      PR #10384, merged 2026-02-16 — "refactor of the XCM executor's imbalance handling" by Adrian Catangiu,
             which replaced plain numbers in holding with real `fungibles` imbalances. Everything below is a
             consequence of that refactor being mostly right.

================================================================================
§1  `WithdrawAsset`, pre-fix, verbatim
================================================================================

`polkadot/xcm/xcm-executor/src/lib.rs`, inside `fn process_instruction`:

    		match instr {
    			WithdrawAsset(assets) => {
    				let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
    				self.ensure_can_subsume_assets(assets.len())?;
    				let mut total_surplus = Weight::zero();
    				let mut withdrawn = AssetsInHolding::new();
    				Config::TransactionalProcessor::process(|| {
    					// Take `assets` from the origin account (on-chain)...
    					for asset in assets.inner() {
    						let (credit, surplus) = Config::AssetTransactor::withdraw_asset_with_surplus(
    							asset,
    							origin,
    							Some(&self.context),
    						)?;
    						withdrawn.subsume_assets(credit);
    						// If we have some surplus, aggregate it.
    						total_surplus.saturating_accrue(surplus);
    					}
    					Ok(())
    				})
    				.and_then(|_| {
    					// ...and place into holding.
    					self.holding.subsume_assets(withdrawn);
    					// Credit the total surplus.
    					self.total_surplus.saturating_accrue(total_surplus);
    					Ok(())
    				})
    			},

Read the scoping. `origin`, `total_surplus` and `withdrawn` are declared **before** `TransactionalProcessor::process(|| …)`,
and the `self.holding.subsume_assets(withdrawn)` call sits in the `.and_then` **after** it.

If the loop fails on asset *k*, `?` returns `Err` from the closure; `TransactionalProcessor` discards every storage
write the closure made, which is exactly the desired behaviour — the debits on the origin account for assets
0..k-1 are restored. Then the closure value is `Err`, `.and_then` is skipped, and the arm returns `Err`. `withdrawn`
goes out of scope **at the end of the arm**, outside the transactional layer, still holding the credits of the
assets that were successfully withdrawn.

A `fungibles::Credit` is not a receipt. Dropping it performs an issuance change (`DecreaseIssuanceWithEvent`,
emitting `BurnedCredit` in `pallet-assets`). Inside the layer that write would have been rolled back with the debit;
outside it, it commits.

================================================================================
§2  The arm right below it does it correctly
================================================================================

    ReserveAssetDeposited(assets) => {
        self.ensure_can_subsume_assets(assets.len())?;
        Config::TransactionalProcessor::process(|| {
            // Check whether we trust origin to be our reserve location for this asset.
            let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
            // Collect all minted assets first, then add to holding atomically.
            // This ensures partial mints don't pollute holding if a later mint fails. If one of them does fail,
            // TransactionalProcessor makes sure the imbalance changes do not get committed.
            let mut minted_assets = AssetsInHolding::new();
            for asset in assets.inner() {
                ensure!(
                    Config::IsReserve::contains(asset, origin),
                    XcmError::UntrustedReserveLocation
                );
                Config::AssetTransactor::mint_asset(asset, &self.context)
                    .map(|minted| minted_assets.subsume_assets(minted))?;
            }
            self.holding.subsume_assets(minted_assets);
            Ok(())
        })
    },

Same file, same author, same shape — and here the comment says out loud what `WithdrawAsset` got wrong: the
accumulator, the mint loop *and* the final `subsume_assets` are all inside the closure, "so the imbalance changes do
not get committed" on failure. The fix to `WithdrawAsset` makes it look like this.

================================================================================
§3  What `AssetsInHolding` is (and why `Drop` matters)

`polkadot/xcm/xcm-executor/src/assets.rs`:

    pub struct AssetsInHolding {
        /// Fungible assets are stored in the inner `BTreeMap`.
        fungible: BTreeMap<AssetId, Accounting>,
        /// Non-fungible assets are stored in the inner `BTreeSet`.
        non_fungible: BTreeSet<(AssetId, AssetInstance)>,
    }

`Accounting` is the pallet-assets accounting type, which owns `fungible::Credit` values. `subsume_assets` merges
another `AssetsInHolding` into it; dropping the struct drops the credits. That is the whole bug: **the destructor of
a local variable is a state transition**, and `TransactionalProcessor` only protects state transitions that happen
inside its closure.

================================================================================
§4  Why the wrong supply became a wrong price

`substrate/frame/assets/src/functions.rs` at the same ref:

    pub(super) fn reducible_balance(
        id: T::AssetId,
        who: &T::AccountId,
        keep_alive: bool,
    ) -> Result<T::Balance, DispatchError> {
        let details = Asset::<T, I>::get(&id).ok_or(Error::<T, I>::Unknown)?;
        ensure!(details.status == AssetStatus::Live, Error::<T, I>::AssetNotLive);

        let account = Account::<T, I>::get(&id, who).ok_or(Error::<T, I>::NoAccount)?;
        ensure!(!account.status.is_frozen(), Error::<T, I>::Frozen);

        let untouchable = match ( /* holds, freezes, keep_alive */ ) { ... };
        let amount = account.balance.saturating_sub(untouchable);

        Ok(amount.min(details.supply))
    }

The last line is a safety rail: an account can never hold more than the total supply, so `min` never binds under
correct accounting. It binds the moment supply is understated — and the Hub's DEX sizes a pool reserve by asking
for what is *reducible*, so the rail became the price input.

That the pool reads its dotUSD reserve through `reducible_balance` is reported by the Fellowship's technical review
(Zealynx, forum post 2026-11-03), which traces the DEX's `asset-conversion` reserve read to this function; the
`min(balance, supply)` line itself is quoted above from source. Where the two actually meet — the exact call site in
`asset-conversion` — is secondary here, and marked as such in poc.md §4.

================================================================================
§5  The fix, verbatim (PR #11910)
================================================================================

    @@ -946,11 +945,11 @@ impl<Config: config::Config> XcmExecutor<Config> {
     		match instr {
     			WithdrawAsset(assets) => {
    -				let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
     				self.ensure_can_subsume_assets(assets.len())?;
    -				let mut total_surplus = Weight::zero();
    -				let mut withdrawn = AssetsInHolding::new();
     				Config::TransactionalProcessor::process(|| {
    +					let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
    +					let mut total_surplus = Weight::zero();
    +					let mut withdrawn = AssetsInHolding::new();
     					// Take `assets` from the origin account (on-chain)...
     					for asset in assets.inner() {
     						let (credit, surplus) = Config::AssetTransactor::withdraw_asset_with_surplus(
    @@ -962,9 +961,6 @@
     						// If we have some surplus, aggregate it.
     						total_surplus.saturating_accrue(surplus);
     					}
    -					Ok(())
    -				})
    -				.and_then(|_| {
     					// ...and place into holding.
     					self.holding.subsume_assets(withdrawn);
     					// Credit the total surplus.
     					self.total_surplus.saturating_accrue(total_surplus);
     					Ok(())
     				})

One `and_then` deleted, three bindings indented. The commit that carries it is titled
"defense-in-depth: partial WithdrawAsset failure has no side-effects", added on 2026-06-24 — one day before the PR
merged — and it is not mentioned in the PR description, which discusses deposit retries, dust errors and BLS key
validation.

================================================================================
§6  The regression test, verbatim
================================================================================

`polkadot/xcm/pallet-xcm/src/tests/mod.rs` (added by the same PR):

    /// Defense-in-depth: extrinsic failure leads to a full storage rollback, but even so, a
    /// partial-fail multi-asset `WithdrawAsset` must not leak a `Credit` imbalance across the
    /// transactional rollback and should preserve the `TotalIssuance == Σ balances` invariant.
    ///
    /// The message withdraws the native asset (succeeds, producing a `NegativeImbalance`) and a
    /// foreign asset that `ALICE` does not hold (fails). The whole instruction must roll back,
    /// restoring `ALICE`'s balance _and_ leaving `TotalIssuance` untouched.
    #[test]
    fn partial_fail_withdraw_asset_preserves_total_issuance() {
        ...
            let assets: Assets = vec![Asset::from((Here, SEND_AMOUNT)), ForeignAsset::get()].into();
            let message = Xcm(vec![WithdrawAsset(assets)]);
            ...
            // Drive the executor directly: going through extrinsic masks the issue since extrinsic
            // fully reverts any storage changes.
            let outcome = XcmExecutor::<XcmConfig>::prepare_and_execute(...);
            assert!(matches!(outcome, Outcome::Incomplete { .. }), ...);
            assert_eq!(Balances::total_balance(&ALICE), INITIAL_BALANCE);
            assert_eq!(
                Balances::total_issuance(),
                total_issuance_before,
                "TotalIssuance must be preserved after a partial-fail WithdrawAsset rollback"
            );
    }

Two things about this test worth keeping. It names the invariant (`TotalIssuance == Σ balances`), and it explains
why nobody had found the bug with the test tooling available: an extrinsic wraps execution in its own rollback, so
the leak is invisible unless you call `prepare_and_execute` directly. The production attack arrived over Snowbridge,
i.e. not through an extrinsic — the same reason.
