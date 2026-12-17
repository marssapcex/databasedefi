Hyperbridge — the fix

The fix is a library fix plus an operator decision. The verifier now refuses the three shapes the exploit
needed: no leaves, unsorted or duplicate leaves, and leftover proof elements. It shipped in
@polytope-labs/solidity-merkle-trees 1.0.0 (npm, 2026-05-11), whose source is commit 12f352fb9 "Audit Fixes
(#53)" in https://github.com/polytope-labs/solidity-merkle-trees — one month after the exploit, and the first
release after 0.6.1 (2026-04-15). The gateway was upgraded to HandlerV2 (commit dae517baf, 2026-04-15) and
bridging on Token Gateway stayed paused; Hyperbridge's 2026-04-16 statement conditions resumption on the patch
being independently audited and the audit report published.

================================================================================
1. MerkleMountainRange.sol @ 1.0.0 — CalculateRoot, the guards that close the bypass
   (quoted from the npm artifact: @polytope-labs/solidity-merkle-trees-1.0.0.tgz)
================================================================================

    function CalculateRoot(bytes32[] memory proof, Leaf[] memory leaves, uint256 leafCount)
        internal
        pure
        returns (bytes32)
    {
        if (leafCount == 0) revert EmptyTree();

        uint256 leavesLen = leaves.length;
        if (leavesLen == 0) revert EmptyLeaves();

        // invariant: leaves must be sorted
        for (uint256 i = 1; i < leavesLen;) {
            if (leaves[i].index <= leaves[i - 1].index) revert UnsortedLeaves();
            unchecked { ++i; }
        }

        // special handle the only 1 leaf MMR
        if (leafCount == 1 && leavesLen == 1 && leaves[0].index == 0) {
            if (proof.length != 0) revert UnconsumedProof();
            return leaves[0].hash;
        }

        HashIterator memory peakRoots = HashIterator(0, new bytes32[](_popcount(leafCount)));
        HashIterator memory proofIter = HashIterator(0, proof);
        LeafIterator memory leafIter = LeafIterator(0, leavesLen, leaves);

        uint256 nextSubtreeStart;
        uint256 remaining = leafCount;
        while (remaining != 0) {
            uint256 height = _log2(remaining);

================================================================================
2. What each guard does to the exploit
================================================================================

  if (leavesLen == 0) revert EmptyLeaves();
      the exploit's distinguishing feature was a proof whose leaf set was empty after the subtree split;
      verification now reverts before any root is computed.

  if (leaves[i].index <= leaves[i - 1].index) revert UnsortedLeaves();
      leaf.index must be strictly increasing, so a crafted index (1 in a one-leaf tree) cannot hide among
      the leaves, and duplicates cannot be used to pad the set.

  if (leafCount == 1 && leavesLen == 1 && leaves[0].index == 0) {
      if (proof.length != 0) revert UnconsumedProof();
      ...
      the one-leaf fast path now requires a genuinely empty proof. Passing the stored overlayRoot as
      multiproof[0] — the exact move that made CalculateRoot return the expected root — now reverts.

  if (proofIter.offset != proofIter.data.length) revert UnconsumedProof();
      every proof element must be consumed by a real subtree computation, which removes the
      "promote the next proof node to a peak" branch that the exploit relied on.

================================================================================
3. The same commit in the upstream library (12f352fb9, "Audit Fixes (#53)"), diff excerpt
================================================================================

@@ -27,6 +27,12 @@ library MerkleMountainRange {
     error EmptyTree();
     // @dev Thrown when there are leaves with indices >= leafCount
     error OutOfBoundsLeaves();
+    // @dev Thrown when leaves are not strictly sorted by index (catches duplicates too).
+    error UnsortedLeaves();
+    // @dev Thrown when no leaves are provided — at least one membership must be proven.
+    error EmptyLeaves();
+    // @dev Thrown when proof elements remain after verification (non-canonical proof).
+    error UnconsumedProof();

@@ -151,6 +167,9 @@ library MerkleMountainRange {
         // invariant: no out of bounds leaves
         if (leafIter.length != 0) revert OutOfBoundsLeaves();

+        // invariant: all proof elements must have been consumed
+        if (proofIter.offset != proofIter.data.length) revert UnconsumedProof();
+

================================================================================
4. The other two layers (from the incident analyses; not visible in the library)
================================================================================

  - proof-to-request binding: HandlerV1 checked replay protection on request.hash() alone, so a fresh request
    body could be paired with any historical proof. The hardened path must bind the proof to the exact request
    it authorises, not merely record that the hash was unseen.
  - TokenGateway authority: handleChangeAssetAdmin is gated by request.source alone, not by the authenticate()
    modifier the asset-transfer paths use. Governance that can reassign an ERC-6160 admin should be behind the
    same check as the money paths, and behind a non-zero challenge period: on this deployment the challenge
    period was 0, so a forged state commitment became actionable immediately.

Public status as of 2026-12-17: library 1.1.0 is current (2026-07-01); hyperbridge main carries HandlerV2 and
OwnableHandler; Token Gateway bridging remains paused per the project's own statements.
