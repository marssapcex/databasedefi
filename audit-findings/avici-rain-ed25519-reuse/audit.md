Avici / Rain — one signature, counted twice

name  : Avici (self-custodial neobank, Solana) on card infrastructure by **Rain**. The vulnerable programs are Rain's
        Solana card contract suite — an **authorization** program (`SubmitSignatures`) and a **collateral** program
        (`AddCollateralAdmin`, `WithdrawCollateralAsset`)
date  : **2026-08-28**. Attacker wallet funded 13:40 UTC, dormant ~3 h, first malicious instruction **16:49:48 UTC**;
        Avici's first statement 18:42 UTC; 10,000 SOL moved out 19:02:45 UTC; wallet emptied 19:26:34 UTC.
        (Several outlets dateline the story 29 August because that is when the reconciliation and refunds were announced.)
impact: **$500,859.22 from 1,685 Avici users**, per Avici's own reconciliation and DefiLlama's figure. **Tria**, another Rain
        client, separately reconciled **636 users / $431,945** — the two official numbers sum to **~$932,804**. On-chain
        totals are higher (~$1.1M; CertiK: 10,000 SOL → ~$1.02M USDC → ~418 ETH) because the attacker worked across every
        program still running the old contract version. **Attacker's starting capital: 1.79 SOL ≈ $190.**
type  : **authorization bypass / privilege escalation in an on-chain signature check.** Not a key compromise, not an upgrade
        attack, not a Solana or Ed25519 failure. Analysts' reconstruction: the program verified *two* signatures but resolved
        the second check to the *first* verification instruction, so the runtime validated the attacker's own signature a
        second time and the program concluded that a second, distinct party had authorised an admin change
status: **no public source, no post-mortem.** Neither Avici nor Rain has published the vulnerable code, the patched program
        ID, an audit history or a root-cause report; the upgrade authority was reportedly not used at all (unchanged since
        March 2025), so the fix cannot be read off an upgrade diff either. This folder therefore quotes the transaction-level
        description that multiple independent researchers agree on, states the four bindings any Ed25519 introspection check
        must satisfy, and reconstructs the aliasing defect **to the letter of the reported behaviour** (src.md §4-§5). Every
        snippet is labelled reconstruction; the money and the timeline are reported facts

## Verdict: the signature was real; the *binding* was not

Solana has no native "verify a signature" instruction inside a program. The idiom is instruction introspection: a transaction
carries a separate call to the **Ed25519 precompile program**, which either succeeds or aborts the whole transaction, and the
business program then reads that instruction out of the instructions sysvar and decides what it proves.

That indirection is where the bug lives, and it has exactly four things to get right — all four are required, and dropping any
one of them turns a verification into a formality:

    1. WHICH instruction   the check must read a specific, expected instruction slot — and the same slot must not be
                           readable by two different checks
    2. WHICH program       that slot must be the Ed25519 precompile, not something that merely looks like it
    3. WHICH key           the pubkey parsed from it must equal the key the business logic requires for *this* role
    4. WHICH message       the signed bytes must equal the exact payload being authorised, in this transaction, for this
                           account and this action

Reported behaviour of the Rain contract: **binding 1 failed.** The attacker's own Ed25519 verification was placed where the
first check reads it, and the *second* check — the one that is supposed to prove a different party consented to
`AddCollateralAdmin` — resolved to the same instruction. One signature, two satisfied checks. The attacker's key then passed as
"admin", on their own account, for their own benefit.

Nothing in that chain is a cryptographic break. The Ed25519 precompile did its job perfectly: it verified the signature it was
handed, over the message it was handed, from the key it was handed. **The contract asked the wrong question and accepted the
right answer to it.**

