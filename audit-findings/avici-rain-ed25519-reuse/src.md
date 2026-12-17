Avici / Rain — verifying a signature on Solana, and the four bindings the contract must make

Labels matter here more than usual. §1 is **reported** (transaction logs, researcher reconstructions) — the instruction names
and their order. §2-§3 are the **platform semantics** of Solana's Ed25519 precompile, which are public and stable. §4 is the
**defect reconstructed** to the letter of the reported behaviour, in Rust/Anchor, labelled; §5 is the same code with all four
bindings enforced. The deployed source is not public and neither company has published a post-mortem, so no line below is
claimed to be theirs.

================================================================================
§1  What the transactions show (reported)
================================================================================

From the instruction logs of the attacker's transactions, as reconstructed by Nikita (@0xVishnya), SolScanner, The Defiant
and the trackers that followed:

    instruction 0   <ed25519 precompile>            Solana's Ed25519 signature-verification program
    instruction 1   SubmitSignatures                Rain's *authorization* program
    instruction 2   AddCollateralAdmin              Rain's *collateral* program
    instruction 3   WithdrawCollateralAsset         Rain's *collateral* program

repeated ~1,100 times, once per collateral account, in 14,672 transactions of which 2,344 failed.

Two properties of that layout matter:

  - the *authorization* program is separate from the *collateral* program, so an admin grant is authorised in one program and
    executed in another — i.e. the proof crosses a program boundary and can only travel as an instruction the second program
    reads out of the sysvar;
  - every signature that either program trusts arrived in the **same transaction**, from the attacker, at 16:49:48 UTC.

The reported root cause, in the words of the researchers: the second signature check was "incorrectly routed to the first
instruction", so the runtime accepted the attacker's own signature "as valid a second time", which let the program add an
administrator key it should not have accepted.

================================================================================
§2  How a Solana program verifies a signature at all
================================================================================

Solana programs cannot call an `ed25519_verify` syscall. The pattern is **instruction introspection**:

  1. the transaction includes an instruction to the **Ed25519 precompile** program, whose `data` is a small header plus one
     or more (signature, public key, message) triples;
  2. the runtime verifies each triple before executing anything else; if any signature is invalid the whole transaction fails;
  3. the business program reads that instruction back out of the **instructions sysvar** and decides what it proves.

Canonical read, in Anchor:

    use anchor_lang::solana_program::sysvar::instructions::load_instruction_at_checked;
    use anchor_lang::solana_program::ed25519_program;

    let ix = load_instruction_at_checked(offset, &ctx.accounts.instructions_sysvar)?;
    require_keys_eq!(ix.program_id, ed25519_program::id(), ErrorCode::NotEd25519);

The precompile's `data` layout, which the program must parse itself:

    [0]      u8   num_signatures
    [1]      u8   padding
    [2..4]   u16  signature_offset        (offsets are into this same data buffer)
    [4..6]   u16  signature_instruction_index   (0xFFFF = "this instruction")
    [6..8]   u16  public_key_offset
    [8..10]  u16  public_key_instruction_index
    [10..12] u16  message_data_offset
    [12..14] u16  message_data_size
    [14..16] u16  message_instruction_index
    ...      bytes: signature(64) | pubkey(32) | message(message_data_size)

Note the `*_instruction_index` fields: a single precompile instruction can point its offsets at *another* instruction's data.
That is legitimate for making a transaction smaller — and it is also the seam through which "which bytes were actually
verified" can stop being obvious.

================================================================================
§3  The four bindings
================================================================================

Any introspection-based check is only as strong as the four things it pins down. Drop one and the check survives only until
someone arranges instructions differently:

    1. WHICH instruction      read a *specific* slot (typically "the instruction immediately before me"), not "the first
                              Ed25519 instruction in the transaction", and never the same slot for two different checks
    2. WHICH program          compare `ix.program_id` to the precompile ID — and, if the data's own `*_instruction_index`
                              fields point elsewhere, follow them or reject them, deliberately
    3. WHICH key              require the parsed public key to equal the key mandated for *this* role (user, admin,
                              operator), not merely that "a signature exists"
    4. WHICH message          require the signed bytes to be exactly the payload being authorised — this account, this asset,
                              this amount, this nonce/expiry — so a signature cannot be lifted from where it was issued and
                              replayed where it is useful

The reported failure is binding 1. The consequence is worse than it sounds, because binding 1 is what makes checks 3 and 4
*meaningful*: if check #2 reads the same instruction as check #1, then the key and message that check #2 "verified" are the
key and message of check #1 — the attacker's.

================================================================================
§4  The defect, reconstructed
================================================================================

