BNB Token Hub — the forged package, step by step

The attacker published nothing. Two independent reconstructions exist: Coinbase's incident
investigation, which traced the two transactions and the proof surgery, and Immunefi's Go
reconstruction, which reproduces the root-hash collision offline. The sequence below follows both and
is tied to the code in src.md. BSC later shipped the exploit input itself as a test vector.

The pieces

    the bridge      CrossChain + TokenHub on BSC, fed by relayers who stake 100 BNB
    the proof       a Cosmos IAVL range proof for a package in the Beacon Chain store
    the verifier    precompile 0x65, iavlMerkleProofValidate → iavl Proof.Verify / VerifyItem
    the free field  ProofInnerNode.Right, ignored by Hash whenever Left is set
    the payload     "release 1,000,000 BNB to 0x489a…9bec"

Step 1 — register as a relayer

    Deposit 100 BNB into the relayer hub. `handlePackage` is relayer-gated; this is the only
    permission the attack needs, and it is purchasable.

Step 2 — take a proof that already works

    The Beacon Chain store is public. Any earlier legitimate cross-chain transaction carries a valid
    proof: a leaf, a path of inner nodes, and the root the BSC light client holds for that height.
    Reusing one fixes every field the verifier will recompute — height, size, version, the left path.

Step 3 — forge a leaf

    Build the payload the bridge must believe: a package that releases 1,000,000 BNB, with an
    expiration and a sequence number chosen to pass the replay checks. Hash it the way an IAVL leaf is
    hashed. That 32-byte hash is now the attacker's insertion point.

Step 4 — write it into the field nobody hashes

    Take the reused path and set the right child of a node whose left child is populated:

        valueOp.Proof.LeftPath[1].Right = maliciousHash   // the field Hash() never reads

    The root is recomputed by the precompile. It goes: height ‖ size ‖ version ‖ left ‖ child. The
    attacker's `Right` is not in that pre-image. The computed root equals the real root, so
    `Verify(root)` returns nil — the proof is "unmodified".

    And the payload check — `VerifyItem(key, value)` — resolves against the proof's own leaf list,
    which now contains the forged leaf. Two checks, both satisfied, no connection between them.

Step 5 — submit twice

    18:26:46 UTC  package accepted → TokenHub releases 1,000,000 BNB
    20:43:18 UTC  second package, another 1,000,000 BNB, four hours later

    Earlier attempts failed on the package sequence number, not on the proof: the sequencing is what
    spaced the successes apart.

Step 6 — attempt the exit

    The proceeds were routed toward Ethereum and Fantom through AnySwap and Stargate. BSC validators
    halted the chain at ~23:51 UTC and resumed at 06:40 UTC on 2022-10-07 with a node update; ~$110M
    is estimated to have left BSC, ~$7M of it frozen or blacklisted, and 1.02M BNB of the mint was
    later locked and burned.

The minimal reconstruction

    The whole forgery is three statements, which is why it reproduced in a dozen lines of Go:

        legit   := getValueOp(legitProofBytes)        // any real proof from the bridge's history
        forged  := craftLeaf(payload)                 // the package the attacker wants released
        proof   := legit.Proof
        proof.Leaves[i].Hash = forged.Hash            // the leaf VerifyItem will match
        proof.LeftPath[j].Right = forged.Hash         // the field Hash() ignores

    Then: `proof.Verify(legitRoot)` returns nil, and `proof.VerifyItem(forged.Key, forged.Value)`
    returns nil. The BSC regression test in fix.md does exactly this comparison against the exploit's
    own calldata.

Why this is not a hash collision

    No SHA-256 pre-image was found, no tree was rebuilt, and the honest root was never recomputed.
    The attacker did not break the commitment — they found a second, uncommitted channel in the
    object that carried the commitment, and put the entire payload in it. The verifier was asked two
    questions, answered both correctly, and the answers were about different proofs.
