SPL Token-2022 — the fix deletes a parameter, and the tests that would never have found it

§1 the two commits and the thing that landed, §2 why removing the account is stronger than comparing it, §3 the
accessory changes, §4 the tests, §5 what to carry forward.

================================================================================
§1  What changed

Two fixes, a week apart, for two findings Halborn reported on the Token-2022 confidential-transfer extension.

**Fee circumvention** — `4587da1eab…`, 2022-09-14, "confidential-extension: Restrict deposit source and withdraw
dest to base accounts (#3540)". The `destination_token_account` is removed from `Deposit` and `Withdraw`; both
instructions now take one token account and operate entirely within it. Client and tests migrated in the same
commit.

**Non-transferable bypass** — PR #3542, first commit `30870c96e8…`, 2022-09-07, "confidential-extension: forbid
confidential transfer if nontransferable mint". Three guards, one per handler:

    if mint.get_extension::<NonTransferable>().is_ok() {
        return Err(TokenError::NonTransferable.into());
    }

in `process_deposit`, `process_withdraw` and `process_transfer`.

Provenance note, because it matters for anyone quoting this: Halborn's post says the fix is commit `3ddb3c7…` in
the prose and links to `4587da1eab…`. Both exist. `3ddb3c7` ("resolve conflict", 2022-09-14) is a commit on the PR
branch, its parent being `0684d4b0`, the mid-migration "update token client for new deposit syntax" commit;
`4587da1eab` is the squash that landed on master with parent `ac47fb1e382c`. Same tree content, one of them is the
history that matters. Quote `4587da1eab` as the change.

================================================================================
§2  Why deletion beats comparison

The tempting fix is:

    assert_keys_eq!(source_token_account.key, destination_token_account.key);   // not what they did

That would close the two cases Halborn described and leave a class: the instruction still has two account inputs,
so every future reader has to re-derive whether they may differ, and every future feature ("deposit to a friend's
confidential balance", "withdraw to a cold wallet") reopens the question — with a comment saying it is fine because
a fee is charged. The account list is a public API; a security property that depends on an equality between two of
its inputs is a property that a later change can silently drop.

Deleting the input makes the property structural:

    before   Deposit  [source, destination, mint, authority]   two accounts, uncompared
    after    Deposit  [token_account, mint, authority]         one account, nothing to compare

Both writes inside the instruction — `base.amount -= amount` and `pending_balance += amount` — now provably happen
on the same `AccountInfo`, because there is only one. The fee question disappears with it: a deposit or withdrawal
cannot move value between wallets, so it correctly owes no fee, and the only remaining route between wallets is
`Transfer`, where the fee proof lives.

This is the same move as the Cashio patch in the opposite direction. Cashio added the one assertion that binds a
caller-supplied value to something the caller cannot choose; Token-2022 removed the one input whose freedom made
the assertion unaskable. Both replace "the caller promises X" with "X is not expressible".

================================================================================
§3  Accessory changes in the same commit

  - `MAXIMUM_DEPOSIT_TRANSFER_AMOUNT_BIT_LENGTH`: deposit amounts are now capped at 48 bits, with a new
    `TokenError::MaximumDepositAmountExceeded`. The pending balance is stored as a 16-bit `lo` and a 48-bit `hi`
    ciphertext; nothing previously prevented an amount from silently truncating into that split.
  - the wrapped-SOL guard moves: pre-fix, `assert!(!destination_token_account.base.is_native())` lived on the
    withdrawal destination. Post-fix the single account is both source and destination, so the assert sits on the
    one account and covers both directions ("lamports cannot be apparated" / "cannot be vanished").
  - `token/client/src/token.rs` loses the two-account `confidential_transfer_deposit` /
    `confidential_transfer_withdraw` signatures, and the ElGamal/AE key derivation switches from
    `(authority, source_token_account)` to `(authority, token_account)` — a reminder that the encryption keys were
    always per-account, which is the model the two-account form quietly contradicted.

================================================================================
§4  The tests passed the same account twice

Pre-fix test code, from `token/program-2022-test/tests/confidential_transfer.rs`, verbatim:

    token
        .confidential_transfer_deposit(
            &alice_meta.token_account,
            &alice_meta.token_account,
            owner,
            amount,
            decimals,
        )
        .await
        .unwrap();

Every call site in the suite does this: `source == destination`. The vulnerable parameter was never once given two
different values, so the bug was not merely untested — the tests were shaped so that it could not be noticed. A test
suite written from the intended semantics ("deposit to yourself") inherited the same blind spot as the code.

That is the practical lesson for anyone writing tests around an instruction with two similar inputs: add the case
that should fail. `assert!(deposit(A, B).is_err())` would have been a one-line regression test for a critical
finding, and its absence is not a coverage gap but a specification gap — nobody had written down that A and B must
be the same account.

================================================================================
§5  What to carry forward

**Audit the relations, not the accounts.** The pre-fix code checked five properties of each account and zero
properties between them; the three that mattered were all relations. For every instruction, list the accounts and
ask which pairs the handler's correctness depends on — then check that each such pair is either compared or
unrepresentable.

**When a check is missing in N handlers, the design is asking for N-1 of them to be deleted.** The `NonTransferable`
guard had to be added three times (deposit, withdraw, transfer). The instruction set was telling the authors that
those three paths shared a premise; PR #3540 collapsed two of them into one account, which is the right response to
that message.

**Fix the semantics, not the symptom.** "Charge a fee on deposit" would have been a fix that preserved the wrong
model. The correct statement was "a deposit cannot move value between wallets", and the code now says it.

**A blog post is not a source of record.** Halborn's prose and its own hyperlink disagree on the commit, and the
prose is what got copied. For anything historical, cite the repository, and when a post and its links diverge,
quote both and explain — as here.

**Say the impact honestly: zero.** Two criticals in pre-production code, found by review, fixed before release:
`$0`. The value of the finding is that the class exists in every program that keeps a private balance alongside a
public one, and Token-2022 shipped the lesson to everyone else for free.
