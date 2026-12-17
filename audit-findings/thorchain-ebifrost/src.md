THORChain enshrined bifrost — the vulnerable code, with more of the path than the report shows

Provenance, and an important split. Two versions of these files matter and they are not the same file:

  AT REPORT TIME (2026-04-28) — the code the report cites, quoted from the report itself with its own
  file:line anchors. This is the *vulnerable* version.

  DEVELOP (fetched 2026-12-17) — the current branch, quoted verbatim from
  `gitlab.com/thorchain/thornode/-/raw/develop/...`. This is the *fixed* version for the signing path, and
  the *unchanged* version for the ABCI hooks. Where the two differ, both are shown and labelled.

Nothing here is reconstructed. Where a section is taken from the report, it is the report's text; where it is
taken from `develop`, it is the file as served today. The one thing this file adds beyond the report is the
surrounding code that makes the exploit's data flow legible: how the proposer's injected bytes are built
(`PrepareProposal`), how they are accepted without a finality check (`ProcessProposal`), and how the
attestation check is wired to a `signBz` that the vulnerable version computed from `Tx.Marshal()`.

================================================================================
§1  The signing scope — `common/common.go`
================================================================================

AT REPORT TIME, `common/common.go:18-21`, verbatim. This is the whole root cause in four lines: the
attestation signs the inner `Tx`, not the `ObservedTx` that carries the fields finality is read from.

    func (o *ObservedTx) GetSignablePayload() ([]byte, error) {
    	return o.Tx.Marshal()
    }

`develop` today has no `ObservedTx.GetSignablePayload()` at all — it has been replaced by
`GetSignablePayloadWithInbound(inbound bool)`, which marshals the whole wrapper and appends the
inbound/outbound bit. That replacement is the fix, and because its doc comment describes this exact attack in
prose, it is quoted in full in fix.md §1. The `NetworkFee`, `Solvency` and `ErrataTx` `GetSignablePayload`
methods in the same file are untouched — they were never the problem.

================================================================================
§2  What the signature does and does not cover — `common.proto`
================================================================================

AT REPORT TIME, `proto/thorchain/v1/common/common.proto:43-60` (signed) and `:85-100` (wrapper), verbatim:

    message Tx {
      string id = 1;
      string chain = 2;
      string from_address = 3;
      string to_address = 4;
      repeated Coin coins = 5;
      repeated Coin gas = 6;
      string memo = 7;
    }

    message ObservedTx {
      Tx tx = 1;
      Status status = 2;
      repeated string out_hashes = 3;
      int64 block_height = 4;
      repeated string signers = 5;
      string observed_pub_key = 6;
      int64 keysign_ms = 7;
      int64 finalise_height = 8;   // NOT SIGNED
      string aggregator = 9;
      string aggregator_target = 10;
      string aggregator_target_limit = 11;
    }

The report marks fields 4 and 8. Note for readers of the current tree: `ObservedTx` has since grown additional
fields — `xmr_tx_key`, `spent_output_refs`, `xmr_mined_height`, `sol_nonce`, per the `develop` sources — and
under the vulnerable signing scope **none of those were covered by the signature either**. They are not
separate bugs of a different kind; they are the same bug with more surface, and the fix's canonical
serialisation handles them explicitly (XMR metadata normalised, `keysign_ms` zeroed, inbound bit appended).

The one field that had to be *excluded* from the new signature is instructive: `keysign_ms` is per-observer
TSS timing telemetry, populated only by the broadcasting node, so signing it would make every honest
observer's bytes differ and quorum could never aggregate. That is why the fix is "sign the whole wrapper
minus telemetry, plus the direction bit" rather than "sign everything".

================================================================================
§3  The decision that reads the unsigned field — `common/type_observed_tx.go`
================================================================================

AT REPORT TIME, `common/type_observed_tx.go:85-87`, verbatim:

    func (m *ObservedTx) IsFinal() bool {
    	return m.FinaliseHeight == m.BlockHeight
    }

Two integers, both outside the signature, compared for equality. Every downstream consequence in this folder
— `HasFinalised`, the guard in `handleObservedTxInQuorum`, the whole "pending confirmation counting" delay —
is a function of this one line. `ObservedTx.Valid()` (also in this file) requires
`BlockHeight > 0` and `FinaliseHeight > 0` but not `FinaliseHeight >= BlockHeight`, and nothing requires the
two to agree with what an attestor observed; `Valid()` is a shape check, not a finality check.

================================================================================
§4  The ABCI hooks — `x/thorchain/keeper/abci/abci.go`
================================================================================