Not verbatim. This is the shape of code that produces exactly the reported behaviour: two roles, two checks, one index
expression that resolves to the same instruction for both.

    // ---------------------------------------------------------------- defective
    #[derive(Accounts)]
    pub struct AddCollateralAdmin<'info> {
        /// CHECK: address of the collateral account being modified
        #[account(mut)]
        pub collateral: AccountInfo<'info>,
        #[account(address = sysvar::instructions::ID)]
        pub instructions_sysvar: AccountInfo<'info>,
        pub system_program: Program<'info, System>,
    }

    pub fn add_collateral_admin(
        ctx: Context<AddCollateralAdmin>,
        admin_pubkey: Pubkey,
        user_signature: [u8; 64],
        ops_signature: [u8; 64],
    ) -> Result<()> {
        // check 1: the account owner consented
        let ix1 = load_instruction_at_checked(0, &ctx.accounts.instructions_sysvar)?;
        require_keys_eq!(ix1.program_id, ed25519_program::id(), ErrorCode::NotEd25519);
        let (user_key, user_msg) = parse_first_signed_pair(&ix1.data)?;
        require_keys_eq!(user_key, ctx.accounts.collateral.user, ErrorCode::BadUserSig);
        require!(user_msg == admin_grant_message(&ctx.accounts.collateral.key(), &admin_pubkey),
                 ErrorCode::BadUserSig);

        // check 2: an operator also consented
        // ............ the bug: the *same* slot expression, so this reads instruction 0 again
        let ix2 = load_instruction_at_checked(0, &ctx.accounts.instructions_sysvar)?;
        let (ops_key, ops_msg) = parse_first_signed_pair(&ix2.data)?;
        require_keys_eq!(ops_key, EXPECTED_OPS_KEY, ErrorCode::BadOpsSig);   // passes when the attacker
                                                                            // supplies their own ix at slot 0
        require!(ops_msg == admin_grant_message(&ctx.accounts.collateral.key(), &admin_pubkey),
                 ErrorCode::BadOpsSig);

        // both checks satisfied → install the admin
        set_admin(&ctx.accounts.collateral, admin_pubkey)?;
        Ok(())
    }

Four variants of the same failure, all consistent with what was reported, and all equally fatal:

    (a) both checks read index 0                     → one signature, two roles (the reported behaviour)
    (b) check 2 reads "index of the first Ed25519 ix" → same thing, with a search in front of it
    (c) check 2 reads `ix1`'s *data* after check 1   → aliasing through the parsed struct, not the index
    (d) check 2 reads the slot but not the precompile-ID → attacker passes a look-alike program whose
        data they control and whose "verification" is a no-op

In (a)-(c) the attacker's Ed25519 instruction is *genuine*: a real signature by a key they hold, over a real message. The
runtime verifies it. The program then reads it twice.

================================================================================
§5  The same code with the bindings enforced
================================================================================

    const USER_SIG_SLOT: usize = 0;   // ed25519 precompile for the user
    const OPS_SIG_SLOT: usize = 1;    // ed25519 precompile for the operator

    fn require_signature(
        ix_sysvar: &AccountInfo,
        slot: usize,
        expected_key: &Pubkey,
        expected_msg: &[u8],
    ) -> Result<()> {
        let ix = load_instruction_at_checked(slot, ix_sysvar)?;
        require_keys_eq!(ix.program_id, ed25519_program::id(), ErrorCode::NotEd25519);

        // parse the FIRST triple and require the offsets to be self-contained;
        // reject cross-instruction indirection outright rather than following it
        let hdr = parse_header(&ix.data)?;
        require!(hdr.num_signatures == 1, ErrorCode::AmbiguousSignatures);
        require!(hdr.signature_instruction_index == u16::MAX
              && hdr.public_key_instruction_index == u16::MAX
              && hdr.message_instruction_index  == u16::MAX, ErrorCode::IndirectOffsets);

        require_keys_eq!(hdr.public_key, *expected_key, ErrorCode::WrongKey);      // binding 3
        require!(hdr.message == expected_msg, ErrorCode::WrongMessage);            // binding 4
        Ok(())
    }

    pub fn add_collateral_admin(ctx: Context<AddCollateralAdmin>, admin_pubkey: Pubkey) -> Result<()> {
        let msg = admin_grant_message(&ctx.accounts.collateral.key(), &admin_pubkey);

        // binding 1 + 2: two DISTINCT slots, each pinned to its own expected key
        require_signature(&ctx.accounts.instructions_sysvar, USER_SIG_SLOT,
                          &ctx.accounts.collateral.user, &msg)?;
        require_signature(&ctx.accounts.instructions_sysvar, OPS_SIG_SLOT,
                          &EXPECTED_OPS_KEY, &msg)?;

        set_admin(&ctx.accounts.collateral, admin_pubkey)?;
        Ok(())
    }

Three differences, and each is a one-line discipline rather than a design:

  - the two checks no longer share an index expression, so the compiler cannot collapse them and a reader can see that they
    are independent;
  - the precompile-ID check sits inside the helper, so it cannot be forgotten at one call site and remembered at another;
  - the message is *recomputed* from the accounts and the argument (`admin_grant_message(...)`) at the point of use, so a
    signature over some other message — e.g. one lifted from the attacker's own earlier grant — fails binding 4.

The reconstructed defect also implies a cheaper structural fix that the incident makes obvious: `AddCollateralAdmin` should
not exist as a user-triggerable instruction in the first place. An admin role on a *user's* collateral account has no
legitimate self-service use case; making it operator-only, behind a multisig that never appears in a user-facing transaction,
removes the entire attack surface rather than hardening it.

================================================================================
§6  What the upgrade-authority story does and does not explain
================================================================================

Reported by several analysts and then correctly qualified by others: both Rain programs are upgradeable and share a **single
plain Solana account** as upgrade authority, not a multisig — and that key reportedly had **not been used since March 2025**.

So:

    it does NOT explain the exploit   no malicious upgrade was deployed; the drain came from instruction logic, not new code
    it DOES describe a real weakness  one key can replace the program that holds every client's card balances; a compromise
                                      of that key would be a strictly larger incident than this one, with no signature
                                      verification involved at all
    it is worth fixing separately     program upgrade authority belongs in a multisig (or, better, burned once the program is
                                      final), independently of any bug in the program's logic

Conflating the two — "the shared hot key caused the hack" — is the most common technical error in the coverage of this
incident, and it matters because it points remediation at the wrong thing.
