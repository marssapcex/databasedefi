Polkadot XCM — moving three bindings eleven spaces to the right, and the four months it took to ship

§1 the patch, §2 why scope is the fix, §3 what the patch does not fix (and what 2.5.2 had to do), §4 the release
process failure, §5 what to carry forward.

================================================================================
§1  The patch

PR #11910, "XCM hardening - fix some regressions", merged 2026-06-25, `764925dbff…`. Functional change, verbatim:

    WithdrawAsset(assets) => {
    -   let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
        self.ensure_can_subsume_assets(assets.len())?;
    -   let mut total_surplus = Weight::zero();
    -   let mut withdrawn = AssetsInHolding::new();
        Config::TransactionalProcessor::process(|| {
    +       let origin = self.origin_ref().ok_or(XcmError::BadOrigin)?;
    +       let mut total_surplus = Weight::zero();
    +       let mut withdrawn = AssetsInHolding::new();
            for asset in assets.inner() { ... }
    -       Ok(())
    -   })
    -   .and_then(|_| {
    +       // ...and place into holding.
    +       self.holding.subsume_assets(withdrawn);
    +       self.total_surplus.saturating_accrue(total_surplus);
    +       Ok(())
    +   })
    },

Plus the same treatment for the other instructions that had the pattern, and a regression test. The PR's own framing
is "defense-in-depth", and the commit message for this hunk is: *"defense-in-depth: partial WithdrawAsset failure has
no side-effects"*.

================================================================================
§2  Why scope is the fix

`TransactionalProcessor::process` gives you: every storage write inside the closure is discarded if the closure
returns `Err`. It says nothing about writes performed by destructors of variables declared outside the closure — and
a `fungibles::Credit` writes on drop. So the pre-fix arm had two different execution scopes in one expression:

    outer scope (commits on error)   `withdrawn: AssetsInHolding` — declares, accumulates, and finally drops here
    inner scope (rolls back)         the debit of the origin account, per `withdraw_asset_with_surplus`

On success both do the same thing, which is why the arm looked correct, passed every happy-path test, and shipped.
On failure they disagree, and the disagreement is exactly "balance restored, supply burned".

The patch removes the possibility rather than detecting it: the credit is now created inside the layer, so the only
way it can be dropped is inside the layer, where the rollback covers it. Note that the fix is not
`assert!(withdrawn.is_empty())` on the error path — an assertion would have to be written in every arm that
accumulates imbalances, and the sibling `ReserveAssetDeposited` arm (src.md §2) shows the team already knew the
correct pattern. One arm was written to the wrong scope.

================================================================================
§3  What the patch does not fix

Runtime 2.5.1 (referendum 1960, live 26 Oct 11:54 UTC, block 22,317,499) stopped new burns. It did not repair the
damage: 4,060,101 dotUSD were already missing from `TotalIssuance`, and there is no extrinsic that sets total
issuance — `Assets::update_supply`-style calls do not exist by design. So:

  - the pool remained mispriced and ~$4M remained extractable by anyone with ordinary mint/redeem/swap calls;
  - the only remedy was a runtime migration, which the Fellowship shipped in `polkadot-sdk` PR #1334 and enacted as
    Runtime 2.5.2 / referendum 1961 on 30 October — rebuild recorded supply from the sum of existing balances,
    touching no balance;
  - in the interval, a Fellowship member used the mispricing deliberately (55 mint/swap/redeem iterations) to move
    3.95M dotUSD out of the pool into a controlled account, which is the reason the loss is $1.4M and not $5.4M.

That interval is the real lesson about "patching fast" on a chain with governance: the technical fix is not the
mitigation. The mitigation is a pause, and there was none — the pool kept trading throughout, and the second wave on
26 October (1.58M dotUSD) happened after the first wave was understood, because the attacker could run its own
relayer once Snowfork stopped theirs.

================================================================================
§4  The release-process failure, stated exactly

    2026-02-16   #10384 merged — leak introduced
    2026-06      bounty report; rated **medium** (dotUSD had not launched, so nothing read supply)
    2026-06-25   #11910 merged to master with a test asserting `TotalIssuance == Σ balances`
    2026-06-26   backported to stable2603
    2026-07-03   stable2606 released **without it** — the branch Asset Hub's runtime is built from
    2026-10-20   the reporter references #11910 in a public forum comment; Parity asks for removal; deleted hours later
    2026-10-22   backported to stable2606 (#13531)
    2026-10-24   first attack message

The interesting failure is not "medium severity was wrong". It is that a merged security fix with a regression test
did not reach the release branch for four months, and nothing flagged the gap — because the fix was filed as
"defense-in-depth" (on the reasoning that higher layers already roll back on failure) and its description talks about
deposit retries, dust classification and BLS key validation. A PR whose body does not say "this fixes a supply-burn
bug" cannot be tracked as a pending security fix by any release process, however careful.

On the rating: at the time it was graded, nothing in production read `total_supply` as an input — dotUSD and its pool
did not exist. Between the rating and the exploit, a stablecoin and a DEX grew on top of the invariant. Severity is a
function of the system at disclosure time, and disclosure time was June while exploitation time was October. The
practical version of that lesson is not "rate harder"; it is that invariants like `TotalIssuance == Σ balances` should
be asserted, not assumed, precisely because new consumers appear.

================================================================================
§5  What to carry forward

**A `Drop` that writes means scope is semantics.** Any RAII type that mutates storage (`fungibles::Credit`,
`NegativeImbalance`, refcounted guards) is a state transition at the end of its lifetime. When it is declared outside
a transactional block, the block protects the writes but not the drop. Audit the declaration site, not the call site:
here the call `withdrawn.subsume_assets(credit)` was inside the closure, and it still leaked, because the *variable*
was not.

**Write the invariant as a test, in invariant form.** `TotalIssuance == Σ balances` after a deliberate partial
failure is a stronger statement than "the balance is unchanged". It is also the only form that would have caught this
— and the test's own comment explains why the bug survived ordinary tooling: extrinsics roll back, and the attack
did not come through an extrinsic.

**A fix in master is not a fix in production.** Release branches need a mechanical check that every security-merged
commit landed, and "defense-in-depth" is not a label that should exempt a commit from that check.

**`min(balance, supply)` is an alarm, not a price.** The Hub's DEX consumed an accounting invariant as an input and
therefore inherited the ability to be wrong about it. Anything that caps a value by a global counter should treat
`value > counter` as a halt condition — that inequality is precisely the state an attacker is trying to create.

**Pause before you patch.** Roughly 40 hours passed between the public report and the fix being enacted. Governance is
not a substitute for a circuit breaker; a pool with one liquidity provider and a wrong price needs a switch, and the
absence of one is why the second wave cost another 1.58M dotUSD.
