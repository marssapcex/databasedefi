Liquid Network — $319M in BTC from a rangeproof cache that never bound the output it was verifying

name  : Liquid Network / Elements (Blockstream) — folder liquid
date  : exploited 2026-09-06 (Liquid block 4,050,336) · Bug A reported 2026-08-02 · fix merged 2026-09-08 · v23.3.4 released 2026-09-09 · network resumed 2026-09-09/10
impact: 3,996.02 BTC (~$319M at $79,912/BTC) paid out of the federation reserve in one peg-out, about 95% of the reserve; ~4,000 L-BTC minted with no bitcoin behind it; 3,400 BTC returned on 2026-09-07, ~602 BTC still outstanding
type  : consensus bug in a verification cache — cache key does not bind all inputs of the check it replaces (Bug A), and what the fix added is concatenated without length prefixes, so field boundaries collide (Bug B)
src   : https://github.com/ElementsProject/elements
        vulnerable (Bug A) : tag elements-23.3.3, src/script/sigcache.cpp ComputeEntryRangeProof — src.md §2
        vulnerable (Bug B) : commit 212c43f475fc202b5b9e6dbb1f1c616e1a06a6f7 (2026-08-03, published 2026-09-01 as c26d719c29a4) — src.md §3
        origin of Bug A    : commit 957216523881768d9bcd6c5092dd5d50495dcd4e (2018-04-25, PR #335)
        fix                : commit 94000967f6dc05b1afd435e79b1bbc597e29f816 / PR #1600, released in elements-23.3.4 — fix.md
        PoC                : on-chain record + third-party collision reproduction in poc.md
        disclosures        : https://blog.blockstream.com/liquid-network-security-incident-assessment (2026-09-23) · https://x.com/Liquid_BTC/status/2097404704028545175

## The invariant

On Liquid, bitcoin is locked with the federation and the same amount of L-BTC is issued on the sidechain;
a peg-out burns L-BTC and releases BTC. Consensus is the only thing standing between the two sides: no
off-chain reserve check runs at peg-out time, so if a node accepts an L-BTC output that no input backs, the
federation pays real BTC about half an hour later. Amounts are hidden by Pedersen commitments, so the value
of an output is only constrained by two things — the tally, `secp256k1_pedersen_verify_tally`, which forces
the commitments to sum to zero across inputs and outputs, and one rangeproof per confidential output, showing
the committed value is inside `[0, 2^64)`. The tally is over group elements and says nothing about an
individual value; without the rangeproof, a confidential output can commit to a value that wraps around.

## The cache that replaced the check

`secp256k1_rangeproof_verify` is expensive, and the same output is validated in the mempool and again in a
block, on every node. Elements therefore caches positive results in a Cuckoo filter: compute a key from the
verification inputs, look it up, and on a hit return true without touching the proof
(`CachingRangeProofChecker::VerifyRangeProof`, src.md §3 L176). A cache is only sound if its key binds every
input that the verification depends on. The rangeproof verification is bound to four things: the proof
bytes, the value commitment, the asset generator, and the `scriptPubKey` — the last two are passed to
`secp256k1_rangeproof_verify` and are part of what the proof attests. Anything left out of the key turns a
per-output proof into a reusable token.

## Bug A — the key was missing two of the four inputs (2018 → 2026)

Commit `9572165` of 2018-04-25 (Elements PR #335, released in v0.14.1) replaced an ad-hoc
`ComputeEntry(..., vchAssetCommitment, scriptPubKey)` hasher with a simpler
`ComputeEntry(entry, vchRangeProof, vchValueCommitment)`: the cache key became
`SHA256(salt ‖ rangeproof ‖ value_commitment)` (src.md §1 and §2). The asset commitment and the script were
gone even though the verification consumes both. Consequences: a cached `(proof, commitment)` pair is
accepted for any asset and any script, and — worse for consensus — a node holding that entry accepts a
transaction that a node with a cold cache rejects. Same block, two answers: a chain split or a block
production stall.

The 2019 Confidential Assets refactor (`0b50661`) carried the design forward. It survived eight years and
three reviews. An external researcher, stutxo, reported it on 2026-08-02 with two fix proposals; Blockstream
opened an internal fix on 2026-08-03 using the simpler one (direct concatenation), deployed it to the bridge
nodes the same day, and had 13 of 15 functionaries on it by 2026-08-11; Bitcoin Red Team independently found
the same defect on 2026-08-07. The fix became public on 2026-09-01.

## Bug B — the fix made the key collidable (2026-08-03 → 2026-09-06)

The fix added the right fields and joined them the wrong way: `CSHA256` fed
`proof ‖ commitment ‖ asset_commitment ‖ scriptPubKey` as raw bytes, with no length prefix and no separator
(src.md §3 L75-78; fix.md §1). `commitment` and `asset_commitment` are 33 bytes each; the rangeproof and the
`scriptPubKey` are variable length. The rangeproof has an internal header that encodes its own length — but
that header is only validated by the rangeproof verification, which is exactly what the cache skips. To the
cache, the preimage is one undelimited blob, so a longer proof with a shorter script produces the same stream
as a shorter proof with a longer script. The pair used in poc.md is minimal and exact:

    cached entry :  P0            C0  X  6a43 ‖ C1 ‖ X ‖ 6a
    forged entry :  P0 ‖ C0 ‖ X ‖ 6a43   C1  X  6a

    both preimages: P0 ‖ C0 ‖ X ‖ 6a43 ‖ C1 ‖ X ‖ 6a

Blockstream's description of the transaction is precise about how it was reduced to practice: the attacker
reused the same asset commitment, and the last byte of the same destination script, as a transaction that had
already been verified and cached legitimately, so the collision was only between the rangeproof and the rest
of the key. The value commitment in the forged output is a different, attacker-chosen commitment — that is
the whole point, since it is the number the rangeproof was supposed to bound. The byte alignment is not
published; the collision mechanic itself is reproducible in seconds (poc.md, `collision_demo.py`, which
prints the same key for the vulnerable encoding and two different keys for the v23.3.4 encoding).

Note the asymmetry that made this lethal: Bug B is not a weaker version of Bug A, it is a *stronger* attack.
Bug A only let a proof be replayed across contexts with the same value commitment. Bug B let the attacker
keep the valid proof's bytes as a prefix and choose a fresh value commitment, i.e. mint the amount.

## Attack, step by step

1. Read the public patch. On 2026-09-01 the Bug A fix was merged into the public Elements repository. The diff
   names the component (`CachingRangeProofChecker`, `ComputeEntryRangeProof`), shows the exact field order
   used to build the key, and therefore states exactly which byte stream must be reproduced. Five days later
   the chain was drained. Nothing else about the attack needed privileged information.
2. Prepare the collision pair on Liquid. The attacker needs one output whose rangeproof really validates and
   lands in the caches of the nodes that will later accept the forged output: broadcast transactions with
   confidential outputs whose proofs are genuine, 41 satoshis each, over about 14 hours and 68 proofs
   (third-party reconstruction: Liquid blocks 4,049,384 to 4,050,246). The seeding transaction of the pair is
   in block 4,050,335 at 13:52:10 UTC.
3. Build the forged tuple by moving one boundary. Keep the cached entry's asset commitment and the last byte
   of its script; let the forged rangeproof absorb the old value commitment, the asset commitment and the head
   of the old script, then place the attacker's own value commitment and the single-byte script after them.
   The concatenation is byte-identical to the cached one, so the key matches, while the value commitment is
   now chosen by the attacker — the output commits to a value that no input funds.
4. Get it into a block. Broadcast it; block 4,050,336 at 13:53:10 UTC includes txid
   `f24a4b179b5cc7e88b25a763911f7cbdf2bf45d1d1b5ab611e94461cef0a183f`. On every node holding the matching
   entry, `rangeProofCache.Get` returns true, `VerifyRangeProof` returns before `secp256k1_rangeproof_verify`
   is ever called, `CRangeCheck` reports no error, and `VerifyAmounts` accepts. The tally still balances,
   because the attacker's inputs carry the same committed value as the outputs — only the asset semantics
   differ, and the pegged asset is explicit, so no surjection proof is required. Result: ~4,000 L-BTC that no
   bitcoin backs.
5. Prove the exit works, small. At ~14:00 UTC the attacker peg-outs 2.5 L-BTC through SideSwap; SideSwap pays
   2.49749857 BTC from its own inventory a minute later, confirming the path end to end.
6. Exit big. At ~14:05 UTC the attacker deposits ~4,000 L-BTC to SideSwap's peg-out service. SideSwap burns it
   under a valid Peg-out Authorization Key signature and the federation's 11-of-15 functionaries sign, because
   their nodes' validated state says the L-BTC is real. At 14:28:56 UTC the federation releases 3,996.0183 BTC
   (tx `8db751a6…b140`, Bitcoin block 965,783) and SideSwap forwards 3,995.99999857 BTC to the attacker's
   address in the same Bitcoin block (tx `85d2ca15…5043`). No key was stolen and no signature was forged —
   consensus had already accepted the counterfeit, and the PAK machinery authenticated a genuine request
   against a fabricated balance.
7. Keep the split invisible for as long as possible. Confidential Transactions hide amounts and asset types,
   not the transaction graph, so nothing in the mempool or the block looks wrong; only a node that reruns the
   real proof with a cold cache disagrees. Block production stalls at ~14:10 UTC and the bridge nodes are
   halted at 18:26 UTC, by which point the BTC is 36 minutes gone.

## Why all 15 functionaries signed

The 11-of-15 multisig protects against key theft and rogue signers; it protects nothing when the signing
software is asked to sign a withdrawal derived from state the node itself validated. Two operational choices
made the loss total rather than recoverable: SideSwap kept the peg-out signing key online against the
Federation Charter, and forwarded the payout automatically in the same Bitcoin block instead of a delayed,
manually reviewed send; and it applied no size limit, velocity control or wallet-history check, so an order
for ~95% of outstanding L-BTC went through unreviewed. The offline receiving key — the design's safety net —
made no difference because the payout went to the attacker's whitelisted address by construction.

## Detection, containment, recovery

Bridge nodes halted 2026-09-06 18:26 UTC; emergency interim patch to bridge nodes 2026-09-07 01:09 UTC;
3,400 BTC returned 2026-09-07 16:09:25 UTC after PGP-signed on-chain confirmation that the nodes were
patched; PR #1600 and v23.3.4 on 2026-09-08/09; block production resumed 2026-09-09 21:05:10 with a
replacement block 4,050,336 on top of the surviving 4,050,335, discarding the exploited branch, its invalid
peg-out and four descendant transactions; valid history replayed in 4,050,337; user transactions back on
2026-09-10 12:31. Because the failure was a cache, Blockstream could re-validate the whole chain with caching
disabled (`-norangeproofcache`) and cross-check with rust-elements, which proves that no inflation from Bug A
or Bug B remains. Peg-outs stayed paused while the reserve was restored to 1:1.

## The fix

v23.3.4 (PR #1600, merged 2026-09-08) replaces the raw `CSHA256` concatenation with `CHashWriter`
(`SER_GETHASH`), so every field is written with a CompactSize length prefix — the encoding is injective and no
two tuples can share a preimage — keeps a per-proof-type domain separator in the salted midstate, adds the
previously missing `vTags` to the surjection-proof key, adds `-norangeproofcache`, and ships
`src/test/sigcache_tests.cpp` covering field-boundary collisions, script sensitivity, domain separation and
determinism. The code carries a comment for future editors: every data-carrying argument of
`VerifyRangeProof` must appear in `ComputeEntryRangeProof` (fix.md §2).

## What is worth keeping from this

- A cache in a consensus path is a consensus rule. Its key is a commitment: it must bind every input the
  skipped verification reads, and it must be an injective encoding of them. Fixed-size fields today are not
  a reason to skip length prefixes tomorrow.
- "Which fields" and "how the fields are joined" are two separate audits. Three independent reviews
  (external reporter, internal QA with AI assistance, an independent engagement) checked the first and all
  missed the second.
- A public patch is an attack specification with a countdown. Bug A's fix was merged publicly on
  2026-09-01 while production ran the concatenation it introduced; the exploit followed on 2026-09-06.
- Released tags are not deployed software. The failure lived in a fix that no release contained yet — which
  is why the affected chain state could not be repaired by "upgrade the release".

## Timeline

    2018-04-25  commit 9572165 (PR #335) drops asset commitment and scriptPubKey from the cache key — Bug A
    2019-03-19  commit 0b50661 carries the two-field key into Confidential Assets validation
    2026-08-02  stutxo reports Bug A with two proposed fixes
    2026-08-03  internal fix using raw concatenation; deployed to bridge nodes — Bug B created
    2026-08-05  fix validated on Liquid testnet against a Bug A cache-poisoning transaction
    2026-08-07  Bitcoin Red Team independently reports Bug A with a PoC
    2026-08-11  13 of 15 functionaries on the fixed build
    2026-09-01  the fix is merged publicly (c26d719) — the code containing Bug B is now readable by anyone
    2026-09-06  13:53:10 block 4,050,336 mints ~4,000 unbacked L-BTC; 14:28:56 3,996.02 BTC leaves the
                federation; 18:26 bridge nodes halted
    2026-09-07  01:09 interim patch; 16:09:25 the attacker returns 3,400 BTC and keeps ~598.5 BTC
    2026-09-08  PR #1600 merged after internal and external review
    2026-09-09  v23.3.4 released; 21:05:10 replacement block 4,050,336, invalid branch discarded
    2026-09-10  user transactions resume; peg-outs remain paused pending 1:1 backing
