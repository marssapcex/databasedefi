Syscoin — the fix

Syscoin published the remediation rules on 2026-06-15 and then landed them in Core. The consensus-side fix is
public and quoted below; the deployed relay contract (SyscoinRelay at 0xd714E791…0D20f9) has not been replaced
or re-verified with a public patch, and the bridge stayed paused.

  src/services/assetconsensus.cpp — commit 32bdba938ae452acd6e1dee160e1d03380205cb2, 2026-07-06,
  "Harden asset allocation bridge validation": reject non-canonical asset allocation commitments after CL
  receipt activation so bridge burns and mints cannot rely on ambiguous asset/output mappings.
  (+70 / -14 in that file; test coverage in src/test/transaction_tests.cpp)

  src/services/assetconsensus.cpp, src/nevm/nevm.cpp, src/primitives/transaction.cpp —
  commit bf7a7e2d890f0b234cdaed49bf80242a610d6d87, 2026-07-11, "Complete bridge proof and parser hardening":
  validate authenticated mint fields and canonical burn commitments at the bridge boundary while preserving
  pre-activation behaviour and rejecting malformed proof structures safely (+212 / -78 in assetconsensus.cpp).

================================================================================
1. assetconsensus.cpp @ 32bdba938 — the canonicality check (diff excerpt, verbatim)
================================================================================

 const arith_uint256 nMax = arith_uint256(MAX_MONEY);
+
+static bool CheckAssetAllocationCanonical(
+    const CTransaction& tx,
+    TxValidationState& state,
+    const bool& fJustCheck,
+    const bool& fRequireSingleAsset
+) {
+    const CAssetAllocation allocation(tx);
+    if (allocation.IsNull()) {
+        return FormatSyscoinErrorMessage(state, "assetallocation-unserialize-failed", fJustCheck);
+    }
+    if (fRequireSingleAsset && allocation.voutAssets.size() != 1) {
+        return FormatSyscoinErrorMessage(state, "assetallocation-single-asset", fJustCheck);
+    }
+
+    std::unordered_set<uint64_t> setAssets;
+    std::unordered_set<uint32_t> setOutputs;
+    for (const auto& asset : allocation.voutAssets) {
+        if (!setAssets.insert(asset.key).second) {
+            return FormatSyscoinErrorMessage(state, "assetallocation-duplicate-asset", fJustCheck);
+        }
+        for (const auto& output : asset.values) {
+            if (!setOutputs.insert(output.n).second) {
+                return FormatSyscoinErrorMessage(state, "assetallocation-duplicate-output", fJustCheck);
+            }
+        }
+    }
+    return true;
+}
+
 bool CheckSyscoinMintInternal(
     const CMintSyscoin &mintSyscoin,
     TxValidationState &state,
@@ -280,29 +313,37 @@ bool CheckSyscoinMint(
     if (!bFoundDest) {

================================================================================
2. The rules Syscoin stated with the postmortem (2026-06-15), verbatim in substance
================================================================================

  - a UTXO burn proof must map to exactly one asset identity, and the relay and Core must agree on it;
  - if the relay releases native SYS, the source transaction must unambiguously prove a native SYS burn — no
    custom-asset path may resolve as native SYS through duplicate or ambiguous commitments;
  - the relay now rejects ambiguous burns: multi-asset burns whose payload can be interpreted inconsistently,
    duplicate asset commitments targeting the same output index, and any burn whose asset identity is not
    canonical and unambiguous;
  - Core-side handling rejects duplicate asset assignments consistently, behind activation/fork handling so
    historical blocks are not retroactively invalidated.

================================================================================
3. What is still missing in public
================================================================================

  The relay is a verified contract on NEVM, not a repository. Its parser is the half of the mismatch quoted in
  src.md §1, and no updated source has been verified at that address; the "relay rejects ambiguous burns"
  statement therefore cannot be checked against deployed bytecode from outside. Until a new relay is deployed
  and verified — and the bridge unpaused — a reader should treat the fix as half-evidenced: consensus rules
  yes, release path no.

  The invariant to test, regardless of implementation: for a burn transaction, the set of (assetGuid, output
  index) pairs must be a one-to-one mapping, and both the consensus and the release path must derive the same
  single assetGuid from it — or refuse.
