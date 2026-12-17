Wormhole — the substitution, step by step

No PoC repository was published by the attacker, and none is reproduced here. What follows is the
sequence the code makes possible, with each step tied to the lines in src.md. It requires no guardian
key, no broken cryptography and no privileged access — only the ability to pass an account.

The pieces

    the bridge     wormhole-bridge-solana, instruction `verify_signatures` then `post_vaa`
    the slot       `accs.instruction_acc: Info<'b>` — "Instruction reflection account (special sysvar)"
    the loaders    load_current_index / load_instruction_at — take &[u8], cannot check identity
    the goal       a SignatureSet account, owned by the bridge, whose `signatures` vector is all true

Step 1 — understand what is being parsed

    The loaders expect the account data the runtime keeps in the instructions sysvar: a serialized
    list of the transaction's instructions, each with a program id, its account indexes and its data.
    That is a data structure, not a secret, and the Solana SDK ships the serializer that produces it
    (construct_instructions_data). The attacker can therefore generate bytes that the loaders will
    parse perfectly — without any of them having been executed.

Step 2 — build a fake "previous instruction"

    One entry, shaped exactly like a real secp256k1 verify:

      program_id   Secp256k1SigVerify1111111111111111111111111
                   (satisfies src.md §3, first check — it is attacker bytes, but the comparison
                    is against a constant, so it passes)
      data[0]      number of signatures = 19, one per guardian
      per sig      offset/instruction-index fields, all pointing back at this same instruction index
                   (satisfies the `address_ix == msg_ix == sig_ix == secp_ix_index` test)
      address      the 20-byte Ethereum address of guardian i, copied from the public guardian set
      message      32 bytes — the hash of the VAA the attacker wants accepted

    No signature is included that will ever be checked, because the runtime is never asked to check
    anything: this instruction is only a record in a buffer.

Step 3 — put it in an account the attacker controls

    Create an ordinary account — writable, owned by the attacker or by a program of theirs — and
    write those bytes into it. Pass it as `instruction_acc` to `verify_signatures`. `Info<'b>` accepts
    it; `try_borrow_mut_data()` reads it; no line compares its key with
    Sysvar1nstructions1111111111111111111111111 and no line compares its owner.

Step 4 — let the bridge certify itself

    verify_signatures now:

      current_instruction = load_current_index(fake data)      -> attacker-chosen index i
      secp_ix  = load_instruction_at(i - 1, fake data)         -> the fabricated instructions
      parses 19 entries, all message hashes equal, size 32
      for each guardian: key == secp_ixs[j].address            -> true, by construction
      signature_set.signatures[guardian] = true                -> 19 times

    Read src.md §4 again: the only check between a 20-byte slice of attacker buffer and
    `signatures[i] = true` is equality with a *public* guardian address. Guardian addresses are
    public. That is the entire exploit.

Step 5 — spend it

    `post_vaa` accepts the SignatureSet as the bridge's own attestation — the account is owned by the
    bridge program, and the bridge program is what just wrote it — and observes a quorum.
    `complete_wrapped` then mints the wrapped asset named in the VAA:

      120,000 wETH on Solana, with zero ETH locked on Ethereum

    The VAA's payload is whatever the attacker wrote, backed by nineteen signatures that do not exist.

Why this is input validation and not a crypto failure

    secp256k1 was not attacked. No guardian key was compromised. No hash was collided. The bridge ran
    a correct parser over a correct serialization of an incorrect document — a document it was handed
    by the person it was supposed to be checking. The missing code is one comparison:

      accs.instruction_acc.key == sysvar::instructions::id()

    The fix (fix.md) does not add that comparison inline; it switches to the SDK functions that make
    it for you, and return InvalidArgument instead of a quorum when it fails.

What a real transaction looked like

    ix 0        system / compute budget, whatever the attacker liked
    ix 1        the attacker's own program, or nothing — the fake instruction is not executed at all
    ix n        wormhole: verify_signatures { signers: [...19 indexes...], instruction_acc: <fake> }
    ix n+1      wormhole: post_vaa { vaa: <forged> }
    ix n+2      wormhole: complete_wrapped { mint 120,000 wETH to attacker }

    The runtime sees a transaction in which no secp256k1 program was invoked. The bridge sees a
    transaction in which nineteen guardians signed.
