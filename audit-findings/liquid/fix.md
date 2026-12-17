Liquid / Elements — the fixes, verbatim

Two patches matter.

1. 212c43f475fc202b5b9e6dbb1f1c616e1a06a6f7 (2026-08-03, published 2026-09-01 as c26d719c29a4) — the fix
   for Bug A. It adds the missing asset commitment and scriptPubKey to the cache key, by writing all four
   fields into CSHA256 one after another. Correct about which fields, wrong about how they are joined: no
   length prefixes, so the field boundaries can be shifted. That created Bug B, the bug that was exploited on
   2026-09-06. This is the code the functionaries ran.

2. 94000967f6dc05b1afd435e79b1bbc597e29f816 / PR #1600 (merged 2026-09-08, released in elements-23.3.4 on
   2026-09-09) — the fix for Bug B. The hasher becomes CHashWriter with SER_GETHASH, so every field is
   serialised with a CompactSize length prefix and each proof type keeps its own domain separator; it also
   adds -norangeproofcache to disable the cache entirely, and src/test/sigcache_tests.cpp covering boundary
   collisions, script sensitivity, domain separation and determinism.

================================================================================
1. commit 212c43f4 — "fix: range proof cache bind to asset and scriptpubkey"  (creates Bug B)
================================================================================

diff --git a/src/script/sigcache.cpp b/src/script/sigcache.cpp
index 865c7e9e2c..9f7bb9592b 100644
--- a/src/script/sigcache.cpp
+++ b/src/script/sigcache.cpp
@@ -72,9 +72,9 @@ class CSignatureCache
     }
 
     // ELEMENTS:
