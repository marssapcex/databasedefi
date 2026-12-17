Cashio — the pre-fix validation, the account structs it validated, and the two-line patch

Provenance. `cashioapp/cashio` (public), fetched 2026-12-16 via `api.github.com`:
`programs/brrr/src/actions/mod.rs`, `programs/brrr/src/lib.rs`, `programs/brrr/src/actions/print_cash.rs` at
`a51c3c59d544a5763b64abb4a8d82c49b0abd6d0` — the parent of the fix — and commit `7df658184c` ("patch",
2022-03-23) for the diff. Everything in §1-§3 is verbatim. §4 is a secondary quotation, marked.

================================================================================
§1  `BrrrCommon::validate()` — the whole file, pre-fix
================================================================================

`programs/brrr/src/actions/mod.rs`, 23 lines, complete:

    //! Processes actions related to the money printer

    use crate::BrrrCommon;
    use anchor_lang::prelude::*;
    use vipers::{assert_keys_eq, validate::Validate};

    pub(crate) mod burn_cash;
    pub(crate) mod print_cash;

    impl<'info> Validate<'info> for BrrrCommon<'info> {
        fn validate(&self) -> Result<()> {
            assert_keys_eq!(self.bank, self.collateral.bank);
            assert_keys_eq!(self.crate_token, self.crate_collateral_tokens.owner);
            assert_keys_eq!(self.crate_mint, self.crate_token.mint);
            assert_keys_eq!(self.crate_collateral_tokens.mint, self.collateral.mint);

            // saber swap
            self.saber_swap.validate()?;
            assert_keys_eq!(self.collateral.mint, self.saber_swap.arrow.mint);

            Ok(())
        }
    }

Nothing here compares a caller-supplied account to anything the attacker cannot create. In particular there is
no `self.bank.crate_mint == self.crate_mint`: the bank was allowed to belong to any mint at all, as long as the
collateral said the same thing.

================================================================================
§2  The structs — what the caller gets to choose
================================================================================

`programs/brrr/src/lib.rs`, verbatim (order and attributes as written):

    pub struct SaberSwapAccounts<'info> {
        /// The [Arrow] used as collateral.
        pub arrow: Box<Account<'info, Arrow>>,
        /// The Saber [SwapInfo] of the collateral.
        pub saber_swap: Box<Account<'info, SwapInfo>>,
        /// Mint of the pool.
        pub pool_mint: Box<Account<'info, Mint>>,
        /// Reserve of token A.
        pub reserve_a: Box<Account<'info, TokenAccount>>,
        /// Reserve of token B.
        pub reserve_b: Box<Account<'info, TokenAccount>>,
    }

    /// Accounts for printing $CASH.
    #[derive(Accounts)]
    pub struct PrintCash<'info> {
        /// Common accounts.
        pub common: BrrrCommon<'info>,

        /// The depositor into the pool.
        #[account(mut)]
        pub depositor: Signer<'info>,

        /// The source of the deposited [Collateral] tokens.
        #[account(mut)]
        pub depositor_source: Box<Account<'info, TokenAccount>>,

        /// Destination of the issued $CASH.
        #[account(mut)]
        pub mint_destination: Box<Account<'info, TokenAccount>>,

        /// The [ISSUE_AUTHORITY_ADDRESS].
        /// CHECK: this is handled by Vipers.
        pub issue_authority: UncheckedAccount<'info>,
    }

    #[derive(Accounts)]
    pub struct BrrrCommon<'info> {
        /// Information about the bank.
        pub bank: Box<Account<'info, Bank>>,

        /// The [Collateral].
        pub collateral: Box<Account<'info, Collateral>>,

        /// Information about the crate.
        pub crate_token: Box<Account<'info, crate_token::CrateToken>>,

        /// [Mint] of the [crate_token::CrateToken].
        #[account(mut)]
        pub crate_mint: Box<Account<'info, Mint>>,

        /// [TokenAccount] holding the [Collateral] tokens of the [crate_token::CrateToken].
        #[account(mut)]
        pub crate_collateral_tokens: Box<Account<'info, TokenAccount>>,

        /// Saber swap accounts.
        pub saber_swap: SaberSwapAccounts<'info>,

        /// [Token] program.
        pub token_program: Program<'info, Token>,

        /// [crate_token::program::CrateToken] program.
        pub crate_token_program: Program<'info, crate_token::program::CrateToken>,
    }

The one field with an implicit claim to authenticity — `crate_mint`, "Mint of the CrateToken" — is a plain
`Account<Mint>` the caller passes in. It is compared to `crate_token.mint` (also caller-supplied) and never to the
bank. That is the gap.

================================================================================
§3  The patch, verbatim
================================================================================

`7df658184c`, "patch", 2022-03-23 — three functional lines across two files:

    --- a/programs/brrr/src/actions/mod.rs
    +++ b/programs/brrr/src/actions/mod.rs
     impl<'info> Validate<'info> for BrrrCommon<'info> {
         fn validate(&self) -> Result<()> {
             assert_keys_eq!(self.bank, self.collateral.bank);
    +        assert_keys_eq!(self.bank.crate_mint, self.crate_mint);
             assert_keys_eq!(self.crate_token, self.crate_collateral_tokens.owner);

    --- a/programs/brrr/src/lib.rs
    +++ b/programs/brrr/src/lib.rs
         #[access_control(ctx.accounts.validate())]
         pub fn print_cash(ctx: Context<PrintCash>, deposit_amount: u64) -> Result<()> {
    +        vipers::invariant!(false, "temporarily disabled");
             actions::print_cash::print_cash(ctx, deposit_amount)
         }
    ...
         pub fn burn_cash(ctx: Context<BurnCash>, burn_amount: u64) -> Result<()> {
    +        vipers::invariant!(false, "temporarily disabled");

`vipers::invariant!(false, ...)` is a panic-on-execution macro: both entry points were made to abort
unconditionally, so the deployed patch was "assert the right thing, then turn the printer off". The disabled
build was tagged `19a7df16e0` ("v0.2.1") later the same day.

================================================================================
§4  The sibling validation — secondary
================================================================================

Ackee's write-up reproduces `SaberSwapAccounts::validate()` as comparing the four Saber-side accounts to each
other without checking the pool mint against the expected one:

    impl<'info> Validate<'info> for SaberSwapAccounts<'info> {
        fn validate(&self) -> Result<()> {
            assert_keys_eq!(self.arrow.vendor_miner.mint, self.pool_mint);
            assert_keys_eq!(self.saber_swap.pool_mint, self.pool_mint);
            assert_keys_eq!(self.saber_swap.token_a.reserves, self.reserve_a);
            assert_keys_eq!(self.saber_swap.token_b.reserves, self.reserve_b);
            Ok(())
        }
    }

Marked secondary because it is quoted from the analysis, not fetched from the tree: the implementation lives in a
file (`vipers`-generated or `validate.rs`) that was not retrieved. It has the same shape as §1 — equalities among
caller-supplied accounts, with no anchor — and the exploit is consistent with it having been exploited too, since
the attack supplied fabricated Saber accounts.
