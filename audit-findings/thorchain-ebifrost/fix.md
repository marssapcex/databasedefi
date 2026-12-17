THORChain enshrined bifrost — PR 4820, and what the new signed payload actually commits to

Timeline, as the reporter records it: reported 2026-04-28; acknowledged; patched in PR 4820 on a private
repo; merged with a second, related fix; confirmed to the reporter on 2026-05-28 — "Confirmed that above was
fixed on the private repo and now merged in along with the other issue that was pateched[sic]".

There is no public diff to quote under that PR number from here. What there is, is better: the shipped
construction in `develop` today, whose doc comment names this exact attack. That is §1. §2 is what each
clause buys. §3 is the part of the fix that *isn't* there — deliberately. §4 is how to prove the fix works
with the harness in poc.md. §5 is the generalisable rule.

================================================================================
§1  The fix, verbatim — `common/common.go`, `develop`, fetched 2026-12-17
================================================================================

The vulnerable `func (o *ObservedTx) GetSignablePayload() ([]byte, error) { return o.Tx.Marshal() }` is gone.
In its place:

    // GetSignablePayloadWithInbound returns the data that is signed for verification.
    // Covers the full ObservedTx (including FinaliseHeight, BlockHeight, ObservedPubKey,
    // Aggregator*) plus the inbound classification bit so a block proposer cannot mutate
    // wrapper fields or flip Inbound after attestations are signed. Signing only the inner
    // Tx would let a proposer flip FinaliseHeight to BlockHeight (forging IsFinal); leaving
    // Inbound unsigned would let a proposer route a legit inbound observation through the
    // outbound handler, which slashes the vault for the deposit amount.
    //
    // KeysignMs is excluded because it is per-observer TSS timing telemetry: only the
    // broadcasting node populates it (bifrost/signer/sign.go SetTssKeysignMetric), so
    // honest observers would otherwise sign different bytes for the same outbound and
    // fail to aggregate quorum.
    //
    // XmrTxKey and SpentOutputRefs are normalized so that observers who see the same
    // XMR metadata in different case produce identical signed bytes. This byte layout
    // is consensus-critical: changing it after XMR is live requires an explicit
    // version transition so mixed attestors do not sign different bytes.
    //
    // inbound is appended as a trailing byte so any flip of QuorumTx.Inbound by a malicious
    // proposer changes the verified bytes and invalidates every attestation in the quorum.
    func (o *ObservedTx) GetSignablePayloadWithInbound(inbound bool) ([]byte, error) {
    	return o.getSignablePayloadWithInboundForNetwork(inbound, CurrentChainNetwork)
    }

    func (o *ObservedTx) getSignablePayloadWithInboundForNetwork(inbound bool, network ChainNetwork) ([]byte, error) {
    	canonical := *o
    	canonical.KeysignMs = 0
    	canonical.XmrTxKey = normalizeString(canonical.XmrTxKey)
    	canonical.SpentOutputRefs = normalizeSpentOutputRefs(canonical.SpentOutputRefs)
    	bz, err := canonical.Marshal()
    	if err != nil {
    		return nil, err
    	}
    	// XMR observations can carry outbound ref certificates transported by
    	// retiring vault members after churn. Bind every XMR attestation to one
    	// THORChain network so all XMR observations share one format and a valid
    	// chainnet/test signature cannot be replayed on another network.
    	if canonical.Tx.Chain.Equals(XMRChain) {
    		prefix := []byte(fmt.Sprintf(
    			"domain=thorchain-xmr-observed-tx-v2\nnetwork=%s\npayload_length=%d\n",
    			ChainNetworkName(network),
    			len(bz),
    		))
    		bz = append(prefix, bz...)
    	}
    	var b byte
    	if inbound {
    		b = 1
    	}
    	return append(bz, b), nil
    }

================================================================================
§2  Clause by clause — what each part of that function closes
================================================================================

`canonical := *o; canonical.Marshal()`
    Replaces `o.Tx.Marshal()` with a marshal of the **whole** `ObservedTx`. This is the fix for the reported
    bug, straight: `FinaliseHeight` (field 8) and `BlockHeight` (field 4) are now inside the signed bytes, so
    the proposer's two-word write in `ProposalInjectTxs` changes the payload the attestations must match, and
    every honest signature in the quorum fails verification. `ObservedPubKey` and the three aggregator fields
    ride along at no extra cost — they were unsigned before and are read by other paths.

`canonical.KeysignMs = 0`
    The one field that had to be excluded. It is per-observer TSS timing telemetry, populated only by the node
    that broadcasts the outbound, so signing the raw struct would give every honest observer different bytes
    for the same outbound and quorum could never aggregate. Zeroing it before marshalling keeps the field in
    the serialisation (stable layout) while removing it from the commitment. This is the general lesson of
    "sign the whole struct" stated correctly: sign everything, then *explicitly* normalise the fields that
    legitimately differ between honest signers — and document which ones and why.

`normalizeString(XmrTxKey)`, `normalizeSpentOutputRefs(SpentOutputRefs)`
    Case and ordering are not semantics: two observers seeing the same XMR metadata in different hex case must
    produce identical signed bytes, or honest attestations silently stop aggregating. Sorting `SpentOutputRefs`
    is the same discipline as zeroing `KeysignMs` — make canonicalisation explicit rather than hoping all
    observers serialise alike.

