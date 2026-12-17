Frontier — `msg.value` cut from 256 bits to 128, so the EVM and the ledger disagreed about what was paid

name  : Parity `frontier` (Substrate's EVM compatibility pallet) — `StackStateT::transfer`, `transfer.value.low_u128()`
        affected: Moonbeam, Moonriver, Astar, Acala (and every parachain building on the same pallet)
date  : reported and patched **2022-06-27** (Moonbeam/Moonriver Runtime 1606, same day); public disclosure 2023-01-04
        via Immunefi; CVE-2022-31111. The "January 2023" date attached to this bug is the write-up, not the fix
impact: **$0 stolen, ~$200M at risk** across the three chains — wrapped-native contracts (WGLMR, WMOVR, WASTR, WACA),
        their DEXes, and by extension lending markets that would have accepted the fake wrapped balance as collateral.
        pwnning.eth's report was paid **$1,000,000**, split Moonbeam $430k / Astar $250k / Polkadot $250k (in DOT) /
        Acala $70k — the first seven-figure payout in the corpus
type  : numeric-domain truncation between two virtual machines. The EVM carries value in `U256`; the Substrate
        currency carries it in `BalanceOf<T>` (u128 on these chains). Frontier's transfer introduced the `U256 → u128`
        conversion with `low_u128()` — a **lossy cast that cannot fail** — and passed the result to
        `Currency::transfer`. Everything above it kept the original `U256`:
        the caller was charged the truncated amount, while the callee's `msg.value` was the full 256-bit number. A
        contract that trusts `msg.value` (a WETH-style wrapper, a DEX router) then credits value that was never paid,
        and the balance check that would normally fail — "does the sender have this much" — never runs, because the
        amount it inspects is zero
src   : `moonbeam-foundation/frontier` (the maintained fork; the same code shipped from `Paritytech/frontier` and
        `PureStake/frontier`), `frame/evm/src/runner/stack.rs` at `652abf16` — pre-fix, verbatim in src.md §1
        fix: the comparison Moonbeam's post cites, `652abf16...ca027df5`; post-fix the cast is
        `transfer.value.try_into().map_err(|_| ExitError::OutOfFund)?` — fail closed instead of truncate. src.md §2
        PoC: none published as code, but the sequence is three EVM calls and pwning.eth described it in full. poc.md
        reconstructs it with the arithmetic laid out (§1-§3) and separates what is quoted from what is derived (§4)

## The bug, precisely

Frontier executes EVM bytecode inside a Substrate runtime. When EVM code transfers value — a `CALL` with a non-zero
value, or the top-level transaction's own value — it goes through one function:

    fn transfer(&mut self, transfer: Transfer) -> Result<(), ExitError> {
        let source = T::AddressMapping::into_account_id(transfer.source);
        let target = T::AddressMapping::into_account_id(transfer.target);

        T::Currency::transfer(
            &source,
            &target,
            transfer.value.low_u128().unique_saturated_into(),   // ← 256 bits in, 128 bits out
            ExistenceRequirement::AllowDeath,
        )
        .map_err(|_| ExitError::OutOfFund)
    }

`transfer.value` is `U256`, fully controlled by the caller (it is `msg.value` as the EVM sees it). `low_u128()` keeps
the bottom 128 bits and discards the rest; `unique_saturated_into()` widens the u128 into the chain's balance type.
For any value ≥ 2¹²⁸ the result is *not* the value — and for exactly 2¹²⁸ it is zero.

The consequence is not "a big transfer becomes a small one". It is that the check and the effect are computed from
different numbers:

    EVM semantics expected    transfer(value) succeeds iff source has ≥ value, and moves exactly value
    actual                    transfer(low_u128(value)) succeeds iff source has ≥ low_u128(value), moves that much
    contract's view           msg.value == value  (the full 256-bit number, untouched)

A `payable` function that mints a claim proportional to `msg.value` — which is *the* standard wrapped-native pattern —
therefore mints against a number the chain never saw.

## Why this one is worse than a plain cast bug

Most truncations are self-contained: the program is wrong about a quantity, and later asserts about it fail. Here the
two halves of the system never meet. The EVM's accounting (`balanceOf` in Solidity) lives in contract storage; the
real accounting lives in Substrate's `Account` storage; only `StackStateT::transfer` bridges them, and it bridged them
with different numbers in each direction. Nothing in either layer was inconsistent on its own, the transaction
succeeded, and no revert was possible — the fee was paid, the call returned, and the wrapper's ledger said the
attacker was enormously rich.

That is the same shape as the Polkadot XCM incident in this corpus — value recorded on one side of an interface,
value moved on the other — and, at the level of the class, the same shape as Cetus's `checked_shlw`: a numeric
assumption that two representations agree.

## Timeline

    2022-06-27  morning (EDT)  pwning.eth reports privately to Moonbeam, then files with Immunefi; Astar, Acala,
                               Parity and Moonwell pulled in
    2022-06-27  same day       Moonbeam and Moonriver ship Runtime 1606, removing the truncation; both networks put
                               into maintenance mode (upgrades and governance only) during remediation, then released
    2022-06-27  hours after    Moonbeam identifies a suspicious transaction that had triggered the path
                               (340,282,366 T MOVR-scale, i.e. 2¹²⁸ in wei-sized units) — testing artefacts, not theft
    2022-07-01                 Moonriver governance motion removes an invalid balance generated during testing
    2022-08-01                 Moonbeam publishes the post-mortem; notes the core issue was inadvertently disclosed by
                               a check-in to a public repository mid-remediation, which is why maintenance mode existed
    2023-01-04                 Immunefi publishes the bugfix review and the $1M payout
    later                      CVE-2022-31111 published

## Honest assessment

This is the cleanest bug in the corpus: one lossy cast, in one function, with a one-line correct version, in a system
whose whole purpose is to host Ethereum semantics on a chain that does not have Ethereum's numeric range.

Three observations worth keeping:

**The correct fix is the boring one.** `try_into()` returns `Err(OutOfFund)` for anything that does not fit, which is
exactly the semantics the EVM already promises: a transfer of more than the sender holds must fail. Moonbeam's
postmortem adds the detail that matters for regression-safety — they removed the truncation and *left the saturating
cast in place*, so an overflow can no longer be absorbed silently. "Fail closed at the boundary" is the whole fix.

**Boundary types deserve boundary names.** `low_u128()` reads like a field extraction, not like a money-losing
operation. The chain's `BalanceOf<T>` and the EVM's `U256` are different domains, and the only function that converts
between them was doing it implicitly, in an argument position, with no name. The post-fix code has a named `amount`
with a `?` on it, which is a small thing that makes the failure mode visible.

**Seven figures of bounty is a rational price for this.** ~$200M at risk across three chains for a payout of $1M —
and the payout had to be negotiated *down* from the $1M-per-programme maxima that Moonbeam, Astar and Acala each had.
The economics of the corpus's other entries — $52M lost for a missing `assert`, $1.4M lost for a fix that missed a
release branch — exist because nobody paid a researcher before the fact.
