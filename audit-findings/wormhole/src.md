Wormhole — the verifier, verbatim

Provenance. wormhole-foundation/wormhole, file solana/bridge/program/src/api/verify_signature.rs
(note the singular). The code below is the tree immediately before the fix commit
7edbbd3677ee6ca681be8722a607bc576a3912c8 ("Update Solana to 1.9.4", committed 2022-02-02
16:31:33 UTC), which is the version the deployed program was built from — it pins
solana-program = 1.7.0, where load_current_index / load_instruction_at exist and the *_checked
variants were not yet in use. §1 and §3-§4 are quoted from that tree unchanged; §2 is the exact
pre-fix text of the two call sites, reproduced by reversing the patch (the `-` lines of the diff in
fix.md are the same bytes).

  §1  the account that is trusted — declared as an unvalidated Info
  §2  the read: deprecated loaders over caller-supplied bytes, no identity check
  §3  what the bridge compares afterwards: all of it attacker data
  §4  the write: signatures[i] = true, which post_vaa treats as evidence

================================================================================
§1  VerifySignatures — solana/bridge/program/src/api/verify_signature.rs
================================================================================

#[derive(FromAccounts)]
pub struct VerifySignatures<'b> {
    /// Payer for account creation
    pub payer: Mut<Signer<Info<'b>>>,

    /// Guardian set of the signatures
    pub guardian_set: GuardianSet<'b, { AccountState::Initialized }>,

    /// Signature Account
    pub signature_set: Mut<Signer<SignatureSet<'b, { AccountState::MaybeInitialized }>>>,

    /// Instruction reflection account (special sysvar)
    pub instruction_acc: Info<'b>,
}

`Info<'b>` is a plain account reference. Nothing in this type — and nothing in the function that
follows — requires the key to be Sysvar1nstructions1111111111111111111111111, or the owner to be the
sysvar owner. The comment is the only thing that says "special sysvar".

================================================================================
§2  The vulnerable read (pre-fix text)
================================================================================

    let current_instruction = solana_program::sysvar::instructions::load_current_index(
        &accs.instruction_acc.try_borrow_mut_data()?,
    );
    if current_instruction == 0 {
        return Err(InstructionAtWrongIndex.into());
    }

    // The previous ix must be a secp verification instruction
    let secp_ix_index = (current_instruction - 1) as u8;
    let secp_ix = solana_program::sysvar::instructions::load_instruction_at(
        secp_ix_index as usize,
        &accs.instruction_acc.try_borrow_mut_data()?,
    )
    .map_err(|_| ProgramError::InvalidAccountData)?;

Both loaders take `&[u8]`. The signature is the proof: they are handed the account's *data* and
nothing else, so they are structurally incapable of verifying that the data came from the sysvar.
The SDK documents the deprecated pair as requiring the caller to have established that. The caller
did not.

Everything from here on is a check on parsed attacker bytes:

================================================================================
§3  The checks that follow — all satisfied by fabricated data
================================================================================

    // Check that the instruction is actually for the secp program
    if secp_ix.program_id != solana_program::secp256k1_program::id() {
        return Err(InvalidSecpInstruction.into());
    }

    let secp_data_len = secp_ix.data.len();
    if secp_data_len < 2 {
        return Err(InvalidSecpInstruction.into());
    }

    let sig_len = secp_ix.data[0];
    let mut index = 1;

    let mut secp_ixs: Vec<SecpInstructionPart> = Vec::with_capacity(sig_len as usize);
    for i in 0..sig_len {
        let _sig_offset = byteorder::LE::read_u16(&secp_ix.data[index..index + 2]) as usize;
        index += 2;
        let sig_ix = secp_ix.data[index];
        index += 1;
        let address_offset = byteorder::LE::read_u16(&secp_ix.data[index..index + 2]) as usize;
        index += 2;
        let address_ix = secp_ix.data[index];
        index += 1;
        let msg_offset = byteorder::LE::read_u16(&secp_ix.data[index..index + 2]);
        index += 2;
        let msg_size = byteorder::LE::read_u16(&secp_ix.data[index..index + 2]);
        index += 2;
        let msg_ix = secp_ix.data[index];
        index += 1;

        if address_ix != secp_ix_index || msg_ix != secp_ix_index || sig_ix != secp_ix_index {
            return Err(InvalidSecpInstruction.into());
        }

        let address: &[u8] = &secp_ix.data[address_offset..address_offset + 20];

        // Make sure that all messages are equal
        if i > 0 {
            if msg_offset != secp_ixs[0].msg_offset || msg_size != secp_ixs[0].msg_size {
                return Err(InvalidSecpInstruction.into());
            }
        }
        secp_ixs.push(SecpInstructionPart {
            address,
            msg_offset,
            msg_size,
        });
    }

    if sig_infos.len() != secp_ixs.len() {
        return Err(ProgramError::InvalidArgument.into());
    }

    // Data must be a hash
    if secp_ixs[0].msg_size != 32 {
        return Err(ProgramError::InvalidArgument.into());
    }

    // Extract message which is encoded in Solana Secp256k1 instruction data.
    let message = &secp_ix.data
        [secp_ixs[0].msg_offset as usize..(secp_ixs[0].msg_offset + secp_ixs[0].msg_size) as usize];

    // Hash the message part, which contains the serialized VAA body.
    let mut msg_hash: [u8; 32] = [0u8; 32];
    msg_hash.copy_from_slice(message);

Every one of these is a parse, not a proof: the `program_id`, the counts, the offsets and the
address bytes all come out of the same buffer the attacker wrote.

================================================================================
§4  The write that becomes a mint
================================================================================

    // Write sigs of checked addresses into sig_state
    for s in sig_infos {
        if s.signer_index > accs.guardian_set.num_guardians() {
            return Err(ProgramError::InvalidArgument.into());
        }

        if s.sig_index + 1 > sig_len {
            return Err(ProgramError::InvalidArgument.into());
        }

        let key = accs.guardian_set.keys[s.signer_index as usize];
        // Check key in ix
        if key != secp_ixs[s.sig_index as usize].address {
            return Err(ProgramError::InvalidArgument.into());
        }

        // Overwritten content should be zeros except double signs by the signer or harmless replays
        accs.signature_set.signatures[s.signer_index as usize] = true;
    }

The comparison `key != secp_ixs[...].address` is the moment the fabricated buffer is promoted to
evidence: a 20-byte slice of attacker data is compared with a guardian address, and on equality a
signature is recorded as present. With a buffer that names every guardian, every comparison passes
and `signatures` fills with `true`.

Downstream, `post_vaa` reads that vector as the bridge's own record of a quorum and `complete_wrapped`
mints. Nothing between §2 and the mint re-establishes that the instruction the bridge parsed was ever
executed by the runtime — which is exactly what the `_checked` loaders in fix.md do, by refusing to
parse unless the account is the real sysvar.