-    void ComputeEntryRangeProof(uint256& entry, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment) {
+    void ComputeEntryRangeProof(uint256& entry, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment, const std::vector<unsigned char>& asset_commitment, const CScript& scriptPubKey) {
         CSHA256 hasher = m_salted_hasher_range_proof;
-        hasher.Write(proof.data(), proof.size()).Write(commitment.data(), commitment.size()).Finalize(entry.begin());
+        hasher.Write(proof.data(), proof.size()).Write(commitment.data(), commitment.size()).Write(asset_commitment.data(), asset_commitment.size()).Write(scriptPubKey.data(), scriptPubKey.size()).Finalize(entry.begin());
     }
     void ComputeEntrySurjectionProof(uint256& entry, const uint256 &hash, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment) {
         CSHA256 hasher = m_salted_hasher_surjection_proof;
@@ -176,7 +176,7 @@ void InitSurjectionproofCache()
 bool CachingRangeProofChecker::VerifyRangeProof(const std::vector<unsigned char>& vchRangeProof, const std::vector<unsigned char>& vchValueCommitment, const std::vector<unsigned char>& vchAssetCommitment, const CScript& scriptPubKey, const secp256k1_context* secp256k1_ctx_verify_amounts) const
 {
     uint256 entry;
-    rangeProofCache.ComputeEntryRangeProof(entry, vchRangeProof, vchValueCommitment);
+    rangeProofCache.ComputeEntryRangeProof(entry, vchRangeProof, vchValueCommitment, vchAssetCommitment, scriptPubKey);
 
     if (rangeProofCache.Get(entry, !store)) {
         return true;

Note the shape of the bug: proof, commitment, asset_commitment and scriptPubKey are concatenated as raw
bytes. commitment and asset_commitment are fixed 33 bytes; the rangeproof and the scriptPubKey are not. The
length prefix inside the rangeproof header is only validated by the rangeproof check itself, which the cache
exists to skip, so the cache sees an undelimited blob.

================================================================================
2. commit 94000967f / PR #1600 — "sigcache: harden proof cache keys and add -norangeproofcache option"
================================================================================

diff --git a/src/Makefile.test.include b/src/Makefile.test.include
index 24631f8450..7b0ae72b0a 100644
--- a/src/Makefile.test.include
+++ b/src/Makefile.test.include
@@ -132,6 +132,7 @@ BITCOIN_TESTS =\
   test/serialize_tests.cpp \
   test/settings_tests.cpp \
   test/sighash_tests.cpp \
+  test/sigcache_tests.cpp \
   test/sigopcount_tests.cpp \
   test/skiplist_tests.cpp \
   test/sock_tests.cpp \
diff --git a/src/init.cpp b/src/init.cpp
index d83d9bd463..217a384061 100644
--- a/src/init.cpp
+++ b/src/init.cpp
@@ -556,6 +556,7 @@ void SetupServerArgs(ArgsManager& argsman)
     argsman.AddArg("-capturemessages", "Capture all P2P messages to disk", ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
     argsman.AddArg("-mocktime=<n>", "Replace actual time with " + UNIX_EPOCH_TIME + " (default: 0)", ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
     argsman.AddArg("-maxsigcachesize=<n>", strprintf("Limit sum of signature cache and script execution cache sizes to <n> MiB (default: %u)", DEFAULT_MAX_SIG_CACHE_SIZE), ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
+    argsman.AddArg("-rangeproofcache", strprintf("Enable the range proof validation cache (default: %u). Use -norangeproofcache to disable.", 1), ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
     argsman.AddArg("-maxtipage=<n>", strprintf("Maximum tip age in seconds to consider node in initial block download (default: %u)", DEFAULT_MAX_TIP_AGE), ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
     argsman.AddArg("-printpriority", strprintf("Log transaction fee rate in " + CURRENCY_UNIT + "/kvB when mining blocks (default: %u)", DEFAULT_PRINTPRIORITY), ArgsManager::ALLOW_ANY | ArgsManager::DEBUG_ONLY, OptionsCategory::DEBUG_TEST);
     argsman.AddArg("-uacomment=<cmt>", "Append comment to the user agent string", ArgsManager::ALLOW_ANY, OptionsCategory::DEBUG_TEST);
diff --git a/src/script/sigcache.cpp b/src/script/sigcache.cpp
index 9f7bb9592b..991ebd043e 100644
--- a/src/script/sigcache.cpp
+++ b/src/script/sigcache.cpp
@@ -9,6 +9,7 @@
 #include <random.h>
 #include <uint256.h>
 #include <util/system.h>
+#include <hash.h>
 
 #include <cuckoocache.h>
 
@@ -26,23 +27,23 @@ namespace {
 class CSignatureCache
 {
 private:
-     //! Entries are SHA256(nonce || 'E' or 'S' || 31 zero bytes || signature hash || public key || signature):
+    //! Salted SHA256 midstates, domain-separated by signature or proof type.
     CSHA256 m_salted_hasher_ecdsa;
     CSHA256 m_salted_hasher_schnorr;
-    CSHA256 m_salted_hasher_range_proof;
-    CSHA256 m_salted_hasher_surjection_proof;
+    CHashWriter m_salted_hasher_range_proof;
+    CHashWriter m_salted_hasher_surjection_proof;
     typedef CuckooCache::cache<uint256, SignatureCacheHasher> map_type;
     map_type setValid;
     std::shared_mutex cs_sigcache;
 
 public:
-    CSignatureCache()
+    CSignatureCache():
+        m_salted_hasher_range_proof(SER_GETHASH,0),
+        m_salted_hasher_surjection_proof(SER_GETHASH,0)
     {
         uint256 nonce = GetRandHash();
-        // We want the nonce to be 64 bytes long to force the hasher to process
-        // this chunk, which makes later hash computations more efficient. We
-        // just write our 32-byte entropy, and then pad with 'E' for ECDSA and
-        // 'S' for Schnorr (followed by 0 bytes).
+        // Use 64-byte, type-specific salted midstates so later hash computations
+        // can start after the first SHA256 chunk.
         static constexpr unsigned char PADDING_ECDSA[32] = {'E'};
         static constexpr unsigned char PADDING_SCHNORR[32] = {'S'};
         static constexpr unsigned char PADDING_RANGE_PROOF[32] = {'r'};
@@ -51,10 +52,8 @@ class CSignatureCache
         m_salted_hasher_ecdsa.Write(PADDING_ECDSA, 32);
         m_salted_hasher_schnorr.Write(nonce.begin(), 32);
         m_salted_hasher_schnorr.Write(PADDING_SCHNORR, 32);
-        m_salted_hasher_range_proof.Write(nonce.begin(), 32);
-        m_salted_hasher_range_proof.Write(PADDING_RANGE_PROOF, 32);
-        m_salted_hasher_surjection_proof.Write(nonce.begin(), 32);
-        m_salted_hasher_surjection_proof.Write(PADDING_SURJECTION_PROOF, 32);
+        m_salted_hasher_range_proof << nonce << PADDING_RANGE_PROOF;
+        m_salted_hasher_surjection_proof << nonce << PADDING_SURJECTION_PROOF;
     }
 
     void
@@ -72,13 +71,39 @@ class CSignatureCache
     }
 
     // ELEMENTS:
-    void ComputeEntryRangeProof(uint256& entry, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment, const std::vector<unsigned char>& asset_commitment, const CScript& scriptPubKey) {
-        CSHA256 hasher = m_salted_hasher_range_proof;
-        hasher.Write(proof.data(), proof.size()).Write(commitment.data(), commitment.size()).Write(asset_commitment.data(), asset_commitment.size()).Write(scriptPubKey.data(), scriptPubKey.size()).Finalize(entry.begin());
+    void ComputeEntryRangeProof(uint256& entry,
+                                const std::vector<unsigned char>& proof,
+                                const std::vector<unsigned char>& commitment,
+                                const std::vector<unsigned char>& asset_commitment,
+                                const CScript& script_pub_key) const
+    {
+        CHashWriter hasher = m_salted_hasher_range_proof;
+        // We commit to both commitments and the scriptPubKey because these are
+        // committed to by the rangeproof itself; a change in any of them would
+        // invalidate the proof. Since these are exactly the arguments to
+        // CachingRangeProofChecker::VerifyRangeProof (below), there is no
+        // additional data that could affect the rangeproof's validity.
+        // Serialization length-prefixes every field, including the variable-length
+        // proof and script, so distinct argument tuples cannot share an encoding.
+        hasher << proof << commitment << asset_commitment << script_pub_key;
+        entry = hasher.GetSHA256();
     }
-    void ComputeEntrySurjectionProof(uint256& entry, const uint256 &hash, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment) {
-        CSHA256 hasher = m_salted_hasher_surjection_proof;
-        hasher.Write(hash.begin(), 32).Write(proof.data(), proof.size()).Write(commitment.data(), commitment.size()).Finalize(entry.begin());
+    void ComputeEntrySurjectionProof(uint256& entry, const uint256 &hash, const std::vector<unsigned char>& proof, const std::vector<unsigned char>& commitment, const std::vector<secp256k1_generator>& vTags) const {
+        CHashWriter hasher = m_salted_hasher_surjection_proof;
+        // We hash all arguments passed to CachingSurjectionProofChecker::VerifySurjectionProof,
+        // to ensure that any change in the way that the verification function is called will
+        // trigger a cache miss and explicit verification. However, we note that the `wtxid`
+        // (hash) commits to all the other data such that we could technically hash only it.
+        // We retain the other data as a defense against future refactorings.
+        //
+        // Serialize vTags as a flat byte vector (each secp256k1_generator is 64 bytes).
+        std::vector<unsigned char> vTagsBytes;
+        vTagsBytes.reserve(vTags.size() * 64);
+        for (const auto& tag : vTags) {
+            vTagsBytes.insert(vTagsBytes.end(), std::begin(tag.data), std::end(tag.data));
+        }
+        hasher << hash << proof << commitment << vTagsBytes;
+        entry = hasher.GetSHA256();
     }
 
     bool
@@ -154,6 +179,10 @@ bool CachingTransactionSignatureChecker::VerifySchnorrSignature(Span<const unsig
 // To be called once in AppInit2/TestingSetup to initialize the rangeproof cache
 void InitRangeproofCache()
 {
+    if (!gArgs.GetBoolArg("-rangeproofcache", true)) {
+        LogPrintf("Range proof cache disabled via -norangeproofcache\n");
+        return;
+    }
     // nMaxCacheSize is unsigned. If -maxsigcachesize is set to zero,
     // setup_bytes creates the minimum possible cache (2 elements).
     size_t nMaxCacheSize = std::min(std::max((int64_t)0, gArgs.GetIntArg("-maxsigcachesize", DEFAULT_MAX_SIG_CACHE_SIZE) / 4), MAX_MAX_SIG_CACHE_SIZE) * ((size_t) 1 << 20);
@@ -175,11 +204,18 @@ void InitSurjectionproofCache()
 
 bool CachingRangeProofChecker::VerifyRangeProof(const std::vector<unsigned char>& vchRangeProof, const std::vector<unsigned char>& vchValueCommitment, const std::vector<unsigned char>& vchAssetCommitment, const CScript& scriptPubKey, const secp256k1_context* secp256k1_ctx_verify_amounts) const
 {
+    // ELEMENTS: NOTE FOR FUTURE EDITORS: every argument to this function that
+    // carries data (i.e. everything except the secp256k1 context, which is
+    // stateless) MUST be included in ComputeEntryRangeProof. Omitting any
+    // argument risks returning a cached positive result for a proof that was
+    // verified with different inputs.
     uint256 entry;
-    rangeProofCache.ComputeEntryRangeProof(entry, vchRangeProof, vchValueCommitment, vchAssetCommitment, scriptPubKey);
-
-    if (rangeProofCache.Get(entry, !store)) {
-        return true;
+    const bool useCache = gArgs.GetBoolArg("-rangeproofcache", true);
+    if (useCache) {
+        rangeProofCache.ComputeEntryRangeProof(entry, vchRangeProof, vchValueCommitment, vchAssetCommitment, scriptPubKey);
+        if (rangeProofCache.Get(entry, !store)) {
+            return true;
+        }
     }
 
     if (vchRangeProof.size() == 0) {
@@ -208,7 +244,7 @@ bool CachingRangeProofChecker::VerifyRangeProof(const std::vector<unsigned char>
         return false;
     }
 
-    if (store) {
+    if (useCache && store) {
         rangeProofCache.Set(entry);
     }
 
@@ -227,7 +263,7 @@ bool CachingSurjectionProofChecker::VerifySurjectionProof(secp256k1_surjectionpr
     // wtxid commits to all data including surj targets
     // we need to specify the proof and output asset point to be unique
     uint256 entry;
-    surjectionProofCache.ComputeEntrySurjectionProof(entry, wtxid, vchproof, std::vector<unsigned char>(std::begin(gen.data), std::end(gen.data)));
+    surjectionProofCache.ComputeEntrySurjectionProof(entry, wtxid, vchproof, std::vector<unsigned char>(std::begin(gen.data), std::end(gen.data)), vTags);
 
     if (surjectionProofCache.Get(entry, !store)) {
         return true;
@@ -244,5 +280,24 @@ bool CachingSurjectionProofChecker::VerifySurjectionProof(secp256k1_surjectionpr
     return true;
 }
 
+// Test-only hooks (see sigcache.h). Forward to the anonymous-namespace caches.
+void TestComputeEntryRangeProof(uint256& entry,
+                                const std::vector<unsigned char>& proof,
+                                const std::vector<unsigned char>& commitment,
+                                const std::vector<unsigned char>& asset_commitment,
+                                const CScript& script_pub_key)
+{
+    rangeProofCache.ComputeEntryRangeProof(entry, proof, commitment, asset_commitment, script_pub_key);
+}
+
+void TestComputeEntrySurjectionProof(uint256& entry,
+                                     const uint256& hash,
+                                     const std::vector<unsigned char>& proof,
+                                     const std::vector<unsigned char>& commitment,
+                                     const std::vector<secp256k1_generator>& vTags)
+{
+    surjectionProofCache.ComputeEntrySurjectionProof(entry, hash, proof, commitment, vTags);
+}
+
 // END ELEMENTS
 //
diff --git a/src/script/sigcache.h b/src/script/sigcache.h
index 0c6477edec..e91bded9c9 100644
--- a/src/script/sigcache.h
+++ b/src/script/sigcache.h
@@ -70,6 +70,20 @@ class CachingSurjectionProofChecker
 void InitRangeproofCache();
 void InitSurjectionproofCache();
 
+// Test-only hooks: expose the (anonymous-namespace) cache-entry computation so
+// unit tests can verify collision-resistance and domain separation. These are
+// NOT part of the consensus/validation API and are only used by unit tests.
+void TestComputeEntryRangeProof(uint256& entry,
+                                const std::vector<unsigned char>& proof,
+                                const std::vector<unsigned char>& commitment,
+                                const std::vector<unsigned char>& asset_commitment,
+                                const CScript& script_pub_key);
+void TestComputeEntrySurjectionProof(uint256& entry,
+                                     const uint256& hash,
+                                     const std::vector<unsigned char>& proof,
+                                     const std::vector<unsigned char>& commitment,
+                                     const std::vector<secp256k1_generator>& vTags);
+
 // END ELEMENTS
 //
 
diff --git a/src/test/sigcache_tests.cpp b/src/test/sigcache_tests.cpp
new file mode 100644
index 0000000000..6cd13c5fbb
--- /dev/null
+++ b/src/test/sigcache_tests.cpp
@@ -0,0 +1,164 @@
+// Copyright (c) 2026 The Elements developers
+// Distributed under the MIT software license, see the accompanying
+// file COPYING or http://www.opensource.org/licenses/mit-license.php.
+//
+// Tests for the Elements proof-cache entry computation (script/sigcache.cpp).
+//
+// These tests guard the collision-resistance and domain-separation properties
+// of the cache keys used for the range-proof and surjection-proof caches.
+// A cache entry is a *positive* verification result, so a key collision means
+// accepting a proof without ever verifying it. The keys are computed with
+// CHashWriter serialization, which length-prefixes every field, so two
+// distinct argument tuples must never produce the same cache entry, and the
+// two proof types must live in disjoint key spaces (domain separation).
+
+#include <script/sigcache.h>
+#include <test/util/setup_common.h>
+#include <uint256.h>
+
+#include <secp256k1_generator.h>
+
+#include <boost/test/unit_test.hpp>
+
+#include <vector>
+
+BOOST_FIXTURE_TEST_SUITE(sigcache_tests, BasicTestingSetup)
+
+// Two (proof, commitment) tuples whose concatenations would be byte-identical
+// under the OLD raw-CSHA256 scheme (proof=AB commitment=CD  vs  proof=ABC
+// commitment=D) must produce DIFFERENT cache entries under the new
+// length-prefixing scheme. This is the core collision-resistance property.
+BOOST_AUTO_TEST_CASE(rangeproof_entry_field_boundary)
+{
+    std::vector<unsigned char> proof_a   = {0xAA, 0xBB};
+    std::vector<unsigned char> commit_a  = {0xCC, 0xDD};
+    std::vector<unsigned char> asset_a   = {0x11};
+
+    std::vector<unsigned char> proof_b   = {0xAA, 0xBB, 0xCC};
+    std::vector<unsigned char> commit_b  = {0xDD};
+    std::vector<unsigned char> asset_b   = {0x11};
+
+    // Concatenations are identical: AA BB CC DD 11 == AA BB CC DD 11.
+    // Under the old raw-Write scheme these collided; they must not now.
+    CScript script;
+
+    uint256 entry_a, entry_b;
+    TestComputeEntryRangeProof(entry_a, proof_a, commit_a, asset_a, script);
+    TestComputeEntryRangeProof(entry_b, proof_b, commit_b, asset_b, script);
+
+    BOOST_CHECK(entry_a != entry_b);
+}
+
+// Same field-boundary property for the surjection-proof entry, varying the
+// proof vs commitment split with a fixed hash.
+BOOST_AUTO_TEST_CASE(surjectionproof_entry_field_boundary)
+{
+    uint256 hash = uint256S("0x1234");
+
+    std::vector<unsigned char> proof_a  = {0x01, 0x02};
+    std::vector<unsigned char> commit_a = {0x03, 0x04};
+
+    std::vector<unsigned char> proof_b  = {0x01, 0x02, 0x03};
+    std::vector<unsigned char> commit_b = {0x04};
+
+    std::vector<secp256k1_generator> vTags; // empty tags — same in both cases
+
+    uint256 entry_a, entry_b;
+    TestComputeEntrySurjectionProof(entry_a, hash, proof_a, commit_a, vTags);
+    TestComputeEntrySurjectionProof(entry_b, hash, proof_b, commit_b, vTags);
+
+    BOOST_CHECK(entry_a != entry_b);
+}
+
+// The scriptPubKey is variable-length and part of the range-proof key. Two
+// calls differing only in the script must produce different entries (an
+// attacker must not be able to replay a cached proof against a different
+// output script).
+BOOST_AUTO_TEST_CASE(rangeproof_entry_script_sensitivity)
+{
+    std::vector<unsigned char> proof  = {0x01, 0x02, 0x03};
+    std::vector<unsigned char> commit = {0x04, 0x05};
+    std::vector<unsigned char> asset  = {0x06};
+
+    CScript script_a;
+    script_a << OP_TRUE;
+    CScript script_b;
+    script_b << OP_FALSE;
+
+    uint256 entry_a, entry_b;
+    TestComputeEntryRangeProof(entry_a, proof, commit, asset, script_a);
+    TestComputeEntryRangeProof(entry_b, proof, commit, asset, script_b);
+
+    BOOST_CHECK(entry_a != entry_b);
+}
+
+// Domain separation: a range-proof tuple and a surjection-proof tuple must
+// never share a cache entry even when their byte content is arranged to look
+// similar. The two caches use distinct salted midstates ('r' vs 's'), so the
+// same logical content must hash differently across the two domains.
+BOOST_AUTO_TEST_CASE(proof_caches_domain_separation)
+{
+    uint256 hash = uint256S("0xabcd");
+    std::vector<unsigned char> proof  = {0x01, 0x02, 0x03};
+    std::vector<unsigned char> commit = {0x04, 0x05, 0x06};
+    std::vector<unsigned char> asset  = {0x07, 0x08};
+    CScript script;
+    std::vector<secp256k1_generator> vTags;
+
+    uint256 range_entry, surj_entry;
+    TestComputeEntryRangeProof(range_entry, proof, commit, asset, script);
+    TestComputeEntrySurjectionProof(surj_entry, hash, proof, commit, vTags);
+
+    // Different domains must not collide with each other's entries.
+    BOOST_CHECK(range_entry != surj_entry);
+}
+
+// Determinism: the same tuple must always produce the same entry within a
+// process (the salt is fixed per-process), which is what makes the cache
+// usable at all.
+BOOST_AUTO_TEST_CASE(entries_are_deterministic)
+{
+    std::vector<unsigned char> proof  = {0xde, 0xad};
+    std::vector<unsigned char> commit = {0xbe, 0xef};
+    std::vector<unsigned char> asset  = {0x00};
+    CScript script;
+    script << OP_RETURN;
+
+    uint256 e1, e2;
+    TestComputeEntryRangeProof(e1, proof, commit, asset, script);
+    TestComputeEntryRangeProof(e2, proof, commit, asset, script);
+    BOOST_CHECK(e1 == e2);
+
+    uint256 hash = uint256S("0x99");
+    std::vector<secp256k1_generator> vTags;
+    uint256 s1, s2;
+    TestComputeEntrySurjectionProof(s1, hash, proof, commit, vTags);
+    TestComputeEntrySurjectionProof(s2, hash, proof, commit, vTags);
+    BOOST_CHECK(s1 == s2);
+}
+
+// vTags sensitivity: two surjection-proof calls that differ only in vTags
+// must produce different cache entries (otherwise an attacker could cause
+// a cache hit for a proof verified with different input tags).
+BOOST_AUTO_TEST_CASE(surjectionproof_entry_vtags_sensitivity)
+{
+    uint256 hash = uint256S("0xdeadbeef");
+    std::vector<unsigned char> proof  = {0x01, 0x02};
+    std::vector<unsigned char> commit = {0x03, 0x04};
+
+    secp256k1_generator gen_a, gen_b;
+    // Fill with distinct byte patterns.
+    memset(gen_a.data, 0xAA, sizeof(gen_a.data));
+    memset(gen_b.data, 0xBB, sizeof(gen_b.data));
+
+    std::vector<secp256k1_generator> vTags_a = {gen_a};
+    std::vector<secp256k1_generator> vTags_b = {gen_b};
+
+    uint256 entry_a, entry_b;
+    TestComputeEntrySurjectionProof(entry_a, hash, proof, commit, vTags_a);
+    TestComputeEntrySurjectionProof(entry_b, hash, proof, commit, vTags_b);
+
+    BOOST_CHECK(entry_a != entry_b);
+}
+
+BOOST_AUTO_TEST_SUITE_END()

================================================================================
Why the second patch closes it
================================================================================

With SER_GETHASH every field is written as a CompactSize length followed by its bytes, so the encoding of a
tuple is injective: no two distinct (proof, commitment, asset_commitment, scriptPubKey) tuples can produce
the same preimage, whatever the lengths are. The per-type domain separators ('r' for rangeproofs, 's' for
surjection proofs) are kept in the salted midstate, so a rangeproof entry can never be read as a surjection
proof entry. Adding a length prefix to all four fields - including the two that are 33 bytes today - means
the key stays correct if a field's length ever becomes variable, or if validation of an internal length
prefix ever moves. -norangeproofcache is the escape hatch: with the cache disabled, no cached verdict can
exist, so the replay class of bug cannot be expressed at all. Blockstream used exactly that mode to re-validate
the chain during recovery and to prove that no inflation from Bug A or Bug B survives on the repaired chain.
