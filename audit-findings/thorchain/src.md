THORChain — vulnerable code, verbatim

Provenance. THORChain's vaults are signed with GG20 through its own fork of binance-chain/tss-lib
(`gitlab.com/thorchain/tss/tss-lib`, pinned at v0.1.6). That fork is not mirrored on GitHub and the pinned version
predates every security fix described below, so the code quoted here is the upstream tag it derives from —
**binance-chain/tss-lib v1.3.5**, the last release before the v2.0.0 security update of 2023-08-10 (commit
3d95e54, PR #252 "ECDSA protocol security updates"). Nothing is paraphrased; the excerpts are unmodified.

  https://github.com/bnb-chain/tss-lib  ·  tag v1.3.5
    crypto/mta/proofs.go            §1 ProveBobWC: the blinding values, sampled from the wrong ranges
    crypto/mta/proofs.go            §2 ProofBobWC.Verify: the bounds that exist, and the ones that do not
    ecdsa/keygen/round_2.go         §3 a peer's Paillier N and NTilde are accepted on bit length alone
    crypto/paillier/paillier.go     §4 the only structure test a peer's modulus must pass
    ecdsa/keygen/round_3.go         §5 where that test is produced
    ecdsa/keygen/round_4.go         §6 where it is checked — and where a malformed modulus gets in

================================================================================
1. crypto/mta/proofs.go — ProveBobWC. `tau` and `gamma` are the values that blind the MtA response so a peer
   cannot learn anything from it. In v1.3.5 `tau` is drawn from q·NTilde instead of q^3·NTilde, and `gamma` is
   drawn from NTilde-sized space (a random integer coprime to N) instead of q^7. A malicious verifier
   (here: the party *receiving* the response) learns a few bits of the responder's key share per signing round,
   because the masks are too small to hide the value they are supposed to hide.
================================================================================

func ProveBobWC(ec elliptic.Curve, pk *paillier.PublicKey, NTilde, h1, h2, c1, c2, x, y, r *big.Int, X *crypto.ECPoint) (*ProofBobWC, error) {
	if pk == nil || NTilde == nil || h1 == nil || h2 == nil || c1 == nil || c2 == nil || x == nil || y == nil || r == nil {
		return nil, errors.New("ProveBob() received a nil argument")
	}

	NSquared := pk.NSquare()

	q := ec.Params().N
	q3 := new(big.Int).Mul(q, q)
	q3 = new(big.Int).Mul(q, q3)
	qNTilde := new(big.Int).Mul(q, NTilde)
	q3NTilde := new(big.Int).Mul(q3, NTilde)

	// steps are numbered as shown in Fig. 10, but diverge slightly for Fig. 11
	// 1.
	alpha := common.GetRandomPositiveInt(q3)

	// 2.
	rho := common.GetRandomPositiveInt(qNTilde)
	sigma := common.GetRandomPositiveInt(qNTilde)
	tau := common.GetRandomPositiveInt(qNTilde)

	// 3.
	rhoPrm := common.GetRandomPositiveInt(q3NTilde)

	// 4.
	beta := common.GetRandomPositiveRelativelyPrimeInt(pk.N)
	gamma := common.GetRandomPositiveRelativelyPrimeInt(pk.N)

	// 5.
	u := crypto.NewECPointNoCurveCheck(ec, zero, zero) // initialization suppresses an IDE warning
	if X != nil {
		u = crypto.ScalarBaseMult(ec, alpha)
	}

	// 6.
	modNTilde := common.ModInt(NTilde)
	z := modNTilde.Exp(h1, x)
	z = modNTilde.Mul(z, modNTilde.Exp(h2, rho))

	// 7.
	zPrm := modNTilde.Exp(h1, alpha)
	zPrm = modNTilde.Mul(zPrm, modNTilde.Exp(h2, rhoPrm))

================================================================================
2. crypto/mta/proofs.go — ProofBobWC.Verify. The checks that exist are on S and V only: non-zero and coprime to
   N. S1 is bounded by q^3, but T1 — the other half of the response — is never bounded at all, and none of Z,
   ZPrm, T, W, U get the interval and coprimality checks that tie the two halves of the proof together. A
   prover may therefore land T1 outside any legitimate range and still pass.
================================================================================

func (pf *ProofBobWC) Verify(ec elliptic.Curve, pk *paillier.PublicKey, NTilde, h1, h2, c1, c2 *big.Int, X *crypto.ECPoint) bool {
	if pk == nil || NTilde == nil || h1 == nil || h2 == nil || c1 == nil || c2 == nil {
		return false
	}

	q := ec.Params().N
	q3 := new(big.Int).Mul(q, q)
	q3 = new(big.Int).Mul(q, q3)

	gcd := big.NewInt(0)
	if pf.S.Cmp(zero) == 0 {
		return false
	}
	if gcd.GCD(nil, nil, pf.S, pk.N).Cmp(one) != 0 {
		return false
	}
	if pf.V.Cmp(zero) == 0 {
		return false
	}
	if gcd.GCD(nil, nil, pf.V, pk.N).Cmp(one) != 0 {
		return false
	}

	// 3.
	if pf.S1.Cmp(q3) > 0 {
		return false
	}

	// 1-2. e'

================================================================================
3. ecdsa/keygen/round_2.go — the round that receives every peer's Paillier public key N and NTilde. The only
   test on either modulus is `BitLen() != paillierBitsLen`; the DLN proofs that follow prove statements about
   h1/h2 inside NTilde's group, not that NTilde is a product of two primes. A modulus of the right size built
   from many small primes passes this round unchanged.
================================================================================

	h1H2Map := make(map[string]struct{}, len(round.temp.kgRound1Messages)*2)
	dlnProof1FailCulprits := make([]*tss.PartyID, len(round.temp.kgRound1Messages))
	dlnProof2FailCulprits := make([]*tss.PartyID, len(round.temp.kgRound1Messages))
	wg := new(sync.WaitGroup)
	for j, msg := range round.temp.kgRound1Messages {
		r1msg := msg.Content().(*KGRound1Message)
		H1j, H2j, NTildej, paillierPKj :=
			r1msg.UnmarshalH1(),
			r1msg.UnmarshalH2(),
			r1msg.UnmarshalNTilde(),
			r1msg.UnmarshalPaillierPK()
		if paillierPKj.N.BitLen() != paillierBitsLen {
			return round.WrapError(errors.New("got paillier modulus with insufficient bits for this party"), msg.GetFrom())
		}
		if H1j.Cmp(H2j) == 0 {
			return round.WrapError(errors.New("h1j and h2j were equal for this party"), msg.GetFrom())
		}
		if NTildej.BitLen() != paillierBitsLen {
			return round.WrapError(errors.New("got NTildej with insufficient bits for this party"), msg.GetFrom())
		}
		h1JHex, h2JHex := hex.EncodeToString(H1j.Bytes()), hex.EncodeToString(H2j.Bytes())
		if _, found := h1H2Map[h1JHex]; found {
			return round.WrapError(errors.New("this h1j was already used by another party"), msg.GetFrom())
		}
		if _, found := h1H2Map[h2JHex]; found {
			return round.WrapError(errors.New("this h2j was already used by another party"), msg.GetFrom())
		}

================================================================================
4. crypto/paillier/paillier.go — the quasi-safe-prime product proof (Gennaro-Micciancio-Rabin, CCS'98) that the
   key owner publishes and every other party verifies in round 4. The verifier's only structural test is trial
   division by the primes below 1000 (`verifyPrimesUntil = 1000`), and the arithmetic check
   `pf[i]^N mod N == x_i` is a Fermat identity that holds for any prime N. A modulus whose factors are all
   larger than 1000 — the multi-prime construction the incident report describes — passes every test here.
================================================================================

func (privateKey *PrivateKey) Proof(k *big.Int, ecdsaPub *crypto2.ECPoint) Proof {
	var pi Proof
	iters := ProofIters
	xs := GenerateXs(iters, k, privateKey.N, ecdsaPub)
	for i := 0; i < iters; i++ {
		M := new(big.Int).ModInverse(privateKey.N, privateKey.PhiN)
		pi[i] = new(big.Int).Exp(xs[i], M, privateKey.N)
	}
	return pi
}

func (pf Proof) Verify(pkN, k *big.Int, ecdsaPub *crypto2.ECPoint) (bool, error) {
	iters := ProofIters
	pch, xch := make(chan bool, 1), make(chan []*big.Int, 1) // buffered to allow early exit
	prms := primes.Until(verifyPrimesUntil).List()           // uses cache primed in init()
	go func(ch chan<- bool) {
		for _, prm := range prms {
			// If prm divides N then Return 0
			if new(big.Int).Mod(pkN, big.NewInt(prm)).Cmp(zero) == 0 {
				ch <- false // is divisible
				return
			}
		}
		ch <- true
	}(pch)
	go func(ch chan<- []*big.Int) {
		ch <- GenerateXs(iters, k, pkN, ecdsaPub)
	}(xch)
	for j := 0; j < 2; j++ {
		select {
		case ok := <-pch:
			if !ok {
				return false, nil
			}
		case xs := <-xch:
			if len(xs) != iters {
				return false, fmt.Errorf("paillier proof verify: expected %d xs but got %d", iters, len(xs))
			}
			for i, xi := range xs {
				xiModN := new(big.Int).Mod(xi, pkN)
				yiExpN := new(big.Int).Exp(pf[i], pkN, pkN)
				if xiModN.Cmp(yiExpN) != 0 {
					return false, nil
				}
			}
		}
	}
	return true, nil
}

================================================================================
5-6. ecdsa/keygen/round_3.go (produces the proof) and round_4.go (verifies it) — the complete extent of modulus
     validation in key generation.
================================================================================

	// BROADCAST paillier proof for Pi
	ki := round.PartyID().KeyInt()
	proof := round.save.PaillierSK.Proof(ki, ecdsaPubKey)
	r3msg := NewKGRound3Message(round.PartyID(), proof)
	round.temp.kgRound3Messages[PIdx] = r3msg
	round.out <- r3msg
	return nil
}

		r3msg := msg.Content().(*KGRound3Message)
		go func(prf paillier.Proof, j int, ch chan<- bool) {
			ppk := round.save.PaillierPKs[j]
			ok, err := prf.Verify(ppk.N, PIDs[j], ecdsaPub)
			if err != nil {
				common.Logger.Error(round.WrapError(err, Ps[j]).Error())
				ch <- false
				return
			}
			ch <- ok
		}(r3msg.UnmarshalProofInts(), j, chs[j])
	}

	// consume unbuffered channels (end the goroutines)
	for j, ch := range chs {

================================================================================
7. The defect in one paragraph
================================================================================

  Nothing in this key-generation protocol asks a party to prove that its modulus is a product of two primes of
  the advertised size — only that it is the right number of bits (§3), that its h1/h2 live in the right subgroup
  (§3), and that it passes a 13-iteration product proof whose only structural test is trial division by primes
  under 1000 (§4). A party is free to build N and NTilde from many small primes instead of two large ones. Once a
  smooth modulus is inside the vault's key material, the MtA range proof is the leak: its masks are drawn from
  ranges too small to blind the response (§1), and the verifier does not tie the two halves of the proof to each
  other or to NTilde's structure (§2), so each deliberately failed signing round hands the attacker a few more
  bits of a co-signer's share. Repeat, and the vault key is reconstructed.
