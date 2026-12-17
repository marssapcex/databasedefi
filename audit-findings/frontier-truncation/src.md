Frontier — the truncating transfer, verbatim, and the two-line replacement

Provenance. `moonbeam-foundation/frontier` (the maintained fork; the code was also shipped from `PureStake/frontier`,
which the Moonbeam post cites, and originates in `paritytech/frontier`). Fetched 2026-12-16 via `api.github.com`.

  pre-fix  `frame/evm/src/runner/stack.rs` at `652abf16` — the commit Moonbeam's postmortem names as the start of the
           comparison. File blob `9ddf8496a457…`. §1 verbatim.
  post-fix the endpoint of that same comparison, `ca027df5` ("Remove low_u64 and low_128"). §2 verbatim.
  context  §3 the `Transfer` struct and the `BalanceOf` type alias, §4 where this function sits in the call graph,
           §5 the shipped runtimes.

Caveat, stated up front: `ca027df5` is a *formatting-and-cleanup* commit whose diff on this file only re-wraps
lines — the `try_into()` was introduced by an earlier commit inside the `652abf16...ca027df5` range that Moonbeam's
post points at. The post-fix text in §2 is what the file contains at the comparison's end, and it is the code that
removed the truncation; the individual commit that wrote those lines is not identified here.

================================================================================
§1  `StackStateT::transfer`, pre-fix, verbatim
================================================================================

`frame/evm/src/runner/stack.rs`:

    	fn transfer(&mut self, transfer: Transfer) -> Result<(), ExitError> {
    		let source = T::AddressMapping::into_account_id(transfer.source);
    		let target = T::AddressMapping::into_account_id(transfer.target);

    		T::Currency::transfer(
    			&source,
    			&target,
    			transfer.value.low_u128().unique_saturated_into(),
    			ExistenceRequirement::AllowDeath,
    		)
    		.map_err(|_| ExitError::OutOfFund)
    	}

Three things to see in it:

  - `transfer.value` is `U256`, and it arrives from the EVM, i.e. from the caller;
  - `low_u128()` is infallible by construction: it returns the low 128 bits and says nothing about the rest. There is
    no `?`, no `checked_`, no comparison — the type system is asked to express a value that does not fit and it
    silently does;
  - `ExistenceRequirement::AllowDeath` means the only error the currency layer can return is "insufficient balance",
    computed on the truncated amount. `ExitError::OutOfFund` therefore fires for the wrong question.

================================================================================
§2  Post-fix, verbatim (state at `ca027df5`)
================================================================================

    	fn transfer(&mut self, transfer: Transfer) -> Result<(), ExitError> {
    		let source = T::AddressMapping::into_account_id(transfer.source);
    		let target = T::AddressMapping::into_account_id(transfer.target);

    		let amount: crate::BalanceOf<T> = transfer
    			.value
    			.try_into()
    			.map_err(|_| ExitError::OutOfFund)?;

    		T::Currency::transfer(&source, &target, amount, ExistenceRequirement::AllowDeath)
    			.map_err(|_| ExitError::OutOfFund)
    	}

`try_into()` on `U256 → u128` uses the checked conversion, so any value ≥ 2¹²⁸ returns `Err` and the transfer fails
with `OutOfFund` — the same error the EVM would have produced had the sender genuinely not owned the money. The
Moonbeam postmortem is explicit that the saturating cast was *kept*: the boundary now rejects, and the interior
conversion (`u128 → BalanceOf<T>`) can still only saturate, which cannot lose funds because a `BalanceOf<T>` that
cannot hold a u128 is not a configuration these chains use.

================================================================================
§3  The types on both sides of the boundary
================================================================================

The value being moved, from `frame/evm/src/lib.rs` (same ref):

    /// A struct that represents the result of an EVM transfer.
    pub struct Transfer {
        /// The source of the transfer.
        pub source: H160,
        /// The target of the transfer.
        pub target: H160,
        /// The value of the transfer.
        pub value: U256,
    }

`value: U256` — 256 bits, no validation, set from the EVM's `msg.value` or from a `CALL`'s value operand.

The ledger side, also from `frame/evm/src/lib.rs`:

    /// Type alias for the balance type from the currency.
    pub type BalanceOf<T> = <<T as Config>::Currency as Currency<
        <T as frame_system::Config>::AccountId,
    >>::Balance;

On Moonbeam, Moonriver, Astar and Acala that resolves to `u128` (the Substrate default and what those runtimes
configure). So the boundary is `U256 → u128`, a 128-bit narrowing, and the pre-fix code narrowed it by discarding the
high half instead of refusing it.

================================================================================
§4  Where the function sits

`StackStateT` is the EVM's state backend as seen by the interpreter. Every value movement inside a Frontier chain
funnels through the methods of that trait, and `transfer` is the only one that moves native currency:

    EVM CALL with value            → StackStateT::transfer  → Currency::transfer → Substrate account storage
    top-level tx value             → StackStateT::transfer  → (same)
    SELFDESTRUCT / balance ops     → StackStateT::deposit / withdraw / reset_balance
    contract balance read (`BALANCE`) → StackStateT::balance  → Currency::free_balance, as U256

`balance` reads the real Substrate balance and widens it to `U256` (lossless); `transfer` narrowed the write. So the
read direction was correct and the write direction was lossy, which is why the attacker's *apparent* balance could
exceed their *real* one in a way nothing reconciled: the discrepancy lived inside contract storage (the wrapper's
`balanceOf` mapping), not in either ledger.

================================================================================
§5  What shipped, per chain

    Moonbeam      Runtime 1606, 2022-06-27 — truncation removed; maintenance mode during remediation, then released
    Moonriver     Runtime 1606, 2022-06-27 — same; a governance motion on 2022-07-01 removed an invalid balance
                  generated while testing resolutions
    Astar         patched within the same disclosure window (Astar maintains its own fork of Moonbeam's fork)
    Acala         patched within the same disclosure window; contributed to the bounty

The public artifacts: Moonbeam's postmortem (2022-08-01) and its stated fix link
`https://github.com/PureStake/frontier/compare/652abf16...ca027df5`; Immunefi's bugfix review (2023-01-04) with the
$1M payout split Moonbeam $430k / Astar $250k / Polkadot $250k in DOT / Acala $70k; and CVE-2022-31111.
