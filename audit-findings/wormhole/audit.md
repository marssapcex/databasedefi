Wormhole — a bridge that asked the attacker whether the guardians had signed

name  : Wormhole token bridge (Solana program, `wormhole-bridge-solana`) — folder wormhole
date  : 2022-02-02, ~18:26 UTC (mint on Solana); 2022-02-02 16:31 UTC is when the upstream fix reached master
impact: 120,000 wETH minted on Solana with no ETH deposited on Ethereum — ~$320,000,000 at the time; backfilled by Jump Crypto, funds later returned against a ~$10M bounty
type  : input validation — the guardian-signature verifier read the "previous instruction" out of an account the attacker supplied, never checked that the account was the real instructions sysvar, and accepted a fabricated secp256k1 instruction as evidence that the guardians had signed
src   : wormhole-foundation/wormhole — solana/bridge/program/src/api/verify_signature.rs — src.md §1-2 (pre-fix, quoted verbatim)
        fix: commit 7edbbd3677ee6ca681be8722a607bc576a3912c8, "Update Solana to 1.9.4", committed 2022-02-02 16:31:33 UTC — the two `_checked` calls, fix.md
        PoC: none published; the substitution is reconstructed in poc.md from the code and the incident analysis

## The design, and the one account it hinges on

Wormhole moved assets between chains by having a set of guardians observe a lock or burn on one
chain and sign a VAA — a message plus a quorum of signatures. On Solana the bridge program accepted
a VAA through `post_vaa`, which read a `SignatureSet` account: a small program-owned record holding
the VAA hash and a `Vec<bool>` of which guardians had signed. If the quorum was there, the VAA was
publishable, and `complete_wrapped` would mint wrapped assets.

The bridge cannot verify 19 secp256k1 signatures itself — that is expensive and not what Solana
programs do. Instead it delegates: the caller sends a Solana `secp256k1` verify instruction first,
whose data names the signatures, the recovered addresses and the message hash; the runtime verifies
them; then the bridge's `verify_signatures` looks at that *previous* instruction, parses its data,
compares each named address against the guardian set, and writes `signature_set.signatures[i] = true`.

The parsing is the trust boundary. The instruction data it reads must be the instruction the runtime
actually executed. On Solana, the canonical way to read the instructions of the current transaction
is the `Sysvar1nstructions1111111111111111111111111` account — a real sysvar whose data the runtime
maintains. Any account data can be made to look like that layout.

`verify_signatures` declared the account as a plain `Info<'b>`:

    /// Instruction reflection account (special sysvar)
    pub instruction_acc: Info<'b>,

and then read it with the *deprecated*, unchecked helpers:

    let current_instruction = solana_program::sysvar::instructions::load_current_index(
        &accs.instruction_acc.try_borrow_mut_data()?,
    );
    …
    let secp_ix = solana_program::sysvar::instructions::load_instruction_at(
        secp_ix_index as usize,
        &accs.instruction_acc.try_borrow_mut_data()?,
    )

Those functions take `&[u8]` — the data, not the account. They cannot check identity, because they
are never given an identity. Their contract is "the caller has already established that these bytes
belong to the real sysvar". Nothing in `verify_signatures` established that. There was no
`if accs.instruction_acc.key != sysvar::instructions::id()`, no owner check, nothing. The comment on
the field says "special sysvar"; the code let anyone fill the slot.

## What that permitted

The attacker did not need a guardian key, a signature, or a forgery of either. They needed an
account whose *data* had the layout of the instructions sysvar, containing one instruction that
claimed to be a `secp256k1` verify with the guardian addresses as recovered signers. Every field the
bridge then checked — `program_id == secp256k1`, the sig/address/message offsets, the 32-byte message
size, each guardian key equal to the `address` in the instruction data — was satisfied, because all
of it was attacker data.

The bridge walked the fabricated instruction, matched all the guardian addresses it found there
against the guardian set, and set the corresponding `signatures[i] = true`. `post_vaa` saw a quorum,
accepted the VAA, and `complete_wrapped` minted 120,000 wETH. The ETH behind those wETH was never
deposited — nothing on Ethereum had happened at all.

No cryptographic assumption failed. secp256k1 was not broken, the guardian keys were not stolen, the
VAA hash was not collided. A program read a file the attacker handed it and believed the file.

## Why the second half of the bridge could not save it

`post_vaa` trusted the `SignatureSet` completely: the account is owned by the bridge program, so it
can only be created by the bridge, so — the reasoning goes — it can only be created by
`verify_signatures`, so if it says nineteen guardians signed, nineteen guardians signed. That is a
sound argument *provided* `verify_signatures` cannot be made to return success for a message nobody
signed. The sysvar check was not one of several defences around that assumption; it was the only
one. When it was missing, the invariant "a SignatureSet is evidence" was false, and everything built
on it inherited the falsity.

This is the pattern worth naming: the bridge's security depended on a check that lived in a
*different component's* API contract — the SDK's promise that callers verify sysvar identity before
using the unchecked loader. That promise was documented and unenforced.

## The fix

The upstream fix is two lines, and they are the whole incident (fix.md):

    -    let current_instruction = …load_current_index(&…try_borrow_mut_data()?);
    +    let current_instruction = …load_current_index_checked(&accs.instruction_acc)?;
    -    let secp_ix = …load_instruction_at(secp_ix_index as usize, &…try_borrow_mut_data()?);
    +    let secp_ix = …load_instruction_at_checked(secp_ix_index as usize, &accs.instruction_acc)?;

The `_checked` variants take the account, not the bytes, and compare its key and owner against the
instructions sysvar before parsing. Pass a fake and you get `InvalidArgument`, not a quorum. It
shipped with the Solana 1.9.4 upgrade, committed at 16:31 UTC on 2022-02-02 — about two hours before
the mint, and against a program that had already been deployed. The source was fixed before the
exploit landed; the chain was not.

## Aftermath, briefly

Jump Crypto and Wormhole backfilled the 120,000 wETH within a day, so wETH on Solana stayed
redeemable. The attacker later returned the funds and received a ~$10M bounty, and the bridge
resumed. The durable lesson is not about bridges or Solana: when a function's safety depends on the
caller having validated an account, and the type system does not say so, the validation will
eventually be missing — and the resulting check is not "can this be forged", it is "who chose the
inputs".

The same shape recurs: on EVM it is `tx.origin` versus a caller-supplied address; in an oracle it is
a caller-chosen feed or committee ID; on Solana it is an account passed in a slot whose comment says
"special sysvar". The fix is always the same — make the trusted input come from the runtime, or
prove its provenance before you read a byte of it.