## The shape of the shakedown

    starting capital        1.79 SOL (~$190) bridged in via deBridge at 13:40 UTC
    waiting time            ~3 h of dormancy before touching anything (no probing traffic to alert on)
    first malicious call    16:49:48 UTC
    pattern, per victim     SubmitSignatures (+ Ed25519 precompile)
                            → AddCollateralAdmin      (attacker becomes admin of the victim's collateral account)
                            → WithdrawCollateralAsset (sweep the card balance)
    scale                   ~1,100+ collateral accounts escalated; 14,672 transactions signed, 2,344 failed;
                            125 distinct sending accounts identified by one tracker
    per-victim economics    median ~$24; largest single loss in the reviewed sample $5,268; one withdrawal 2,346.77 USDT
    exit                    10,000 SOL to MsaXH6cG…TFu at 19:02:45 (split 33 s later into 6,999.98 + 2,999.99);
                            ~455.9 ETH into Tornado Cash between 19:20 and 20:00 UTC; wallet empty by 19:26:34

The median of **$24** is the detail that tells you what kind of system was attacked. This was not a whale-hunting exploit; it
was a **sweep of a mass-market custodial pool** — thousands of small prepaid card balances, each too small to be worth a
targeted attack, all reachable through one admin role on accounts that were never designed to have a second admin at all.

## Why this is the corpus's clearest "shared infrastructure" incident

Rain issues cards for dozens of neobanks. One contract version, one bug, one night:

    Avici    $500,859.22   1,685 users    refunded 100% + 10% cashback, funded by Rain
    Tria     $431,945      636 users      refunded 100% + 10% cashback
    KAST     stated not affected — it was not running the vulnerable version
    others   a long list of Rain-powered card programmes was named as "affected or at risk" by one analyst;
             independent verification of that list was never completed

So the same defect arrived at users of two unrelated brands, because the balances of both brands sat in the same code. Avici's
own product was not the thing that broke — its self-custodial wallets (Solana and EVM), swaps, on/off-ramps and EVM card path
were untouched, and the company was careful to say so. But "our wallet is self-custodial" is not a security boundary for money
the user has *already moved out of it* in order to spend.

## What the popular explanations get wrong

**"A single upgrade authority, not a multisig, was the problem."** Wrong, and the researchers who said it later walked it back:
the upgrade key had reportedly not been used since March 2025, and no malicious upgrade occurred. A multisig on the upgrade
authority would not have prevented this by one block. It is a real weakness of the deployment — both programs share one plain
account — but it is a *different* weakness, and it deserves its own line rather than being folded into the cause.

**"Avici was hacked."** The bug was in Rain's contract, which Avici did not write and could not patch; Rain upgraded it across
every affected program. What Avici owned was the exposure: it had moved its users' spendable balances into third-party code and
had no independent monitoring of that code's state (its first public statement came 1 h 53 m after the first drain, and users
were posting losses before it).

**"$1.1M was stolen from Avici."** $500,859.22 is the reconciled Avici figure, and it is the one tied to an actual refund
commitment. The ~$1.1M is the attacker's gross haul across all programmes. Both numbers are true of different sets.

## Honest assessment

**This is a one-bit bug with a nine-figure blast radius pattern.** The four bindings in the verdict are not subtle; they are the
whole content of "verify a signature on Solana". Getting three of them right and forgetting that check #2 must read a
*different* instruction than check #1 produces code that passes every happy-path test — because in a happy-path test the honest
user's transaction *does* contain distinct, correctly-ordered verifications. The bug only exists in the adversary's
arrangement of the same instructions, and that arrangement is free to construct.

**The economic lesson is about the shape of the target, not the size of the bug.** An attacker with $190 and a forged role
swept 1,100 accounts at a median of $24. Card-balance contracts are structurally attractive: many small balances, one
program, a withdrawal path that must run unattended (a card authorisation cannot wait for a human), and a business incentive
to keep balances in the contract rather than the wallet. The per-victim loss is trivial and the aggregate is not.

**The response was unusually good on money and unusually silent on facts.** 100% refunds plus 10% cashback, funded by the
issuer, credited within a day; an IC3 filing; third-party forensics. What is missing is the only thing that would let the next
integrator check its own deployment: **the vulnerable code, the patched program ID, and the audit history.** "Rain has upgraded
all affected programs" is a statement about remediation, not about root cause, and until the code is published every other
Rain client is being asked to trust a description.