`PrepareProposal` is where injected transactions get into the block. `develop` today, verbatim — this is
also, in substance, the code the report attacks:

    func (h *ProposalHandler) PrepareProposal(ctx sdk.Context, req *abci.RequestPrepareProposal) (*abci.ResponsePrepareProposal, error) {
    	injectTxs, txBzLen := h.bifrost.ProposalInjectTxs(ctx, req.MaxTxBytes)

    	// Modify request for upstream handler with reduced max tx size
    	origMaxTxBytes := req.MaxTxBytes
    	req.MaxTxBytes -= txBzLen
    	...
    	resp, err := h.prepareProposalHandler(ctx, req)
    	if err != nil {
    		return nil, err
    	}

    	// Combine ebifrost inject txs with the ones selected by default handler, up to tx limit
    	combinedTxs := injectTxs
    	...
    	return &abci.ResponsePrepareProposal{Txs: combinedTxs}, nil
    }

`injectTxs` comes straight out of the bifrost's quorum cache, which is the callback the exploit edits ( §7 ).
The proposer is the only party that builds these bytes, and nothing re-derives them.

`ProcessProposal`, `develop` today, verbatim and — this is the point — still without any finality validation:

    func (h *ProposalHandler) ProcessProposal(ctx sdk.Context, req *abci.RequestProcessProposal) (*abci.ResponseProcessProposal, error) {
    	for _, bz := range req.Txs {
    		_, err := h.decoder(bz)
    		if err != nil {
    			return nil, err
    		}
    	}

    	return h.processProposalHandler(ctx, req)
    }

This matches the report's excerpt of `:103-112` line for line. The record should be read as follows: **the
shipped fix did not add a check here.** Validation of the wrapper lives in the signature (fix.md §1), so a
forged block still passes `ProcessProposal` — and is then rejected at message handling because the
attestations no longer verify against the mutated bytes. Anyone auditing this file expecting a
`FinaliseHeight` comparison will not find one, and should not conclude the bug is open.

================================================================================
§5  The attestation check — `x/thorchain/handler_quorum_helpers.go`
================================================================================

