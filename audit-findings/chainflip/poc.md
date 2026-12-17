Chainflip — proof of concept

No exploit code, crash sample or memory-corruption write-up was published, and none exists in any chainflip-io
repository. What is public is the on-chain evidence of the outcome: a vault payment signed with credentials the
protocol never assembled, plus the account that was created on the network one day earlier. This is sufficient
to identify the entry point and the signing path; it is not sufficient to reproduce the libzmq defect, which
Chainflip has deliberately not described.

Setup (2026-11-20)

  11:00:18  validator account cFMH2YX722cFGNemZ5tbZnq7XvYZ3xWyTRdLrW1cLgyrJtEKe registered, funded with the
            minimum 20,500 FLIP. It never entered the authority set.
  11:07:06  the same account published a P2P identity and opened peer connections to the network. For a new
            validator to be admitted to the authority set it must first be able to talk to existing validators,
            so registered-but-inactive peers are accepted at the transport layer — that acceptance is the
            boundary the attacker needed to cross, and per Chainflip it is where a memory-safety flaw in the
            P2P library was triggered (src.md §1-3).

Ethereum vault drain (2026-11-21, 07:10:59 UTC)

  vault         0xf5e10380…2Bcc
  keyManager    0xcd351d36…f08Be
  function      transferBatch (selector 0xdf5ed9ea), gated by KeyManager.consumeKeyNonce
  block         26,461,896
  tx            0xc928950f79b4e4697af674310d1f3a08c2659adc4d60e719f3af90ab023ff20f
  signer        0x78fa4ac270db14886033e95b9b9e93f887aa2db0, gas funded 07:09:59 with 0.99 ETH from
                Tornado Cash (tx 0xd6d3554c88eb1d39c4471c82c6aa4b65f3180d9e6b0d5a09140cf1643d517fa8),
                wallet empty before and after apart from this operation
  recipient     0x7d14a719072da80076b4edcec3e3401209d21eaf, three transfers in one call:
                520.2243399 ETH, 3,249,631.41 USDC, 758,141.33 USDT
  pre-state     in block 26,461,895 the vault held exactly 520.22433990 ETH, 3,249,631.410561 USDC and
                758,141.332716 USDT; in block 26,461,896 its balances for all three were zero

  The signature verified against the live on-chain aggregate key, so every contract-level check passed and the
  transaction reverted nothing. The anomaly is the nonce, decoded from the payload as
  190262553000735942938746936035352881278 (39 digits) while the KeyManager's own counter stood at 314,568 and
  moved to 314,569. Bitquery reviewed all 299,677 signatures the KeyManager accepted between 2023 and
  2026-11-21 11:23 UTC: this is the only one off the running count. The message was produced outside Chainflip's
  signing ceremony, which is the fingerprint of collected key shares rather than of a forged signature.

Subsequent flow

  07:12:59  3,249,631.41 USDC -> 1,910 ETH on Uniswap, tx 0xca19dc5f…57d70
  07:13:xx  758,141.33 USDT -> 457 ETH
  07:12:59 - 07:19:11  2,909 ETH to Tornado Cash from collector 0xfd24197ef8503dd5dd18f30c7b86a77910d3b080
            in three batches (29 x 100 ETH and 9 x 1 ETH); batch 3 of 804 ETH at 07:19:11, tx 0x5813fe3c…8838

Bitcoin vault

  06:41 UTC  122.86137042 BTC moved in one transaction from two Taproot UTXOs (118.77 and 4.09 BTC),
             key-path spend — no script path, so the vault's aggregate key signed it.
  11:24:18   10.48288011 BTC moved with the same key, after the first rotation had already been ordered:
             rotation changes the key going forward, it does not re-secure coins the old key can still spend.
  total      133.34425053 BTC + 520.2243399 ETH + 3,249,631.41 USDC + 758,141.33 USDT ≈ $12.6M, essentially
             everything the two vaults held.

  No Bitcoin transaction id was published for either spend, so none is quoted here.

Why the on-chain record was enough

  07:33      Defimon flags the drain publicly, before Chainflip's monitoring reacts
  08:10:12   rotation forced; 08:14:54 executed; 08:21:48 new keys active
  08:53:35   the Ethereum vault's key change confirms on-chain, held up behind 63 queued payouts that kept
             being signed with the compromised key until that moment
  09:14      Full Safe Mode announced (deposits, withdrawals, swaps, quotes suspended)
  10:00:11   governance multisig suspends the Ethereum vault contract, blocking further vault-key transfers
  12:37:18   attacker account removed from the validator peer list
  22/11 11:24:48  second rotation completes; 23/11 11:31  all validators on patched builds

  Safe mode cannot recall a signature, and it cannot recall bitcoin already spent; by 09:14 the money was gone.
