ApeChain — the nine-line patch, and the invariant it restores

================================================================================
1. The shipped fix
================================================================================

`core/state/statedb.go`, `SelfDestruct`, commit `b72efb9 → aee3b6f` (+9 lines), as reproduced by Certora:

    // Convert to YieldDisabled first (unwinds delegation, converts shares to fixed),
    // then zero Debt so SetBalance(0) fully clears all fields.
    stateObject.SetFlags(types.YieldDisabled, nil)
    // Blocks before activation must replay with the unjournaled write.
    if s.selfDestructDebtJournaled() {
        s.journal.append(debtChange{
            account: addr,
            prevFixed: stateObject.data.Fixed.Clone(),
            prevShares: stateObject.data.Shares.Clone(),
            prevDebt: stateObject.data.Debt.Clone(), // the value a revert now restores
        })
    }
    stateObject.data.Debt = new(uint256.Int) // the write that had no undo
    stateObject.SetBalance(new(uint256.Int))

Three properties of the patch are worth copying into any consensus-code fix:

    it restores a *triple*, not a field
        `debtChange` carries `prevFixed`, `prevShares` and `prevDebt`. Fixed/Shares/Debt are one
        accounting object stored as three integers; restoring two of them is precisely the bug

    it is block-gated
        `selfDestructDebtJournaled()` is false before activation, so historical blocks still replay
        through the unjournaled write and produce the same state root. A fix that changes past execution
        is a fork, not a fix. Contracts never face this; chain code always does

    it is at the write site, not at the call site
        the temptation was to make the *attacker's* pattern illegal (no self-destruct inside a reverted
        frame, no same-transaction create/destroy). The patch instead makes the state transition
        journalled, which fixes every future caller of `SelfDestruct` for free

Rollout: patched node on the Blue testnet 2026-12-05, initial testing successful; mainnet restarted
2026-12-08 19:44:53 UTC at block 56,535,992.

================================================================================
2. The invariant to test, not to reason about
================================================================================

The bug is not "someone forgot an entry". It is that **`SelfDestruct` was allowed to write a field that
the journal could not restore**, and nothing in the codebase asserted otherwise. Two tests would have
caught it, and neither needs the attacker's ingenuity:

    round-trip property
        snapshot → apply a state transition → revert → compare *every* field of the account against the
        snapshot. Not the balance — the balance was identical after the revert that mattered. All five:
        Flags, Fixed, Shares, Debt, Delegate

    write-audit
        every assignment to `data.Debt` outside `adjustDebt`/`journal.append(debtChange{...})` is a bug.
        A grep, a linter rule, or an unexported field with a single mutator would each have found line 684

The generic form: **a journalled state machine must be closed under its own writes.** If a field can be
written by any code path, the journal must be able to restore it from that path. The mutation-kind enum
already had `journalMutationKindYield` with the comment "debt/flag re-splits of Fixed/Shares/Debt that
leave Balance() unchanged" — the design *knew* these writes were special and still let one bypass the
mechanism.

================================================================================
3. What no patch on this chain can fix
================================================================================

    the 138M APE that left. It was released by the Ethereum adapter against a valid message, at
    Ethereum block 26,544,111, 85 seconds after the ApeChain transaction. Yuga pledged treasury APE to
    refill the adapter; as of 2026-12-09 the multisig held ~141.96M APE and had not deposited it

    the ~130.4M still on ApeChain. It was removed by a "governed state change" at restart, mechanism
    undisclosed. That is an edit to chain state outside the EVM, and it deserves to be recorded as
    such: defensible here, but it is a precedent every chain should decide *before* it needs it

    the 4,431.84 ETH. Unspent in 0x6a3b…6fCD. The 10% bounty (capped at 989,598 USDC, deadline
    2026-12-04 18:00 UTC, SEAL Safe Harbor terms) expired with nothing returned

================================================================================
4. The bridge question, which is the uncomfortable one
================================================================================

Nothing on the destination side can validate a source chain's solvency. The OFT released because ApeChain
said 138M APE was locked; the verifiers were correct; the adapter was correct. A peg is an IOU against a
chain you do not control, and a chain bug is indistinguishable from a mint.

What a bridge operator can actually do, and what ApeChain's response implicitly conceded:

    rate limits and caps per route      so a single transaction cannot move a chain's worth of value
                                        (Initia's 20%/hour cap was added after its November incident —
                                        and then bypassed by impersonating governance, which is the
                                        same lesson at a different layer)
    reconciliation against source        a periodic attestation of locked supply vs released supply,
                                        with a pause on divergence — slow, but it is the only check that
                                        is about backing rather than about message validity
    treat chain-halt signals as alarms    the halt at 18:29 was 25 minutes after the release at 18:04.
                                        An outbound-transfer freeze that follows the first anomalous
                                        block, not the first public statement, is what limits a loss

================================================================================
5. The line to keep

A balance is a claim, and every field that modifies it is money. `Debt` looked like bookkeeping — an
offset that exists so a second booking does not count twice — and it was worth $9.87M the moment a revert
forgot it. Certora's summary is the one to carry into any chain-level review: this is one of three chains
since September where a bug *below* the contracts let the chain accept unbacked balances while a peg that
worked exactly as designed paid out real assets on the other side.

The contracts were audited. The token was audited. The bridge was audited. The node's undo log was not.
