ApeChain — the journal entries, the fields, and the three lines that were not symmetric

Quoted unmodified from ConstellationCrypto/geth-apechain (the repository went public on 2026-12-05;
default branch `apechain-v3.12.4`, i.e. **after** the fix). `journal.go` and `state_object.go` are quoted
from that branch. The `SelfDestruct` body is quoted as reproduced by Certora's write-up of the fix commit
`b72efb9 → aee3b6f` — we did not read the pre-fix tree, so that block carries their provenance, not ours.

================================================================================
§1  core/state/state_object.go — a balance is five fields
================================================================================

The account struct gains the yield state, and "empty" has to be redefined around it:

    // empty returns whether the account is considered empty.
    func (s *stateObject) empty() bool {
        return s.data.Nonce == 0 && s.yieldFieldsEmpty() && bytes.Equal(s.data.CodeHash, types.EmptyCodeHash.Bytes())
    }

    func (s *stateObject) yieldFieldsEmpty() bool {
        return s.data.Flags == 0 && s.data.Fixed.IsZero() && s.data.Shares.IsZero() &&
            s.data.Debt.IsZero() && s.data.Delegate == (common.Address{})
    }

    Flags      yield mode: 0 automatic, 1 disabled/void, 2 delegated
    Fixed      the non-yielding part of the book value
    Shares     the yield-bearing part
    Debt       the offsetting liability booked when this account holds someone else's delegated balance
    Delegate   the account the yield is delegated to (Flags = 2)

The accounting rules, as ApeChain documents them and as the post-mortem restates them:

    automatic   balance = shares × sharePrice + fixed − debt
    otherwise   balance = fixed − debt

`Debt` is the cancellation term: delegating B to C books `Fixed += B` and `Debt += B`, so C's spendable
balance does not move while the yield on B becomes C's.

================================================================================
§2  core/state/journal.go — three entries, and the one that is missing a field
================================================================================

    // Changes to individual accounts.
    balanceChange struct {
        account    common.Address
        prevFixed  *uint256.Int
        prevShares *uint256.Int
    }
    debtChange struct {
        account    common.Address
        prevFixed  *uint256.Int
        prevShares *uint256.Int
        prevDebt   *uint256.Int
    }
    flagChange struct {
        account      common.Address
        prevFlags    uint8
        prevFixed    *uint256.Int
        prevShares   *uint256.Int
        prevDelegate common.Address
    }

and their constructors, which is where the asymmetry becomes visible:

    // prevBalance is the logical balance (stateObject.Balance()) before the change.
    func (j *journal) balanceChange(addr common.Address, prevBalance, prevFixed, prevShares *uint256.Int) {
        j.stashBalance(addr, prevBalance.Clone())
        j.append(balanceChange{
            account:    addr,
            prevFixed:  prevFixed.Clone(),
            prevShares: prevShares.Clone(),
        })
    }

`balanceChange` stashes the *logical balance* for pre-transaction bookkeeping, but the entry it appends
carries only `prevFixed` and `prevShares`. Replay it after a debt write and you get the fixed amount back,
with the debt still zeroed — balance = fixed − 0 = the whole delegated sum.

The yield mutation kind is declared for exactly this family of writes:

    // ApeChain: debt/flag re-splits of Fixed/Shares/Debt that leave Balance() unchanged.
    journalMutationKindYield

and the revert loop is the ordinary one — every entry that was appended gets `revert` called, in reverse:

    func (j *journal) revert(statedb *StateDB, snapshot int) {
        for i := len(j.entries) - 1; i >= snapshot; i-- {
            // Undo the changes made by the operation
            j.entries[i].revert(statedb)
            ...
        }
    }

The loop is correct. It can only undo what was appended. **A write that never became an entry never
happens, in reverse.**

================================================================================
§3  core/state/statedb.go — SelfDestruct, before the fix
================================================================================

Reproduced by Certora from the pre-fix tree (their annotation, not ours):

    stateObject.SetFlags(types.YieldDisabled, nil) // journaled if the mode changes
    stateObject.data.Debt = new(uint256.Int)       // not journaled
    stateObject.SetBalance(new(uint256.Int))       // journaled

Three writes, two undo records. The middle one is a bare struct assignment — no `adjustDebt` helper, no
`j.append(...)` — because "clear the debt so `SetBalance(0)` actually clears the account" reads like
housekeeping rather than a state change with a liability attached.

Why the port did it that way is documented by Quit's December 4 post: ApeChain's April 2026 move to
Nitro v3.9.8 brought in a go-ethereum change that clears a self-destructed account with `SetBalance(0)`,
and on a yield delegate that call writes the debt back into `Fixed`, so the account is not cleared. The
port therefore zeroed the debt first. On a chain where the only `SelfDestruct` that matters is a
permanent one, the reasoning holds.

================================================================================
§4  The fix — journal the debt, and gate it for replay
================================================================================

The patch is nine lines in `SelfDestruct` (`core/state/statedb.go`, commit `b72efb9 → aee3b6f`), quoted as
Certora reproduces it:

    681 688// Convert to YieldDisabled first (unwinds delegation, converts shares to fixed),
    682 689// then zero Debt so SetBalance(0) fully clears all fields.
    683 690 stateObject.SetFlags(types.YieldDisabled, nil)
    691+// Blocks before activation must replay with the unjournaled write.
    692+if s.selfDestructDebtJournaled() {
    693+ s.journal.append(debtChange{
    694+ account: addr,
    695+ prevFixed: stateObject.data.Fixed.Clone(),
    696+ prevShares: stateObject.data.Shares.Clone(),
    697+ prevDebt: stateObject.data.Debt.Clone(),   // the value a revert now restores
    698+ })
    699+}
    684 700 stateObject.data.Debt = new(uint256.Int)    // the write that had no undo
    685 701 stateObject.SetBalance(new(uint256.Int))

Two things are worth taking from this beyond "it works":

    the entry saves all three fields, not just the debt. A revert has to restore a consistent triple —
    `Fixed`, `Shares` and `Debt` are one accounting object that happens to be stored as three
    integers, and a partial restore is how this bug existed in the first place

    the fix is *block-gated*. Pre-activation blocks must still replay through the unjournaled write,
    or every historical block after the patch would produce a different state root. This is the part
    of consensus-layer bug fixes that contracts never have to think about: a fix that changes past
    execution is not a fix, it is a fork

================================================================================
§5  What is not quoted, and why

    the pre-fix `SelfDestruct` as it exists in the repository — not public; the repo's history starts
    after the incident (created 2026-12-05, ApeChain-specific history from 2026-11-20). §3 is therefore
    Certora's reproduction of the diff context, labelled as such

    `stateObject.Balance()` and `adjustDebt` — the yield arithmetic is quoted from ApeChain's own
    documentation and the post-mortem (§1) rather than from these functions, which we did not fetch

    the attacker's contracts — not published, no public PoC. poc.md is a simulation.
