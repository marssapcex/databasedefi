Wormhole — the patch, verbatim

================================================================================
Commit
================================================================================

  repository  wormhole-foundation/wormhole
  commit      7edbbd3677ee6ca681be8722a607bc576a3912c8
  subject     Update Solana to 1.9.4
  author      Hendrik Hofstadt <hendrik@nexantic.com>, 2022-01-13 13:29:19 UTC
  committer   Evan Gray, 2022-02-02 16:31:33 UTC
  file        solana/bridge/program/src/api/verify_signature.rs  (blob 1c3d862a2801cda4f19347d92982cfe974a3945a)
  stats       8 additions, 8 deletions

================================================================================
The diff, verbatim
================================================================================

@@ -89,18 +89,18 @@ pub fn verify_signatures(
         })
         .collect();
 
-    let current_instruction = solana_program::sysvar::instructions::load_current_index(
-        &accs.instruction_acc.try_borrow_mut_data()?,
-    );
+    let current_instruction = solana_program::sysvar::instructions::load_current_index_checked(
+        &accs.instruction_acc,
+    )?;
     if current_instruction == 0 {
         return Err(InstructionAtWrongIndex.into());
     }
 
     // The previous ix must be a secp verification instruction
     let secp_ix_index = (current_instruction - 1) as u8;
-    let secp_ix = solana_program::sysvar::instructions::load_instruction_at(
+    let secp_ix = solana_program::sysvar::instructions::load_instruction_at_checked(
         secp_ix_index as usize,
-        &accs.instruction_acc.try_borrow_mut_data()?,
+        &accs.instruction_acc,
     )
     .map_err(|_| ProgramError::InvalidAccountData)?;

================================================================================
What the three changed lines actually do
================================================================================

  the argument       `&accs.instruction_acc.try_borrow_mut_data()?` becomes `&accs.instruction_acc`
                     — the account instead of its bytes, so the helper can see the key and owner

  the check          the *_checked helpers require the account's key to be the instructions sysvar
                     (Sysvar1nstructions1111111111111111111111111) and its owner to be the sysvar
                     owner; on a mismatch they return ProgramError::InvalidArgument

  the effect         a caller-supplied account can no longer masquerade as the sysvar, so the
                     instruction the bridge parses is necessarily one the runtime put there — and a
                     runtime-populated entry for the secp256k1 program is an entry whose signatures
                     the runtime verified

================================================================================
What the patch does not change, and why that is fine
================================================================================

  `instruction_acc` is still declared `pub instruction_acc: Info<'b>`; the type did not become
  `Sysvar<Instructions>`. Provenance is enforced at the point of use rather than in the struct, which
  is enough because both reads go through the checked helpers.

  `post_vaa` is untouched and still trusts the SignatureSet. That is deliberate and sound once
  verify_signatures cannot be made to lie: the account is program-owned, so its contents are the
  program's own attestation. The bug was never in the trust; it was in the ability to produce the
  attested value from nothing.

  The commit is an SDK upgrade, so it also carries the mechanical consequences of solana-program
  1.7.0 → 1.9.4 (borsh pinned to 0.9.1, `const_generics` → `adt_const_params`, refreshed Cargo.lock
  across the Solana crates). The security-relevant part is the two hunks above.

================================================================================
Timing, which is the uncomfortable part
================================================================================

  The fix reached master at 2022-02-02 16:31:33 UTC. The 120,000 wETH mint happened the same evening,
  a little over two hours later, against the program already deployed on Solana — the build that
  pinned solana-program 1.7.0 and used the deprecated loaders. The vulnerability had been fixed in
  source before it was exploited on chain, which is a reminder that a patch is not a fix until the
  deployed program is the one containing it.

================================================================================
Response
================================================================================

  Jump Crypto and Wormhole backfilled the 120,000 wETH within about a day, keeping wrapped ETH on
  Solana redeemable. The attacker later returned the funds and received a ~$10M bounty. The bridge
  was redeployed from the fixed tree and resumed.
