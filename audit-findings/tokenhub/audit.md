BNB Token Hub — a Merkle proof whose right half was never hashed

name  : BNB Chain Token Hub bridge (BNB Beacon Chain ↔ BNB Smart Chain) — folder tokenhub
date  : 2022-10-06, 18:26:46 UTC (first forged package) and 20:43:18 UTC (second); chain halted ~23:51 UTC, resumed 2022-10-07 06:40 UTC
impact: 2,000,000 BNB minted out of nothing (~$570M nominal at the time); Coinbase's investigation estimated ~$110M escaped BSC before validators paused the chain; ~$7M frozen and Tether blacklisted the attacker's address; BNB Chain later reported 1.02M of the extra BNB locked and burned
type  : proof verification — IAVL's `ProofInnerNode.Hash` ignored `pin.Right` whenever `pin.Left` was set, so a range proof could carry an unbound right child; the bridge's proof precompile computed an unchanged root and accepted a transfer payload that was never in the Beacon Chain state
src   : cosmos/iavl @ 6c1300ae (vendored into BSC) — proof.go, ProofInnerNode.Hash — src.md §1-3
        fix: iavl rejects a node with both children set; BSC's own hotfix is bnb-chain/bsc PR #1121 (v1.1.16), two proof verifiers at the precompile — fix.md
        PoC: no attacker repository; a public Go reconstruction exists (Immunefi's analysis), and BSC shipped the exploit's own input as a regression test — poc.md

## How the bridge was supposed to work

BSC is a fork of go-ethereum; its sibling, the BNB Beacon Chain, is a Cosmos-SDK chain. Assets moved
between them through a bridge whose BSC side is two system contracts: the relayer registry and
`CrossChain`, plus a native precompile at address 101 (`0x65`), `iavlMerkleProofValidate`. A package
— "burn 1 BNB on the Beacon Chain, release 1 BNB on BSC" — is submitted by a relayer, who must have
staked 100 BNB, with a sequence number and a **Merkle proof** that the package exists in the Beacon
Chain's IAVL store.

Cosmos state is an IAVL tree: a self-balancing binary Merkle tree. A proof is a leaf plus the path of
inner nodes up to the root, each inner node carrying the sibling hash for that step. Since the path
goes one way at each level, an inner node in a proof has **exactly one** of `Left` / `Right`
populated — the other is the hash you are computing upward. The precompile decodes the submitted
`ProofOps`, runs `Verify` against the root it holds, and checks the payload against the leaf. If both
pass, `CrossChain` tells `TokenHub` to release the tokens.

## The three-line bug

`iavl/proof.go`, `ProofInnerNode.Hash`, before the patch (src.md §2):

    if len(pin.Left) == 0 {
        …EncodeBytes(buf, childHash)   // child → left
        …EncodeBytes(buf, pin.Right)   // sibling → right
    } else {
        …EncodeBytes(buf, pin.Left)    // sibling → left
        …EncodeBytes(buf, childHash)   // child → right
    }

Read the `else`. It fires whenever `Left` is non-empty — and it hashes `Left` and the child, and
nothing else. `pin.Right` is not read, not validated, not hashed. The struct permits both fields to
be set; the hash ignores one of them. The comment in the fixed tree says what was always true and
never enforced: *"Contract: Left and Right can never both be set."*

A proof therefore has a second channel. Its root hash is determined entirely by the left path; the
right field can carry any 32 bytes and the root will not move. And the second check the precompile
performs — "is this payload in the proof?" — reads the payload from the proof's own leaf list, not
from the tree. So the attacker supplies: a genuine proof (borrowed from an earlier, legitimate
cross-chain transaction), plus a leaf whose hash is the forged payload, placed in a `Right` field
that the root computation will never touch.

`Verify(root)` passes because the root is unchanged. `VerifyItem(key, value)` passes because the leaf
is in the proof. The payload — a transfer of 1,000,000 BNB to an address that never burned anything —
is now, by the bridge's own logic, part of Beacon Chain history.

## What that permitted, in order

**Become a relayer.** Deposit 100 BNB into the relayer hub. `handlePackage` is relayer-only, and this
is the whole barrier.

**Reuse a real proof.** An earlier legitimate cross-chain transaction supplied a valid proof for the
same store height and a compatible path.

**Splice in a forged leaf.** Replace the leaf with one whose key and value are the attacker's
package, and write that leaf's hash into the `Right` field of a path node whose `Left` is set. The
root hash does not change; the payload check now has a leaf to match.

**Submit.** 1,000,000 BNB released at 18:26:46 UTC, and another 1,000,000 at 20:43:18 UTC. Earlier
attempts failed on the package sequence number, which is why the two successes are four hours apart.

**Try to leave.** The funds were moved toward Ethereum, Fantom and others through AnySwap and
Stargate. Validators halted BSC for roughly eight hours, which froze most of it; about $110M is
estimated to have left, ~$7M of that was frozen or blacklisted, and BNB Chain burned 1.02M of the
minted BNB in its next quarterly burn.

## Why the fix was two fixes

Cosmos patched IAVL: a node with both children set now returns an error instead of a hash, which is
the correct place for the invariant (fix.md §1). BSC could not simply take that patch, because a
consensus-breaking change to proof semantics would break replay of its own history — the exploit
transaction itself has to remain executable. So the chain shipped a node-level change instead
(v1.1.15): suspend the two bridge precompiles and blacklist the attacker's addresses, then v1.1.16
(PR #1121) add a *verifier* in front of the precompile that rejects what the IAVL library should have
rejected — no absence proofs, no multi-leaf value proofs, no simple value proofs, and no inner node
with both children set (fix.md §2). The comment in the test for that verifier reads `"both right and
left hash exit!"`, and the regression test embeds the input bytes of the exploit transaction itself.

## The shape, stated plainly

This is the third case in this collection whose failure is a *verifier answering a true question
about the wrong object*. Nothing about SHA-256 was broken; no key was stolen. A proof object had a
field that the verifier never bound into the value it claimed to authenticate, and the attacker used
that field to carry the entire forged payload. The lesson generalises past Merkle trees: when a
verification routine consumes a structure with more than one place to put data, every field must
either enter the commitment or be rejected. Silence is not validation.
