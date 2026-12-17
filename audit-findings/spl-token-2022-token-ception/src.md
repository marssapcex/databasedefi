SPL Token-2022 — `process_deposit` and `process_withdraw` with two token accounts, verbatim, and the commit that deleted the second one

Provenance. `solana-labs/solana-program-library`, `token/program-2022/src/extension/confidential_transfer/processor.rs`, fetched 2026-12-16 via `api.github.com`.

  pre-fix reference   `30870c96e8…`, master, 2022-09-07 — "confidential-extension: forbid confidential transfer if
                      nontransferable mint (#3542)". Two-account layout, all three NT guards present. Clean master
                      state, and the most fixed-up version of the bug, which makes it the right baseline: everything
                      §1-§3 shows was still wrong *after* the first round of hardening.
  fix                 `4587da1eab…`, 2022-09-14 — "confidential-extension: Restrict deposit source and withdraw dest
                      to base accounts (#3540)". §5.
  not used            `0684d4b0…` (2022-08-27, "update token client for new deposit syntax") — an in-progress PR
                      commit, with `// let destination_token_account_info = ...` commented out and the client
                      already changed; a half-migrated tree, not a release state.

Halborn's post permalinks the pre-fix code at `c3137af9…`; the code below is the same two-account shape.

================================================================================
§1  `process_deposit`, pre-fix, complete
================================================================================

    fn process_deposit(
        program_id: &Pubkey,
        accounts: &[AccountInfo],
        amount: u64,
        expected_decimals: u8,
    ) -> ProgramResult {
        let account_info_iter = &mut accounts.iter();
        let token_account_info = next_account_info(account_info_iter)?;
        let destination_token_account_info = next_account_info(account_info_iter)?;
        let mint_info = next_account_info(account_info_iter)?;
        let authority_info = next_account_info(account_info_iter)?;
        let authority_info_data_len = authority_info.data_len();

        check_program_account(mint_info.owner)?;
        let mint_data = &mint_info.data.borrow_mut();
        let mint = StateWithExtensions::<Mint>::unpack(mint_data)?;

        if expected_decimals != mint.base.decimals {
            return Err(TokenError::MintDecimalsMismatch.into());
        }

        if mint.get_extension::<NonTransferable>().is_ok() {
            return Err(TokenError::NonTransferable.into());
        }

        // Process source account
        {
            check_program_account(token_account_info.owner)?;
            let token_account_data = &mut token_account_info.data.borrow_mut();
            let mut token_account = StateWithExtensionsMut::<Account>::unpack(token_account_data)?;

            Processor::validate_owner(
                program_id,
                &token_account.base.owner,
                authority_info,
                authority_info_data_len,
                account_info_iter.as_slice(),
            )?;

            if token_account.base.is_frozen() {
                return Err(TokenError::AccountFrozen.into());
            }

            if token_account.base.mint != *mint_info.key {
                return Err(TokenError::MintMismatch.into());
            }

            // Wrapped SOL deposits are not supported because lamports cannot be vanished.
            assert!(!token_account.base.is_native());
            token_account.base.amount = token_account
                .base
                .amount
                .checked_sub(amount)
                .ok_or(TokenError::Overflow)?;

            token_account.pack_base();
        }

        //
        // Finished with the source token account at this point. Drop all references to it to avoid a
        // double borrow if the source and destination accounts are the same
        //

        // Process destination account
        {
            check_program_account(destination_token_account_info.owner)?;
            let destination_token_account_data = &mut destination_token_account_info.data.borrow_mut();
            let mut destination_token_account =
                StateWithExtensionsMut::<Account>::unpack(destination_token_account_data)?;

            if destination_token_account.base.is_frozen() {
                return Err(TokenError::AccountFrozen.into());
            }

            if destination_token_account.base.mint != *mint_info.key {
                return Err(TokenError::MintMismatch.into());
            }

            let mut destination_confidential_transfer_account =
                destination_token_account.get_extension_mut::<ConfidentialTransferAccount>()?;
            destination_confidential_transfer_account.approved()?;

            if !bool::from(&destination_confidential_transfer_account.allow_balance_credits) {
                return Err(TokenError::ConfidentialTransferDepositsAndTransfersDisabled.into());
            }

            // Divide deposit into the low 16 and high 48 bits and then add to the appropriate pending
            // ciphertexts
            destination_confidential_transfer_account.pending_balance_lo = ops::add_to(
                &destination_confidential_transfer_account.pending_balance_lo,
                amount << PENDING_BALANCE_HI_BIT_LENGTH >> PENDING_BALANCE_HI_BIT_LENGTH,
            )
            .ok_or(ProgramError::InvalidInstructionData)?;

            destination_confidential_transfer_account.pending_balance_hi = ops::add_to(
                &destination_confidential_transfer_account.pending_balance_hi,
                amount >> PENDING_BALANCE_LO_BIT_LENGTH,
            )
            .ok_or(ProgramError::InvalidInstructionData)?;

            destination_confidential_transfer_account.pending_balance_credit_counter =
                (u64::from(destination_confidential_transfer_account.pending_balance_credit_counter)
                    .checked_add(1)
                    .ok_or(ProgramError::InvalidInstructionData)?)
                    .into();

            if u64::from(destination_confidential_transfer_account.pending_balance_credit_counter)
                > u64::from(destination_confidential_transfer_account.maximum_pending_balance_credit_counter)
            {
                return Err(TokenError::MaximumPendingBalanceCreditCounterExceeded.into());
            }
        }

        Ok(())
    }

The checks are, in order: the mint is a 2022 mint; decimals match; the mint is not non-transferable (added
2022-09-07); the *source* is a 2022 token account, its owner signed, it is not frozen, its mint is the mint
argument, it is not wrapped SOL; the *destination* is a 2022 token account, not frozen, its mint is the mint
argument, its confidential extension is approved and accepts credits.

Nowhere is the source compared to the destination. The comment above the second block even names the case the code
was written for — "in case the source and destination are the same" — and the code handles it by dropping borrows,
not by asserting it.

No fee logic. `process_deposit` never reads `TransferFeeConfig`.

================================================================================
§2  `process_withdraw`, pre-fix — the two halves
================================================================================

Same layout, `[token_account, destination_token_account, mint, instructions_sysvar, authority]`:

    let token_account_info = next_account_info(account_info_iter)?;
    let destination_token_account_info = next_account_info(account_info_iter)?;
    let mint_info = next_account_info(account_info_iter)?;
    let instructions_sysvar_info = next_account_info(account_info_iter)?;
    let authority_info = next_account_info(account_info_iter)?;

source half (condensed to the writes — surrounding checks as in §1):

            let mut confidential_transfer_account =
                token_account.get_extension_mut::<ConfidentialTransferAccount>()?;

            confidential_transfer_account.available_balance =
                ops::subtract_from(&confidential_transfer_account.available_balance, amount)
                    .ok_or(ProgramError::InvalidInstructionData)?;

            if confidential_transfer_account.available_balance != proof_data.final_ciphertext {
                return Err(TokenError::ConfidentialTransferBalanceMismatch.into());
            }

            confidential_transfer_account.decryptable_available_balance =
                new_decryptable_available_balance;

destination half:

            if destination_token_account.base.is_frozen() { ... }
            if destination_token_account.base.mint != *mint_info.key {
                return Err(TokenError::MintMismatch.into());
            }

            // Wrapped SOL withdrawals are not supported because lamports cannot be apparated.
            assert!(!destination_token_account.base.is_native());
            destination_token_account.base.amount = destination_token_account
                .base
                .amount
                .checked_add(amount)
                .ok_or(TokenError::Overflow)?;

            destination_token_account.pack_base();

Again: no comparison between the two accounts, and no `TransferFeeConfig`.

The proof is not the problem. `VerifyWithdraw` (and `VerifyTransferWithFee`) are checked and bind the source's
ciphertext arithmetic. The proof says "the available balance of the account at index 0 decreased by `amount`". It
says nothing about index 1 — which is why an attacker holding a valid proof can still route the money anywhere, and
why the missing check had to be an account check rather than a stronger proof.

================================================================================
§3  `process_transfer` had the fee logic, and the fee bypass avoided it
================================================================================

`process_transfer` is the only confidential instruction that assesses the fee, and it does so cryptographically:

    if let Ok(transfer_fee_config) = mint.get_extension::<TransferFeeConfig>() {
        // mint is extended for fees
        let proof_data = decode_proof_instruction::<TransferWithFeeData>(
            ProofInstruction::VerifyTransferWithFee, ...
        )?;
        ...
        if u64::from(proof_data.fee_parameters.maximum_fee) != maximum_fee
            || u16::from(proof_data.fee_parameters.fee_rate_basis_points)
                != transfer_fee_basis_points
        {
            return Err(TokenError::FeeParametersMismatch.into());
        }

and the fee is settled into the destination's and the authority's withheld amounts afterwards. `grep` over the
whole pre-fix file shows `TransferFeeConfig` appears exactly once, in `process_transfer`, plus the withdrawal paths
for withheld tokens. Deposit and withdraw are, by construction, the instructions that do not move value *between
wallets*, and therefore do not need a fee — which is precisely the assumption §1-§2 failed to enforce.

================================================================================
§4  The pre-fix instruction documentation — the assumption, in prose
================================================================================

`instruction.rs`, before the fix, describing `Deposit`:

    ///   * Single owner/delegate
    ///   0. `[writable]` The source SPL Token account.
    ///   1. `[writable]` The destination SPL Token account with confidential transfers configured.
    ///   2. `[]` The token mint.
    ///   3. `[signer]` The single source account owner or delegate.

"the source" and "the destination" are two different nouns with no statement that they belong to the same wallet,
and no check that they are. `Withdraw`'s doc says the same about its destination: "The destination SPL Token
account". Read as documentation this is ambiguous; read as a spec it is the bug.

================================================================================
§5  The fix, verbatim (`4587da1eab`)
================================================================================

`instruction.rs`:

     pub fn deposit(
         token_program_id: &Pubkey,
    -    source_token_account: &Pubkey,
    +    token_account: &Pubkey,
         mint: &Pubkey,
    -    destination_token_account: &Pubkey,
         amount: u64,
         decimals: u8,
         authority: &Pubkey,
         multisig_signers: &[&Pubkey],
     ) -> Result<Instruction, ProgramError> {
         check_program_account(token_program_id)?;
         let mut accounts = vec![
    -        AccountMeta::new(*source_token_account, false),
    -        AccountMeta::new(*destination_token_account, false),
    +        AccountMeta::new(*token_account, false),
             AccountMeta::new_readonly(*mint, false),

and the same edit for `inner_withdraw` / `withdraw`, whose account list drops from five entries to four.

`processor.rs`, `process_deposit` — the whole "source" / "destination" split collapses into one block, and the
account index shift is the entire mechanism:

    -    let destination_token_account_info = next_account_info(account_info_iter)?;
         let mint_info = next_account_info(account_info_iter)?;
    ...
    -    // Process source account
    -    {   ...token_account.base.amount -= amount; ...
    +    check_program_account(token_account_info.owner)?;
    +    let token_account_data = &mut token_account_info.data.borrow_mut();
    +    let mut token_account = StateWithExtensionsMut::<Account>::unpack(token_account_data)?;
    +    ...
    +    // A deposit amount must be a 48-bit number
    +    if amount >> MAXIMUM_DEPOSIT_TRANSFER_AMOUNT_BIT_LENGTH > 0 {
    +        return Err(TokenError::MaximumDepositAmountExceeded.into());
    +    }
    +    token_account.base.amount = token_account.base.amount.checked_sub(amount)...

`process_withdraw` similarly: one account, `available_balance -= amount` and `base.amount += amount` on the same
`AccountInfo`, with the wrapped-SOL guard moved onto it:

    +    // Wrapped SOL withdrawals are not supported because lamports cannot be apparated.
    +    assert!(!token_account.base.is_native());

Two incidental additions in the same commit, both hardening rather than the fix: a 48-bit cap on deposit amounts
(new `TokenError::MaximumDepositAmountExceeded`), and the client/tests migrated to the one-account syntax.
