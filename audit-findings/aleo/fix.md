Aleo / snarkVM — bản vá (fix, nguyên văn)

commit : d8cd2684a5ce9bdcdb40be6cc05e004cbf0cbc1a  "Update sponge usage"  (2026-05-01)
parent : 51dca64857c08d33489b3255e3c908cde82651a6
file   : algorithms/src/polycommit/sonic_pc/mod.rs   (+22 −12)
url    : https://github.com/ProvableHQ/snarkVM/commit/d8cd2684a5ce9bdcdb40be6cc05e004cbf0cbc1a

Ý nghĩa: absorb witness của từng query group vào sponge TRƯỚC khi bóp randomizer, ở cả prover
(batch_open) và verifier (batch_check). Cách làm: clone sponge -> absorb proof[0..=i] -> bóp
randomizer từ bản clone; đồng thời vẫn bóp một giá trị từ sponge gốc để giữ nguyên số vòng squeeze.

================================================================================
diff --git a/algorithms/src/polycommit/sonic_pc/mod.rs b/algorithms/src/polycommit/sonic_pc/mod.rs
index 251ae6b4f3..3fd0375e1b 100644
--- a/algorithms/src/polycommit/sonic_pc/mod.rs
+++ b/algorithms/src/polycommit/sonic_pc/mod.rs
@@ -317,7 +317,7 @@ impl<E: PairingEngine, S: AlgebraicSponge<E::Fq, 2>> SonicKZG10<E, S> {
             labels.1.insert(label);
         }
 
-        let mut pool = snarkvm_utilities::ExecutionPool::<_>::with_capacity(query_to_labels_map.len());
+        let mut proofs = Vec::new();
         for (_point_name, (&query, labels)) in query_to_labels_map.into_iter() {
             let mut query_polys = Vec::with_capacity(labels.len());
             let mut query_rands = Vec::with_capacity(labels.len());
@@ -331,19 +331,22 @@ impl<E: PairingEngine, S: AlgebraicSponge<E::Fq, 2>> SonicKZG10<E, S> {
             }
             let (polynomial, rand) =
                 Self::combine_for_open(universal_prover, ck, query_polys.into_iter(), query_rands.into_iter(), fs_rng)?;
-            let _randomizer = fs_rng.squeeze_short_nonnative_field_element::<E::Fr>();
 
-            pool.add_job(move || {
-                let proof_time = start_timer!(|| "Creating proof");
-                let proof = kzg10::KZG10::open(&ck.powers(), &polynomial, query, &rand);
-                end_timer!(proof_time);
-                proof
-            });
+            let proof_time = start_timer!(|| "Creating proof");
+            let proof = kzg10::KZG10::open(&ck.powers(), &polynomial, query, &rand)?;
+            end_timer!(proof_time);
+            proofs.push(proof);
+            let mut sponge_copy = fs_rng.clone();
+            for proof in &proofs {
+                proof.absorb_into_sponge(&mut sponge_copy);
+            }
+            let _ = fs_rng.squeeze_short_nonnative_field_element::<E::Fr>();
+            let _randomizer = sponge_copy.squeeze_short_nonnative_field_element::<E::Fr>();
         }
-        let batch_proof = pool.execute_all().into_iter().collect::<Result<_, _>>().map(BatchProof).map_err(Into::into);
+        let batch_proof = BatchProof(proofs);
         end_timer!(open_time);
 
-        batch_proof
+        Ok(batch_proof)
     }
 
     pub fn batch_check<'a>(
@@ -379,7 +382,7 @@ impl<E: PairingEngine, S: AlgebraicSponge<E::Fq, 2>> SonicKZG10<E, S> {
         let mut combined_adjusted_witness = E::G1Projective::zero();
 
         ensure!(query_to_labels_map.len() == proof.0.len());
-        for ((_query_name, (query, labels)), p) in query_to_labels_map.into_iter().zip_eq(&proof.0) {
+        for (i, ((_query_name, (query, labels)), p)) in query_to_labels_map.into_iter().zip_eq(&proof.0).enumerate() {
             let mut comms_to_combine: Vec<&'_ LabeledCommitment<_>> = Vec::new();
             let mut values_to_combine = Vec::new();
             for label in labels.into_iter() {
@@ -407,7 +410,14 @@ impl<E: PairingEngine, S: AlgebraicSponge<E::Fq, 2>> SonicKZG10<E, S> {
                 fs_rng,
             )?;
 
-            randomizer = fs_rng.squeeze_short_nonnative_field_element::<E::Fr>();
+            let mut sponge_copy = fs_rng.clone();
+            for proof in &proof.0[..(i + 1)] {
+                proof.absorb_into_sponge(&mut sponge_copy);
+            }
+
+            let _ = fs_rng.squeeze_short_nonnative_field_element::<E::Fr>();
+
+            randomizer = sponge_copy.squeeze_short_nonnative_field_element::<E::Fr>();
         }
 
         let result = Self::check_elems(vk, combined_comms, combined_witness, combined_adjusted_witness);

================================================================================
Vì sao fix này đủ
================================================================================

Trước: rho_1..rho_k và xi_i,j được bóp từ sponge chỉ chứa commitment/evaluation công khai, chưa hề
chứa W_j. Prover biết hết các hệ số này trước khi chọn W_j, nên chỉ cần giải:

    target      = vk.g * combined_value - combined_commitment
    witness_0   = target * (r_0 * (z_0 - z_1))^-1
    witness_1   = -witness_0 * (r_0 / r_1)
    witness_2   = 0

Sau: W_j nằm trong sponge trước khi bóp rho_{j+1} và xi_{i,j+1}, nên prover không thể chọn witness
sau khi biết hệ số; witness sai sẽ làm lệch phương trình pairing tổng với xác suất overwhelming.
