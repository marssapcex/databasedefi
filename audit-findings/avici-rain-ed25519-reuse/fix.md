Avici / Rain — the upgrade that was shipped, the fix that the code needs, and the structural one it asked for

§1 what was done, §2 the four bindings as a patch checklist, §3 the structural change that removes the surface, §4 why
multisig-on-the-upgrade-key is a separate issue, §5 what other Rain clients should verify today, §6 scorecard.

================================================================================
§1  What was actually done
================================================================================

    - Rain identified the vulnerability, **upgraded the contract across every program still running the affected version**,
      and stated that no further unauthorised activity was observed afterwards.
    - **No emergency halt.** Solana has no operator lever of the THORChain kind; the fix was a program upgrade, and the
      drain stopped because the code changed.
    - **Full refunds**, funded by Rain, credited to affected users on 2026-08-29 — 100% of the withdrawn balance.
    - Avici added **10% cashback on the amount withdrawn** on top, credited in-app.
    - Avici filed with the **FBI IC3**; Rain engaged third-party forensics and engaged law enforcement and regulators.
    - **Not published:** the vulnerable code, the patched program ID, the audit history, or a root-cause report. Tria
      matched the refund terms.

The remediation is complete on money and silent on engineering. That asymmetry is the thing to complain about, because
"upgraded across all programs" is not something any other integrator can check.

================================================================================
§2  The patch checklist — four asserts, in the order they should be applied
================================================================================

Any Solana program that verifies an off-chain signature through the instructions sysvar needs exactly these:

    [ ] 1  every check reads a DIFFERENT, explicit instruction slot
           - no two roles share an index expression
           - assert it: a unit test that supplies ONE verification instruction and expects a revert
    [ ] 2  every read is pinned to the Ed25519 precompile ID
           - inside a shared helper, not repeated at call sites
    [ ] 3  the parsed pubkey equals the key mandated for that role
           - never "a signature exists"; always "THIS key signed"
    [ ] 4  the parsed message equals bytes recomputed from the accounts and arguments at the point of use
           - include the account key, the action, the amount and a monotonically-increasing nonce so a signature
             cannot be lifted from one context and used in another

Two additional hardening steps that are cheap and would have capped the damage:

    [ ] 5  reject cross-instruction indirection in the precompile data
           (`*_instruction_index != 0xFFFF` → reject). Legitimate transactions almost never need it, and it removes an
           entire class of "which bytes were verified" ambiguity.
    [ ] 6  rate-limit and circuit-break the withdrawal path
           a per-block cap, or a per-account cap per epoch, would have turned 1,100 sweeps into an alert on the first
           hundred. Even a 15-minute pause on more than N admin changes per block would have ended this early.

The single test that would have caught it — and this is the whole incident in one assertion:

    #[test]
    fn one_signature_cannot_satisfy_two_checks() {
        // transaction carries exactly one ed25519 verification, by a key that is NOT the operator
        // then attempt AddCollateralAdmin
        assert!(program.rejects());
    }

That test is nine lines, needs no mock data beyond a program-test bank, and cannot be written accidentally — because it
requires the author to *state* that two roles are two roles.

================================================================================
§3  The structural fix: delete the instruction

`AddCollateralAdmin` should not be callable from a user transaction at all. Consider what it is for: attaching an
administrator to a *user's* collateral account. There is no self-service use case — a user does not need to appoint someone
else to move their card balance. Every legitimate caller is an operator, and operator actions can be expressed as:

    - an operator-signed transaction from a key that is not in the user's transaction at all, or
    - an on-chain authority (a PDA) gated by a multisig over operator keys, or
    - a two-step handshake where the *user* signs the admin grant and a time lock expires before it takes effect

Any of those removes the attacker's ability to *compose* the authorisation himself, which is the property that made this
exploit cheap: the attacker got to choose the entire instruction sequence, including the proofs. If the proof and the action
live in the same transaction, the attacker who can build the transaction can build the proof.

Recommended shape for the next version:

    set_admin(collateral, new_admin):
        require current_admin == OPERATOR_PDA            // not a signature at all
        require now >= pending_admin_set_at + ADMIN_DELAY // 24-72 h
        require new_admin == pending_admin                // two-step
        set_admin(...)

No Ed25519 introspection in the money path, therefore no binding to get wrong.

================================================================================
§4  The multisig point, kept separate and kept

Both programs are upgradeable and share a **single plain account** as upgrade authority, which reportedly had not been used
since March 2025. That did not cause this incident — no malicious upgrade occurred — and the coverage that blamed it was
pointing remediation at the wrong target. It remains a genuine, larger risk: one key can replace the program that holds every
client's card balances, with no signature check to bypass because a new program needs none.

    if the program is final      burn the upgrade authority (or move it to a 3-of-5 with a timelock)
    if it is not final           the authority must not be a single hot key, and its use must be monitored and public
    either way                   the upgrade path should be the *hardest* thing to reach in the system, because it is the
                                 only thing that makes every other check irrelevant

An integrator evaluating a card contract should ask three questions in this order: (1) what can change the code, (2) what can
change an account's admin, (3) what can move a balance. Most due diligence asks (3) first and stops there.

================================================================================
§5  What another Rain client should verify today
================================================================================

Rain says every program on the old contract version was upgraded. That statement is not verifiable from outside, and the
patch was per-program. Concretely, a client can check its own deployment:

    - diff the current program's instruction set against what it sent before the incident (program data hash per upgrade)
    - confirm the *authority* on each program account (single key? shared with another client?)
    - re-run the one-signature test against the live program on a cloned account: build a transaction with a single
      Ed25519 verification by a key that is not the expected signer, then call the admin-grant instruction. On the fixed
      program it must revert; on anything else, it is still exploitable
    - confirm whether the admin-grant instruction is reachable from a user transaction at all (§3), independent of the fix
    - monitor the collateral program for bursts of admin changes — the signature of this attack is trivially detectable
      (1,100 admin grants in ~2 hours, from one fee payer)

The last item is the one that matters beyond this incident: **admin-grant instruction counts are a cheap, precise, and
almost universally unmonitored alert.** One grant a week is normal; forty a minute is an incident.

================================================================================
§6  Scorecard

**What worked:** Rain's detection of the vulnerability and the breadth of the upgrade (every affected program, not just the
loudest one); refunds funded by the party that wrote the code, credited within a day, plus a 10% goodwill credit from Avici;
the honesty about scope (self-custodial wallets, swaps, on/off-ramps and the EVM path untouched — all of which the transaction
logs support). The stop-bleed was fast once the cause was known: 10,000 SOL left at 19:02, the wallet was empty at 19:26, and
the upgrade followed.

**What failed:** one index expression. The program verified two signatures and read the same instruction twice; the second
role was decorative from the day it was written. Around it, the standard systemic failures: no audit disclosure for a contract
holding other people's spending money, no rate limit or circuit breaker on a mass account-mutating path, and no monitoring —
Avici's first statement came 1 h 53 m after the first drain, and users found out from their own balances.

**The transferable lesson, in one line:** on Solana, *a signature check is an assertion about which instruction you read*,
and the difference between "verify the signer" and "verify that a signature exists somewhere in this transaction" is the
difference between a contract and an open door. The attacker spent $190 to ask the question. The code answered it twice.
