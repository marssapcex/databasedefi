THORChain — the fix

There is no public patch from THORChain for this class of bug. The network shipped v3.18.1 as a stopgap two days
after the incident and v3.19.1 as the version every validator had to be on before signing resumed, and those
releases are in `thornode` / `go-tss` (GitLab), not reproduced here. What is public, and what the incident report
points at, is the upstream library work that closes the three weaknesses — binance-chain/tss-lib v2.0.0
(2023-08-10) and v3.0.0 (2024), shipped long before THORChain's fork was updated, or in some paths ever.

The one-line summary of the fix, from the library's own security history: a peer must prove its modulus is a
product of two primes of the right shape, the MtA masks must be large enough to blind what they hide, and the
verifier must tie both halves of a proof to the same statement. None of the three was true in v1.3.5.

  commit 3d95e54c2c9e26211ec0599f90772e8eb260c62b  ·  2023-08-10  ·  PR #252
  "ECDSA protocol security updates" — released as v2.0.0

================================================================================
1. crypto/mta/proofs.go — widen the masks, bound both halves, tie the proof to NTilde.
   This is the complete diff of the file in that commit, unmodified.
================================================================================

commit 3d95e54c2c9e26211ec0599f90772e8eb260c62b
Author: ycen <44356973+yycen@users.noreply.github.com>
Date:   Thu Aug 10 21:39:19 2023 +0800

    ECDSA protocol security updates (#252)
    
    * ECDSA protocol security updates
    
    * Update proofs.go
    
    * Limit y in Mta in range and prove
    
    * Add checks in proofFac
    
    * Add checks in MtA
    
    * Remove unnecessary assignments
    
    * Update unbiased reject sample
    
    * Make compatible for old parties with no facProof
    
    * Revert "Make compatible for old parties with no facProof"
    
    This reverts commit 4c9fa888180256f77380b4b49eebaa403dd783df.
    
    * Revised compatible for old parties with no facProof
    
    * Update facProof condition test
    
    * Allow empty proofFac, roll back rejectSample for compatibility
    
    ---------
    
    Co-authored-by: Wan Ziyi <40668033+Derrick-Wan@users.noreply.github.com>

diff --git a/crypto/mta/proofs.go b/crypto/mta/proofs.go
index 1656e49..822085d 100644
--- a/crypto/mta/proofs.go
+++ b/crypto/mta/proofs.go
@@ -45,6 +45,8 @@ func ProveBobWC(ec elliptic.Curve, pk *paillier.PublicKey, NTilde, h1, h2, c1, c
 	q := ec.Params().N
 	q3 := new(big.Int).Mul(q, q)
 	q3 = new(big.Int).Mul(q, q3)
+	q7 := new(big.Int).Mul(q3, q3)
+	q7 = new(big.Int).Mul(q7, q)
 	qNTilde := new(big.Int).Mul(q, NTilde)
 	q3NTilde := new(big.Int).Mul(q3, NTilde)
 
@@ -55,14 +57,15 @@ func ProveBobWC(ec elliptic.Curve, pk *paillier.PublicKey, NTilde, h1, h2, c1, c
 	// 2.
 	rho := common.GetRandomPositiveInt(qNTilde)
 	sigma := common.GetRandomPositiveInt(qNTilde)
-	tau := common.GetRandomPositiveInt(qNTilde)
+	tau := common.GetRandomPositiveInt(q3NTilde)
 
 	// 3.
 	rhoPrm := common.GetRandomPositiveInt(q3NTilde)
 
 	// 4.
 	beta := common.GetRandomPositiveRelativelyPrimeInt(pk.N)
-	gamma := common.GetRandomPositiveRelativelyPrimeInt(pk.N)
+
+	gamma := common.GetRandomPositiveInt(q7)
 
 	// 5.
 	u := crypto.NewECPointNoCurveCheck(ec, zero, zero) // initialization suppresses an IDE warning
@@ -191,8 +194,44 @@ func (pf *ProofBobWC) Verify(ec elliptic.Curve, pk *paillier.PublicKey, NTilde,
 	}
 
 	q := ec.Params().N
-	q3 := new(big.Int).Mul(q, q)
-	q3 = new(big.Int).Mul(q, q3)
+	q3 := new(big.Int).Mul(q, q)   // q^2
+	q3 = new(big.Int).Mul(q, q3)   // q^3
+	q7 := new(big.Int).Mul(q3, q3) // q^6
+	q7 = new(big.Int).Mul(q7, q)   // q^7
+
+	if !common.IsInInterval(pf.Z, NTilde) {
+		return false
+	}
+	if !common.IsInInterval(pf.ZPrm, NTilde) {
+		return false
+	}
+	if !common.IsInInterval(pf.T, NTilde) {
+		return false
+	}
+	if !common.IsInInterval(pf.V, pk.NSquare()) {
+		return false
+	}
+	if !common.IsInInterval(pf.W, NTilde) {
+		return false
+	}
+	if !common.IsInInterval(pf.S, pk.N) {
+		return false
+	}
+	if new(big.Int).GCD(nil, nil, pf.Z, NTilde).Cmp(one) != 0 {
+		return false
+	}
+	if new(big.Int).GCD(nil, nil, pf.ZPrm, NTilde).Cmp(one) != 0 {
+		return false
+	}
+	if new(big.Int).GCD(nil, nil, pf.T, NTilde).Cmp(one) != 0 {
+		return false
+	}
+	if new(big.Int).GCD(nil, nil, pf.V, pk.NSquare()).Cmp(one) != 0 {
+		return false
+	}
+	if new(big.Int).GCD(nil, nil, pf.W, NTilde).Cmp(one) != 0 {
+		return false
+	}
 
 	gcd := big.NewInt(0)
 	if pf.S.Cmp(zero) == 0 {
@@ -212,6 +251,9 @@ func (pf *ProofBobWC) Verify(ec elliptic.Curve, pk *paillier.PublicKey, NTilde,
 	if pf.S1.Cmp(q3) > 0 {
 		return false
 	}
+	if pf.T1.Cmp(q7) > 0 {
+		return false
+	}
 
 	// 1-2. e'
 	var e *big.Int

================================================================================
2. crypto/facproof/proof.go — the factor proof, added by the same commit: a party proves that its NTilde is a
   product of two primes of the expected size, which is what v1.3.5 never asked for. Verifier, verbatim.
================================================================================

func (pf *ProofFac) Verify(Session []byte, ec elliptic.Curve, N0, NCap, s, t *big.Int) bool {
	if pf == nil || !pf.ValidateBasic() || ec == nil || N0 == nil || NCap == nil || s == nil || t == nil {
		return false
	}
	if N0.Sign() != 1 {
		return false
	}

	q := ec.Params().N
	q3 := new(big.Int).Mul(q, q)
	q3 = new(big.Int).Mul(q, q3)
	sqrtN0 := new(big.Int).Sqrt(N0)
	q3SqrtN0 := new(big.Int).Mul(q3, sqrtN0)

	// Fig 28. Range Check
	if !common.IsInInterval(pf.Z1, q3SqrtN0) {
		return false
	}

	if !common.IsInInterval(pf.Z2, q3SqrtN0) {
		return false
	}

	var e *big.Int
	{
		eHash := common.SHA512_256i_TAGGED(Session, N0, NCap, s, t, pf.P, pf.Q, pf.A, pf.B, pf.T, pf.Sigma)
		e = common.RejectionSample(q, eHash)
	}

	// Fig 28. Equality Check
	modNCap := common.ModInt(NCap)
	{
		LHS := modNCap.Mul(modNCap.Exp(s, pf.Z1), modNCap.Exp(t, pf.W1))
		RHS := modNCap.Mul(pf.A, modNCap.Exp(pf.P, e))

		if LHS.Cmp(RHS) != 0 {
			return false
		}
	}

	{
		LHS := modNCap.Mul(modNCap.Exp(s, pf.Z2), modNCap.Exp(t, pf.W2))
		RHS := modNCap.Mul(pf.B, modNCap.Exp(pf.Q, e))

		if LHS.Cmp(RHS) != 0 {
			return false
		}
	}

	{
		R := modNCap.Mul(modNCap.Exp(s, N0), modNCap.Exp(t, pf.Sigma))
		LHS := modNCap.Mul(modNCap.Exp(pf.Q, pf.Z1), modNCap.Exp(t, pf.V))
		RHS := modNCap.Mul(pf.T, modNCap.Exp(R, e))

		if LHS.Cmp(RHS) != 0 {
			return false
		}
	}

	return true
}

================================================================================
3. ecdsa/keygen/round_2.go — where the factor proof is produced, next to the share that carries it. Note
   `NoProofFac()`: the fix shipped with a compatibility switch that lets a party skip the proof, which is the
   same shape of mistake as the zero-tolerance default in the GoonFi case — a security check that can be switched
   off by configuration is a check that will be off in production.
================================================================================


	// 5. p2p send share ij to Pj
	shares := round.temp.shares
	ContextI := append(round.temp.ssid, big.NewInt(int64(i)).Bytes()...)
	for j, Pj := range round.Parties().IDs() {

		facProof := &facproof.ProofFac{P: zero, Q: zero, A: zero, B: zero, T: zero, Sigma: zero,
			Z1: zero, Z2: zero, W1: zero, W2: zero, V: zero}
		if !round.Params().NoProofFac() {
			var err error
			facProof, err = facproof.NewProof(ContextI, round.EC(), round.save.PaillierSK.N, round.save.NTildej[j],
				round.save.H1j[j], round.save.H2j[j], round.save.PaillierSK.P, round.save.PaillierSK.Q)
			if err != nil {
				return round.WrapError(err, round.PartyID())
			}

		}
		r2msg1 := NewKGRound2Message1(Pj, round.PartyID(), shares[j], facProof)

================================================================================
4. What came after, and what it says about the deploy gap
================================================================================

  v3.0.0 (2024) added the range-proof checks of commit 5d01446 (PR #289) and the ModProof checker of PR #323.
  Upstream then continued in 2026: c487b67 "make Paillier/NTilde ModProof mandatory; remove NoProofMod
  (SRC-2026-926)", 5946f07 "prove NTilde structure during keygen (SRC-2026-754)" and d3e8502 "harden
  paillier.Proof.Verify against prime-pkN Fermat bypass" — i.e. the same three defects were still being closed
  upstream a year after they cost THORChain ~$10.7M. THORChain's own remediation went further than a version
  bump: rotate every vault (KeyVerify over each node's keyshare), retire the legacy vaults, and plan the exit from
  GG20 to DKLS, which does not rely on Paillier at all.

  The lesson is not "upgrade the library". It is that a permissionless threshold-signing set has to assume one
  member is hostile *at key generation*, and that a proof nobody verifies — or verifies with a 13-iteration test
  that only divides by primes under 1000 — is not a proof. The three fixes together are small; the fact that they
  waited two years to be adopted is the incident.
