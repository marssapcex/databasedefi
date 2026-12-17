SPL Token-2022 "Token-Ception" — deposit and withdraw that were never the same account

name  : Solana `spl-token-2022`, confidential-transfer extension — `Deposit` and `Withdraw` taking an arbitrary destination token account
date  : bug present 2022 (removed 2022-09-14); **found by Halborn's review, not by an attacker**, and fixed before release. Halborn published the write-up on 2023-04-06 — the "2023" date usually attached to this bug is the blog post, not the bug
impact: **$0 lost, nothing exploited.** Halborn's audit (November 2022, on pre-production code; report dated 2022-07-27) reported two criticals: circumventing transfer fees, and transferring non-transferable tokens. Both were fixed before the program shipped confidential transfers, so there was never an exploitable deployment. What the finding is worth in this corpus is the shape of the bug, not a dollar figure
type  : missing binding between two accounts that the instruction treats as one wallet. `Deposit` took `[source_token_account, destination_token_account, mint, authority]`, debited the *source's* base amount and credited the *destination's* pending balance — and never checked the two were the same account (or even the same owner). Since neither `Deposit` nor `Withdraw` assesses a transfer fee (correctly, if the money stays in your own wallet), a user could name someone else's / another of their own accounts as the destination and turn the pair into a fee-free transfer. The companion bug: `Transfer` never looked at the mint's `NonTransferable` extension, so non-transferable tokens could be deposited into a confidential balance and transferred out
src   : `solana-labs/solana-program-library`, `token/program-2022/src/extension/confidential_transfer/processor.rs` at `30870c96e8…` (master, 2022-09-07, PR #3542) — pre-fix, verbatim in src.md §1-§3
        fix: `4587da1eab…` — "confidential-extension: Restrict deposit source and withdraw dest to base accounts (#3540)", 2022-09-14. The `destination_token_account` is deleted from both instructions; a deposit or withdrawal can only touch the one account it names. src.md §5, fix.md §1
        *(Halborn's post cites `3ddb3c7…` in the text but links to `4587da1eab…`. Both are real, same day, same change: `3ddb3c7` is the "resolve conflict" commit on the PR branch, `4587da1eab` is what landed on master. See fix.md §4.)*
        the non-transferable half was closed separately, PR #3542 / `30870c96e8` (2022-09-07), by adding the `NonTransferable` guard to deposit, withdraw and transfer
        PoC: none exists and none has been published — nobody exploited it. poc.md §1-§2 reconstructs the fee-circumvention and the non-transferable bypass against the pre-fix instruction layout; §4 says plainly what is verified and what is reasoned

## The bug in one paragraph

The confidential-transfer extension keeps two balances in one token account: the public `base.amount` and the
private `pending_balance` / `available_balance`. `Deposit` moves value from one to the other, `Withdraw` moves it
back. Both are the "internal" movement of a single wallet, which is exactly why neither takes a transfer fee —
Halborn's post puts it plainly: "why pay a fee if you're moving tokens around within the same token wallet?"

The code should have enforced that premise and did not. The instruction took two token accounts and applied the
debit to the first and the credit to the second, checking only that each one's `mint` matched the mint argument. So:

    deposit(A → B)     A.base.amount -= x        B.pending_balance += x
    withdraw(B → C)    B.available_balance -= x  C.base.amount += x

with A, B and C three different accounts of the same mint, all attacker-owned. Value moved A → C, no transfer fee
was ever assessed, and no `Transfer` instruction — the only place the fee logic lives — was ever executed. The mint's
fee authority is bypassed by a mint it governs.

## Why a "confidential transfer" bug is an account-model bug

Token-2022's confidential extension is unusual in that its security does not rest on cryptography that can be
broken — the proofs are sound — but on the arithmetic of which accounts the program is allowed to touch. The
cryptography here is *correctly* proving things about balances: the `VerifyWithdraw` proof asserts the new available
balance ciphertext, and the program checks it. What was missing was the plaintext relation between two `AccountInfo`s.

That is the same failure as Cashio's missing `bank.crate_mint == crate_mint` and Solend's missing
`reserve.lending_market == market.key`, in a different program: an instruction that takes several accounts and
validates each one in isolation, instead of validating the relation it actually depends on. Three audits, three
ecosystems, one class.

## The exact relationship to what the code did after

    2022-07-27   Halborn audit report (Token-2022, pre-production code)
    2022-08-27   0684d4b0 — client-side "new deposit syntax" work-in-progress on the PR branch
    2022-09-07   30870c96e8 — PR #3542: forbid confidential ops on non-transferable mints (still two accounts)
    2022-09-14   4587da1eab — PR #3540: collapse deposit/withdraw to a single token account  ← the fix
    2022-09-14   3ddb3c7 — "resolve conflict" on the same PR; same tree, not what master received
    Nov 2022     Halborn audit performed (two criticals)
    2023-04-06   Halborn publishes "Solana Token-Ception"

## Honest assessment

**The severity is real and the impact is zero, and both are worth stating.** An unbounded, permissionless mint
whose fee or non-transferability guarantees can be skipped is a serious finding for anything that ships with it —
fee-bearing tokens would silently stop paying the fee authority, and "soulbound" tokens would move. It was found by
review, on code that had not shipped, and fixed before it could. That is the audit process working, and it is the
only case in this corpus where the answer to "how much was lost" is nothing because the bug never met a user.

**Halborn's fix is the right fix, and it is a deletion.** The patch does not add a check that source == destination;
it removes the destination account, because keeping two accounts and comparing them leaves a second question open
("and are they the same owner?"). Deleting the parameter removes the class. That is the same reasoning as the
Cashio patch (anchor the one value the caller cannot choose) applied in the other direction: remove the input that
should never have been free.

**The non-transferable bug was a missing check, and the two had the same root.** PR #3542 added
`if mint.get_extension::<NonTransferable>().is_ok() { return Err(TokenError::NonTransferable.into()) }` to deposit,
withdraw and transfer — three instructions that each had to remember. PR #3540 then made the rememberable thing
smaller. When the same guard has to be repeated in N handlers, the design is telling you the handlers should not be
N.

**On citation.** The Halborn post's prose says `3ddb3c7` while the link points at `4587da1eab`, and most secondary
write-ups picked up the prose. Both exist, both dated 2022-09-14, `3ddb3c7` being the in-PR conflict resolution.
Anyone reproducing this should quote `4587da1eab` as the change and mention `3ddb3c7` relationally — which is what
src.md §5 does.