AT REPORT TIME, `:38-74`, verbatim as the report quotes it (omissions are the report's):

    func verifyQuorumAttestation(activeNodeAccounts NodeAccounts, signBz []byte, att *common.Attestation) (cosmos.AccAddress, error) {
    	// ...
    	pk := secp256k1.PubKey{Key: att.PubKey}
    	// ...
    	if !pk.VerifySignature(signBz, att.Signature) {
    		return nil, fmt.Errorf("failed to verify signature: %s", pk.String())
    	}
    	return cosmos.AccAddress(pk.Address()), nil
    }

`signBz` is the argument that makes the exploit work: the caller derives it from the message's own
`ObservedTx` via `GetSignablePayload()`, so the *proposer-supplied* wrapper is what the signature is checked
against — except the signature does not cover the wrapper, so the check passes on any edited metadata.

`develop` today, same function, verbatim excerpt — the shape is the same (verify `signBz` with the
attestation's pubkey, require the signer to be an active node, then hand back its address), with telemetry and
a parallel pre-verification fast path added around it. The relevant part for this bug is that `signBz` is
still an argument — what changed is how the caller builds it:

    func verifyQuorumAttestation(activeNodeAccounts NodeAccounts, signBz []byte, att *common.Attestation, sigs attestationSigs) (cosmos.AccAddress, error) {
    	if att == nil { ... return nil, fmt.Errorf("attestation is nil") }
    	if len(att.PubKey) == 0 { ... return nil, fmt.Errorf("pubkey is empty") }
    	if len(att.Signature) == 0 { ... return nil, fmt.Errorf("signature is empty") }

    	pk := secp256k1.PubKey{Key: att.PubKey}

    	bech32Pub, err := attestationBech32Pub(att.PubKey)
    	if err != nil { ... return nil, fmt.Errorf("fail to get bech32 pub key: %w", err) }

    	// check if the signer is an active node account
    	found := false
    	for _, validator := range activeNodeAccounts {
    		if bech32Pub == validator.PubKeySet.Secp256k1.String() {
    			found = true
    			break
    		}
    	}
    	if found {
    		rememberAttestationBech32Pub(att.PubKey, bech32Pub)
    	} else {
    		... return nil, fmt.Errorf("signer is not an active node account: %s", pk.String())
    	}

    	verified, ok := sigs[att]
    	if !ok {
    		verified = common.VerifyAttestationSignature(att.PubKey, att.Signature, signBz)
    	}
    	if !veri...

(the excerpt ends inside the failure branch; the function returns the signer's `cosmos.AccAddress` on
success, as before)

The `deduplicateAttestations` helper in the same file is worth naming because it is a *different* proposer
attack that was also closed: a malicious proposer could otherwise "include thousands of duplicate
attestations to cause excessive signature verification and KV store operations". Same threat model — the
proposer controls the contents of the injected message — different denial-of-service consequence.

================================================================================
§6  Where the forged finality lands — `types/type_observed_tx.go` and
    `handler_observed_tx_helpers.go`
================================================================================

AT REPORT TIME, `x/thorchain/types/type_observed_tx.go:146-152`, verbatim:

    func (m *ObservedTxVoter) HasFinalised(nodeAccounts NodeAccounts) bool {
    	finalTx := m.GetTx(nodeAccounts)
    	if finalTx.IsEmpty() {
    		return false
    	}
    	return finalTx.IsFinal()
    }

`GetTx` returns the voted-on observation if it already carries enough attestations from active nodes;
`IsFinal()` then reads `FinaliseHeight == BlockHeight` — which the proposer set. The voter never cross-checks
the heights against the attestors' own observations, because the attestors' signatures never contained them.

AT REPORT TIME, `x/thorchain/handler_observed_tx_helpers.go:205-251`, verbatim excerpt — the guard that is
skipped:

    hasFinalised := voter.HasFinalised(activeNodeAccounts)

    // ...

    if !hasFinalised {
    	ctx.Logger().Info("transaction pending confirmation counting", "hash", voter.TxID)
    	return nil
    }

With `hasFinalised == true`, execution falls through to `processOneTxIn`, which parses the memo and dispatches
to the swap / add-liquidity / etc. handler — i.e. the inbound is executed against the pool at the moment the
block is processed, with no source-chain confirmation behind it.

================================================================================
§7  The injection callback — `x/thorchain/ebifrost/ebifrost.go`
================================================================================

AT REPORT TIME, `:650-684`, verbatim as the report quotes it, with the report's own inline comments kept
because they are the clearest statement of the trust boundary:

    func (b *EnshrinedBifrost) ProposalInjectTxs(ctx sdk.Context, maxTxBytes int64) ([][]byte, int64) {
    	// ...
    	txBzs := b.quorumTxCache.ProcessForProposal(
    		func(tx *common.QuorumTx) (sdk.Msg, error) {
    			// The proposer has full control over this callback.
    			// tx.ObsTx.FinaliseHeight and tx.ObsTx.BlockHeight are mutable
    			// and not covered by any attestation signature.
    			return types.NewMsgObservedTxQuorum(tx, ebifrostSignerAcc), nil
    		},
    		// ...
    	)
    	// ...
    }

`tx` is a pointer into the quorum cache — the cache built from gossiped attestations. Mutating
`tx.ObsTx.FinaliseHeight` before constructing the message is a two-word write, and it is the entire exploit.
The harness in poc.md does exactly that, gated behind an environment variable so that one node in a
four-validator mocknet runs the modified path and three run the honest one.

================================================================================
§8  The data flow, end to end
================================================================================

Compressing §1-§7 into the sequence an auditor needs to hold in their head:

  bifrost observes external tx
      -> builds ObservedTx{ Tx, BlockHeight: h, FinaliseHeight: h + confirmations }
      -> signs  sha/sign( Tx.Marshal() )                       <- §1: only the inner Tx
      -> gossips Attestation over P2P
  other validators do the same, independently, with their own FinaliseHeight

  proposer (may be the attacker)
      -> ProposalInjectTxs: tx.ObsTx.FinaliseHeight = tx.ObsTx.BlockHeight   <- §7: unsigned write
      -> NewMsgObservedTxQuorum(tx, ...) -> PrepareProposal -> block          <- §4: bytes are the proposer's
  all validators
      -> ProcessProposal: decode only                                         <- §4: no finality check
      -> verifyQuorumAttestation(signBz = Tx.Marshal(), att)  == true         <- §5: signature still valid
      -> voter.HasFinalised() -> finalTx.IsFinal() == true                    <- §6: reads the forged field
      -> processOneTxIn(memo) -> swap executes, outbound released
  source chain
      -> the deposit is still reversible (double-spend / reorg)

The single-line statement of the bug: **the set of fields that decide "is this confirmed" is disjoint from the
set of fields that are signed**, and the party that assembles the two into one message is the one party who
benefits from lying.
