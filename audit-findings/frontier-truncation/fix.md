Frontier — `try_into()?`, ten hours, and a $1M payout negotiated from three budgets

§1 the patch, §2 why fail-closed is the right semantics and not just the safe one, §3 the disclosure, §4 the bounty,
§5 what to carry forward.

================================================================================
§1  The patch

`frame/evm/src/runner/stack.rs`, in `StackStateT::transfer`:

    -   T::Currency::transfer(
    -       &source,
    -       &target,
    -       transfer.value.low_u128().unique_saturated_into(),
    -       ExistenceRequirement::AllowDeath,
    -   )
    -   .map_err(|_| ExitError::OutOfFund)
    +   let amount: crate::BalanceOf<T> = transfer
    +       .value
    +       .try_into()
    +       .map_err(|_| ExitError::OutOfFund)?;
    +
    +   T::Currency::transfer(&source, &target, amount, ExistenceRequirement::AllowDeath)
    +       .map_err(|_| ExitError::OutOfFund)

Shipped in Moonbeam and Moonriver Runtime 1606 on 2022-06-27, hours after the report. Moonbeam's own summary of the
change is precise and worth quoting rather than paraphrasing: "Runtime 1606 addressed the issue by removing the
truncation, leaving the saturating cast that was already in place, which prevents any overflow to be executed."

================================================================================
§2  Why `try_into()` is not just "safer"

The EVM's contract with a caller is: *if you cannot afford `value`, the call fails.* That is not an implementation
detail, it is the check every `payable` function in existence relies on — it is why `deposit()` may credit
`msg.value` without asking the sender's balance. Frontier's version of the check was computed on `low_u128(value)`,
so for value ≥ 2¹²⁸ the question "can the sender afford this" was replaced by "can the sender afford the low 128
bits", and the answer was usually yes.

`try_into()` restores the contract by making the conversion itself the check: a value the ledger cannot represent is a
value the sender cannot afford, which is the same `OutOfFund` the EVM promises. The error is not a fallback — it is
the correct semantics for the boundary. The alternative "clamp to `u128::MAX`" would have been a different bug: it
would still move a number the caller did not choose.

The deeper point is about where the cast lives. Pre-fix, the narrowing happened in an **argument position**, inside a
call that looked like every other currency transfer, with no name and no `?`. Post-fix it is its own statement with a
type annotation and a `?`. That is a readability change with security content: the boundary between two numeric
domains is now a line you can point at in review.

================================================================================
§3  10 hours, and an accidental disclosure

    2022-06-27  morning EDT   pwning.eth reports to Moonbeam directly, then files via Immunefi. Astar, Acala,
                              Parity and Moonwell join the assessment.
    2022-06-27  same day      Runtime 1606 prepared and deployed on Moonbeam and Moonriver; both networks placed in
                              **maintenance mode** (only upgrades and governance permitted, blocks still produced)
    2022-06-27  evening       fix verified, maintenance mode lifted. Report to resolution: just over ten hours.
    2022-06-27  hours after   Moonbeam identifies a transaction that had triggered the path during the window —
                              a 2¹²⁸-scale wrapped balance. Testing artefact, not theft.
    2022-07-01                Moonriver governance motion removes the invalid balance
    2022-08-01                postmortem published; notes that "the core vulnerability was inadvertently disclosed by
                              a check-in to a public repository while the Moonbeam team was in the remediation
                              process" — the reason for maintenance mode
    2023-01-04                Immunefi publishes the review; CVE-2022-31111 assigned

Maintenance mode is the interesting operational choice. A chain cannot be paused the way a Solidity protocol can, so
"pause" here means: stop accepting user transactions (transfers, contract calls, DEX trades) while still producing
blocks and processing upgrades. It is disruptive and it is exactly right — while the window was open, anyone who read
the public repo could have minted the fake balance, and a runtime upgrade takes minutes to deploy and seconds to
execute.

================================================================================
§4  The bounty, and what it says about the ecosystem

Reported $1M total, split after negotiation:

    Moonbeam    $430,000
    Astar       $250,000
    Polkadot    $250,000  (in DOT)
    Acala        $70,000  (in DOT)

Moonbeam, Astar and Acala each had (or quickly established) Immunefi programmes with $1M maxima; the bug affected all
of them plus every parachain on the same pallet. pwning.eth's own note on the split is dry — "they decided to split a
$1M bounty after months of negotiation" — and Parity contributed $250k despite having no Immunefi programme at the
time. Acala's share is disproportionate to its exposure, which the researcher notes as generous.

The corpus comparison is blunt: $1M paid here against ~$200M prevented. Cashio, which had never been audited, lost
$52M. Polkadot's XCM bug was reported for a bounty, rated medium, and cost $1.4M when the fix missed a release
branch. Paying researchers is the cheapest line item in every one of these incidents.

================================================================================
§5  What to carry forward

**A cast between two VMs is a security boundary.** The EVM's `U256` and Substrate's `BalanceOf<T>` are not two views of
one number; they are two domains, and the single function that converts between them is the most security-relevant
line in the compatibility layer. Audit the conversions, not just the logic: `low_u128`, `as u128`, `as u64` on a
value that originates outside the program is a truncation waiting for a consumer that trusts the untruncated original.

**Do not truncate what you can reject.** `try_into()?` and `checked_*` are not "defensive"; they are the same answer
the caller's own runtime would give. Anything lossy on the *input* path is a divergence, and divergence between two
ledgers is what an attacker sells.

**"Token wrapper" is the generic victim.** Any contract that credits `msg.value` — WETH-style wrappers, routers that
refund dust, bridges that escrow native — is a mirror of the underlying runtime's correctness. A truncation bug in the
runtime is a mint bug in every one of them, and none of them had a way to notice.

**Test the boundary with values that do not fit.** The exploit needed one value, 2¹²⁸, and every test in the suite
used values that fit comfortably. A single test asserting that `transfer(2**128)` fails would have been the entire
regression suite for a $200M bug — and it is a two-line test.
