ApeChain — a rollback that forgot the debt, and 28 doublings in one transaction

name  : ApeChain (chain 33139) — native yield accounting in the node, Caldera/Constellation fork of go-ethereum — folder apechain
date  : 2026-12-02 18:03:34 UTC exploit; 18:04:59 UTC bridge release on Ethereum; ~18:29:04 UTC last block 56,535,991; patch on testnet 12-05; mainnet restart 12-08 19:44:53 UTC
impact: 1 APE became 268,435,456 APE in a single transaction; 138,000,000 of it crossed the LayerZero bridge and the Ethereum adapter released 138M real APE from ApeCoin Staking ~85 seconds later — ~$9.87M at the time (Yuga's own bounty valuation: $9,895,980). ~130.4M unbacked APE froze on ApeChain and was wiped by a governed state change at restart. APE fell to an all-time low; the L1 (and several rollups) stopped for six days; Otherside's launch slipped
type  : state-rollback bug below the contracts — a "yield debt" field was zeroed by `SelfDestruct` with a direct assignment instead of a journalled write, so a deliberately reverted call restored the balance but not the offsetting liability, leaving the account spendable twice. Compounded 28 times in one transaction
src   : ConstellationCrypto/geth-apechain — `core/state/journal.go` (`balanceChange`, `debtChange`, `flagChange`, `revert`) quoted verbatim; `core/state/state_object.go` (the five yield fields); `core/state/statedb.go` `SelfDestruct` as reproduced by Certora from the pre-fix tree and the fix commit `b72efb9 → aee3b6f`. See src.md
        PoC: none published. Certora reproduced it against pre-exploit state; poc.md is a **text simulation** of the 28-round loop plus a table of what the journal does and does not restore
        fix: commit `b72efb9 → aee3b6f` — append a `debtChange` entry before clearing the debt, and gate it on `selfDestructDebtJournaled()` so pre-activation blocks still replay with the old (buggy) behaviour. See fix.md

## The feature, and the five numbers that replaced a balance

ApeChain gives accounts native yield: APE bridged in is put to work on Ethereum, and the balance on
ApeChain grows. Because "grows" has to survive delegation, the chain stops storing a single balance and
stores five fields per account:

    Flags     0 = automatic, 1 = disabled/void, 2 = delegated
    Fixed     the fixed part of the book value
    Shares    the yield-bearing part
    Debt      an offsetting liability
    Delegate  where the yield goes (Flags = 2)

    automatic:  balance = shares × sharePrice + fixed − debt
    otherwise:  balance = fixed − debt

Delegation is where `Debt` earns its keep. When A delegates to C, the node books C's `Fixed` **and**
`Debt` up by the same amount B — so C's spendable balance is unchanged (`B − B = 0`) while the shares
accrued on that B are C's to keep. `Debt` exists purely to cancel a second booking. It is not a fee, not
a loan, and never meant to be spendable.

Which makes it exactly the kind of number whose disappearance is money.

## The journal

Every EVM node keeps an undo log. When a call fails, the journal is replayed backwards and each entry
restores what it captured. ApeChain added three entry types for the new fields (src.md §2):

    flagChange     restores  prevFlags, prevFixed, prevShares, prevDelegate
    balanceChange  restores  prevFixed, prevShares
    debtChange     restores  prevFixed, prevShares, prevDebt

Read the middle line again: `balanceChange` has **no field for debt**. That is not a bug by itself —
`balanceChange` is only supposed to cover a balance write. It becomes a bug the moment a debt write
happens without its own entry.

## The three lines in `SelfDestruct`

`SelfDestruct` has to clear an account completely. On a yield chain that means clearing delegation too,
so the pre-fix code did it in three steps:

    stateObject.SetFlags(types.YieldDisabled, nil)   // unwinds delegation, converts shares to fixed
                                                     // journalled: flagChange (flags/fixed/shares/delegate)
    stateObject.data.Debt = new(uint256.Int)         // zero the debt so SetBalance(0) clears everything
                                                     // NOT journalled — a bare assignment
    stateObject.SetBalance(new(uint256.Int))         // zero the balance
                                                     // journalled: balanceChange (fixed/shares)

The second line is the only irreversible one. Its comment explains *why* it exists — `SetBalance(0)` on a
delegated account writes the debt back into the fixed amount, so the debt has to go first or the account
is not actually cleared — and that reasoning is correct for an account that stays destroyed.

It is wrong for an account that comes back.

## The 28 rounds

    1. the attacker points their yield at a contract they control (Flags = 2, Delegate = D)
       — the delegation books the attacker's whole balance B onto D as Fixed = B, Debt = B, so
       D's spendable balance is 0
    2. inside a call, D self-destructs → SetFlags(disabled), Debt := 0 (unjournalled), SetBalance(0)
    3. the call is then *deliberately reverted* → the journal replays: flagChange restores flags, fixed,
       shares and delegate; balanceChange restores fixed and shares; **nothing restores debt**
    4. after the revert, D is a live delegate with Fixed = B and Debt = 0 → spendable balance = B
    5. the attacker pulls B back out of D, and now holds 2B

Repeat. Each round doubles: `2^28 = 268,435,456`. One APE in, 268 million out, one transaction, block
56,533,726.

The detail that makes this a *chain* bug rather than a contract bug: the attacker never needed an exploit
contract on Ethereum, never needed a bridge flaw, and never forged anything. The state transition the node
committed was arithmetically valid — it was the undo that was incomplete. `SelfDestruct` was correct, the
journal was correct, and the composition of the two was not.

## The bridge did exactly what it was told

138M APE went out through ApeChain's LayerZero OFT in the same transaction. LayerZero's verifiers
confirmed the message — correctly, because ApeChain really had sent it — and the Ethereum adapter
withdrew 138M APE from ApeCoin Staking and released it (Ethereum block 26,544,111, 18:04:59 UTC). The
adapter was left at zero.

No contract on that path asks whether the APE it is releasing was ever backed. A bridge is a peg: it
trusts the source chain's statement of what is locked. LayerZero's CEO said this was not a bridge
exploit, and he is right — which is the uncomfortable part. A peg cannot be secured on the destination
side against a source chain that can print.

## What was done

    18:29 UTC     chain paused (sequencer stopped); outbound bridging halted on every destination chain
    12-03         post-mortem; Yuga flags the attacker to exchanges, bridges, stablecoin issuers, law
                  enforcement; 10% bounty offered under SEAL Safe Harbor, capped at 989,598 USDC,
                  deadline 12-04 18:00 UTC
    12-05         patched node on Blue testnet; disclosure that the bug arrived with the April 2026
                  Nitro v3.9.8 port (not at launch, correcting the first post-mortem's "since genesis")
    12-08         mainnet restart, block 56,535,992; the attacker's ~130.44M APE wiped to zero by a
                  governed state change (undisclosed mechanism)
    outstanding   the 138M APE owed to the Ethereum adapter — Yuga pledged treasury APE; as of 12-09 the
                  multisig held it but had not deposited; 4,431.84 ETH had not moved

## Why this case belongs here

Two reasons, and the second one is the one worth the folder.

The first: it is the same failure as Initia, one layer down. There, a library let a value claim a type it
did not have; here, a journal let an account keep a balance whose offsetting liability had been erased.
Both are *the accounting disagreeing with reality inside one transaction*, and both were found by someone
reasoning about what a revert actually restores.

The second: it falsifies the assumption that bridges are where cross-chain risk lives. The contracts were
fine. The token was fine. The bridge was fine. The chain said "this account has 268 million APE", and
every layer above it — OFT, verifier, adapter, staking contract — behaved correctly and paid out real
assets. Certora's framing is the right one: three chains since September where a bug *below* the
contracts let the chain accept unbacked balances, and a peg that worked as designed converted that into
money on the other side.

A chain that can be wrong about a balance is a mint. Nothing upstream of it can tell.
