SPL Token-2022 — the two exploits nobody ran: a fee-free transfer and a non-transferable token that moves

No transaction, no attacker, no address: this bug was found in review and fixed before release, so there is no
on-chain PoC to reproduce and none was published. What follows is the instruction sequence that the pre-fix code
(src.md §1-§3) permits, written so that it can be executed against a pre-fix build in a local validator. §1 fee
circumvention, §2 non-transferable bypass, §3 the witness accounts, §4 what is verified and what is reasoned.

================================================================================
§1  Bypassing the transfer fee — three accounts, two instructions, no fee

Setup: mint `M` of the pre-fix Token-2022 program, with `TransferFeeConfig` set to 100 basis points (1%) and
`maximum_fee` high enough to matter. Three token accounts of `M`, all owned by the attacker:

    A   base.amount = 1,000,000        (no confidential extension needed)
    B   base.amount = 0                (confidential extension configured, approved,
                                        allow_balance_credits = true)
    C   base.amount = 0                (no confidential extension needed)

The intent of the protocol: any movement of value from A to C is a `Transfer`, and `Transfer` withholds 1% (or, for
a confidential transfer, requires a `VerifyTransferWithFee` proof whose fee parameters must match the mint's — see
src.md §3). The pre-fix code offers a route around both.

**Step 1 — `Deposit(A → B, 1,000,000)`.**
Accounts: `[A, B, M, attacker]`. Checks: `A.mint == M`, `B.mint == M`, `B`'s confidential extension approved and
credit-allowing. Writes: `A.base.amount = 0`; `B.pending_balance_lo/hi += 1,000,000` (encrypted). No fee.
Note what did *not* happen: nothing compared `A` to `B`, nothing asked for `A.owner == B.owner`, and nothing read
the mint's `TransferFeeConfig`.

**Step 2 — `ApplyPendingBalance(B)`.** `B.pending_balance` is moved into `B.available_balance`, and `B.base.amount`
is increased by the same amount. `B.base.amount = 1,000,000`, all 1,000,000 confidential-available. Still no fee.

**Step 3 — `Withdraw(B → C, 1,000,000)` with a `VerifyWithdraw` proof.** Proof asserts
`B.available_balance − 1,000,000` equals the supplied new ciphertext; the program checks it (src.md §2). Writes:
`B.available_balance = 0`; `C.base.amount = 1,000,000`. No fee.

Net: 1,000,000 tokens moved from `A` to `C`. A plain `Transfer(A → C)` would have withheld 10,000. The pair of
"internal wallet" instructions, composed across two accounts, is a general transfer.

**Why the composition is not a quirk.** The fee is charged, in Token-2022, at the moment value crosses from one
wallet to another — that is why `Deposit`/`Withdraw` have no fee code and `Transfer` has a whole proof type for it.
The pre-fix code's definition of "crossing" was "you called `Transfer`", not "the value changed owner". Anything
that changes owner without calling `Transfer` therefore moves for free, and `Deposit`/`Withdraw` changed owner
whenever the caller named a different second account.

A second, quieter consequence of the same hole: `MaximumDepositAmountExceeded` did not exist yet, so a deposit was
not capped at 48 bits, and the pending balance's `lo`/`hi` split was the only thing bounding the amount.

================================================================================
§2  Non-transferable tokens that transfer

Mint `N` with the `NonTransferable` extension. The extension only forbids one thing — moving the token out of an
account — so any path that moves value without being `Transfer` is a bypass:

**pre-#3542 (before 2022-09-07)** — no `NonTransferable` guard existed in the confidential-transfer processor at
all. `Deposit(A → B)`, `ApplyPendingBalance(B)`, then the confidential `Transfer(B → attacker2)` moves the
non-transferable token to another wallet, and `Withdraw(B → C)` moves it to a plain one. The token's whole purpose
is defeated by an instruction that never inspects the mint's extensions.

**#3542 (2022-09-07, `30870c96e8`)** — added, identically in three handlers:

    if mint.get_extension::<NonTransferable>().is_ok() {
        return Err(TokenError::NonTransferable.into());
    }

in `process_deposit` (after the decimals check), in `process_withdraw` (after the decimals check), and in
`process_transfer` (after the mint is unpacked, before the `ConfidentialTransferMint` extension is read). With that,
§1's composition also stops working for `N`: step 1 fails. This is the state src.md quotes — the version where the
two-account layout survived one round of hardening.

================================================================================
§3  The account relations that were never checked

Reading §1 and §2 together, the pre-fix code asked five things about each token account:

    is it owned by the 2022 program?     (per account)
    is it not frozen?                    (per account)
    is its mint the mint argument?       (per account)
    is the source's owner the signer?    (source only)
    is the destination CT account approved and credit-allowing?   (destination only)

and never:

    are the source and destination the same account?
    are they at least under the same owner?
    does the mint forbid this at all?    (before #3542)

Every one of the five is a property of a single account. The three missing ones are properties of the *relation* —
which is why no amount of strengthening the five would have found them.

================================================================================
§4  Verified, reasoned, and not claimed

    verified from source     the pre-fix instructions and their account layout (src.md §1-§3), the missing fee logic
                             in deposit/withdraw, the presence of fee logic in process_transfer (src.md §3), the
                             fix diff (src.md §5)
    verified from Halborn    both findings are theirs; their own description of #1 is that the program "doesn't
                             validate that the source/destination for deposits and withdrawals are the same token
                             wallet"; #2 is the absent `NonTransferable` check on transfer
    reasoned here            the composition in §1 as the cheapest concrete demonstration. It follows from the
                             writes in the two functions and needs no cryptographic insight — the proofs are honest,
                             the account routing is not
    not claimed, and worth saying: this was never live money. Halborn's audit was on pre-production code, and the
    fixes landed before confidential transfers shipped. Anyone quoting a dollar impact for "Token-Ception" is
    manufacturing one; the correct figure is $0 and the correct lesson is that a two-week-old missing `if` was
    caught by reading instead of by an incident report.

To actually run this: check out `30870c96e8…`, build `program-2022` with the `zk-ops` feature, set up mint `M`
with a 1% `TransferFeeConfig` and the three accounts above, and send §1's three instructions. The absence of a fee
in the resulting balances is the PoC; there is no exploit binary because the "exploit" is the absence of an
assertion.