the XMR domain/network prefix
    Binds an attestation to one THORChain network (`domain=thorchain-xmr-observed-tx-v2`, network name,
    payload length). Without it, a signature produced on chainnet or a test network is replayable on another
    network that shares the key set. Note the `-v2` in the domain string: the layout has already been revised
    once, which is why the comment insists any future change "requires an explicit version transition so mixed
    attestors do not sign different bytes".

`append(bz, b)` — the trailing inbound byte
    Closes the second hole named in the doc comment, and it is **not** in the V12 report: `QuorumTx.Inbound`
    was also outside the signature, so a proposer could take a legitimate *inbound* observation and route it
    through the *outbound* handler. THORChain's description of the consequence, in the comment, is "which
    slashes the vault for the deposit amount" — i.e. an honest vault gets slashed because a deposit was
    processed as if it were an outbound. One byte appended to the payload, so flipping `Inbound` invalidates
    every attestation in the quorum just as flipping `FinaliseHeight` now does.

A rollout consequence worth stating, because it constrains how such a fix can ship: changing the attestation
payload is a consensus change. Old and new nodes sign different bytes for the same observation, so they cannot
aggregate a quorum with each other, and any stored attestation or quorum-cache entry produced under the old
scheme is invalid after the switch. The fix therefore has to land at a coordinated upgrade height with
bifrost (signer side) and thornode (verifier side) moved together — which is consistent with PR 4820 shipping
on a private repo first and being merged "along with the other issue that was pateched".

================================================================================
§3  What was deliberately not added — `ProcessProposal` still only decodes
================================================================================

`x/thorchain/keeper/abci/abci.go` in `develop` today, verbatim (also in src.md §4):

    func (h *ProposalHandler) ProcessProposal(ctx sdk.Context, req *abci.RequestProcessProposal) (*abci.ResponseProcessProposal, error) {
    	for _, bz := range req.Txs {
    		_, err := h.decoder(bz)
    		if err != nil {
    			return nil, err
    		}
    	}

    	return h.processProposalHandler(ctx, req)
    }

No `FinaliseHeight` check appears there, and none is needed: validation moved to the signature, where it
belongs, because the signature is the only thing that can attest what the *other* validators observed. A
local ABCI check could only re-derive a plausible height from the block being proposed — it has no
knowledge of the source chain, so it cannot distinguish an honest `FinaliseHeight` from a forged one. Adding
`require(FinaliseHeight >= BlockHeight)` there would have been theatre.

The residual proposer powers are the ordinary ones: censor, drop, reorder, include duplicate attestations.
The last is explicitly handled in `handler_quorum_helpers.go` by `deduplicateAttestations` — "This prevents a
malicious block proposer from including thousands of duplicate attestations to cause excessive signature
verification and KV store operations" — capped at `maxCount`, keyed by pubkey. That, too, is a fix for a
proposer-controlled-message bug, of the denial-of-service kind rather than the theft kind.

================================================================================
§4  How to verify the fix with the harness that proved the bug
================================================================================

The PoC in poc.md is the regression test, and the expected result flips:

  - keep `FORGE_FINALITY=1` on the dog node, everything else unchanged, run against a build containing the new
    signing scope;
  - the proposer still forges `FinaliseHeight = BlockHeight` (that write is still possible — it is the
    *signature* that must reject it);
  - the honest attestations in the injected `MsgObservedTxQuorum` were produced over the un-forged wrapper, so
    `verifyQuorumAttestation` now fails for every one of them, the quorum does not form, and
    `handleObservedTxInQuorum` never reaches `hasFinalised == true`;
  - the observable outcome is the absence of `receive MsgSwap` for the attack tx id, plus
    `attestation_rejected` telemetry from the same code path (`reason` label in `verifyQuorumAttestation`),
    and the deposit stays in "pending confirmation counting" until the source chain actually reaches the
    required depth — at which point a *fresh, correctly-signed* final observation arrives and the swap
    executes legitimately.

What to assert, in one line: **the same block-building code path, the same forged field, and the swap does
not execute** — i.e. patch 1 from poc.md unchanged, only the node binary differs. If the harness still swaps
with the fix in place, the fix is incomplete.

================================================================================
§5  The generalisable rule (opinion, labelled as such)
================================================================================

The bug is not "a missing `require`". It is a mismatch between two sets:

    fields that determine the outcome   { FinaliseHeight, BlockHeight }        (also: Inbound)
    fields covered by the signature     { Tx.id, chain, from, to, coins, gas, memo }

For any message where a subset of validators sign and a single party assembles, the invariant to check is:

    every field the handler reads to make a decision  ⊆  fields committed by the signature

That check is mechanical and cheap: take the handler that consumes the message, list every field it branches
on, and diff that list against the signed payload. It is the same defect as
[`audit-findings/hyperbridge`](../hyperbridge/audit.md) (an attacker-chosen `leaf.index` passed to a verifier that
did not bind it) and the same family as the "two representations of the same fact" rules in
[`audit-findings/formal-verification`](../formal-verification/audit.md). In a formal-verification framing it is one
CVL rule per field:

    rule finality_is_attested(method f) {
        env e; calldataarg args;   // any execution, any path that mutates the wrapper
        bytes32 before = keccak(signablePayload());
        f(e, args);
        assert signablePayloadChanged() || wrapperFieldsUnchanged();
    }

or, stated the way the fix's comment states it: *sign the whole object, normalise only what honest parties are
allowed to disagree about, and append the direction bit* — because "inbound" and "outbound" are two different
decisions about the same bytes, and a signature that does not say which one it authorised authorises both.
