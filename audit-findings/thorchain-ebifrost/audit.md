Unsigned Finality Metadata in Attestation Signing Allows Malicious Proposer to Bypass Confirmation Requirements and Steal Pool Funds

name  : THORChain — enshrined bifrost, attestation signing scope and the CometBFT proposer — folder thorchain-ebifrost
date  : reported 2026-04-28 by V12 (autonomous discovery, "V12 security team"); acknowledged; patched in PR 4820; confirmed by THORChain on 2026-05-28 ("Confirmed that above was fixed on the private repo and now merged in along with the other issue that was pateched[sic]")
impact: **critical, loss of pool funds, never exploited.** One validator — no key theft, no collusion, no special network position — can force immediate execution of any inbound observation regardless of its source-chain confirmation count, by editing two unsigned metadata fields while it holds the proposer slot. The attacker then double-spends or reorgs the source-chain deposit after THORChain has released the outbound. Severity scales with pool depth and inverse-blockchain-hashrate (DOGE/LTC/BCH feasible; BTC needs an unconfirmed double-spend or a short reorg)
type  : signed payload narrower than the decision it authorises — the attestation signs `Tx.Marshal()` while finality is decided by `ObservedTx.FinaliseHeight == ObservedTx.BlockHeight`, neither of which is in the signature; and `ProcessProposal` performs no finality validation, so the proposer's edit reaches execution unchecked
src   : `gitlab.com/thorchain/thornode` — `common/common.go` `GetSignablePayload`, `common/type_observed_tx.go` `IsFinal`, `x/thorchain/ebifrost/ebifrost.go` `ProposalInjectTxs`, `x/thorchain/keeper/abci/abci.go` `ProcessProposal`, `x/thorchain/handler_quorum_helpers.go` `verifyQuorumAttestation`, `x/thorchain/types/type_observed_tx.go` `HasFinalised`, `x/thorchain/handler_observed_tx_helpers.go` `handleObservedTxInQuorum` — src.md §1-7 (vulnerable code and the surrounding paths, quoted at report time)
        fix: PR 4820 — the signing scope is replaced by `GetSignablePayloadWithInbound(inbound bool)`, which marshals the **whole** `ObservedTx` plus the inbound bit; quoted verbatim from `develop` in fix.md §1, together with the code comment that names this exact attack
        PoC: a full mocknet harness — three patches, a bash script, and the captured run output with the attacker's RUNE gain — poc.md, verbatim

## How to read this folder

The report below is reproduced **verbatim** — Summary, Root Cause, Impact, References, and the Proof-of-Concept
prose — because the value of this entry is the reasoning, and the reasoning is the report's. The three
patches, the full `poc_exploit.sh`, and the captured execution output live in `poc.md`; the vulnerable code,
with more of the surrounding paths than the report quotes, is in `src.md`; the shipped fix is in `fix.md`.
Nothing is paraphrased and nothing is dropped — the split follows this corpus's convention (write-up,
PoC verbatim, source verbatim, patch), not any editorial preference.

Two facts that the code in `develop` adds to the report, both recorded in `fix.md` §1 and worth having up
front:

1. The fix is **not** a validation added to `ProcessProposal`. The shipped defence is to move the whole
   `ObservedTx` — `FinaliseHeight`, `BlockHeight`, `ObservedPubKey`, the aggregator fields — plus the
   inbound/outbound classification **into the signed payload**, so any proposer edit invalidates every
   attestation in the quorum. `ProcessProposal` on `develop` today still only decodes transactions.
2. The fix's code comment documents a **second** hole of the same shape that the report does not mention:
   `QuorumTx.Inbound` was also outside the signature, so a proposer could route a legitimate *inbound*
   observation through the *outbound* handler, which slashes the vault for the deposit amount. Same root
   cause, different consequence, caught in the same patch.

Both are the same failure family as [`audit-findings/hyperbridge`](../hyperbridge/audit.md) in this corpus —
an attacker-chosen field sitting just outside the authenticated envelope — and as the "two representations
of the same fact" pattern in [`audit-findings/formal-verification`](../formal-verification/audit.md): the
signature covers one object, the decision reads another.

---

================================================================================
The report, verbatim
================================================================================

This loss-of-funds vulnerability was discovered autonomously with V12 by the V12 security team.

Want to find issues like this in your own code? Try V12 at v12.sh.

We reported the vulnerability on 28 April 2026, the Thorchain team acknowledged the report and eventually
patched the bug (PR 4820) without further communications. After several follow-ups, we were eventually
informed on 28 May 2026 that "Confirmed that above was fixed on the private repo and now merged in along
with the other issue that was pateched[sic]".

Below is a reproduction of the vulnerability report we submitted.

## Summary

The attestation signing scheme in THORChain's enshrined bifrost signs only the inner Tx fields of an
ObservedTx, excluding the FinaliseHeight and BlockHeight metadata that determine whether a transaction is
considered confirmed. A validator acting as the CometBFT block proposer can collect honest non-final
attestations via P2P gossip, flip FinaliseHeight to equal BlockHeight in the PrepareProposal callback, and
inject the modified transaction into the block. Because ProcessProposal performs no finality validation and
the attestation signatures remain valid over the unchanged Tx payload, the network immediately executes the
swap and releases outbound funds for a transaction that has not met its confirmation requirement on the
source chain. The attacker can then double-spend or reorg the source-chain transaction, resulting in direct
theft of pool funds.

## Root Cause

THORChain's enshrined bifrost uses an attestation-based observation model where each validator's bifrost
sidecar independently observes external-chain transactions, signs an attestation, and gossips it to the
network. The current block proposer collects these attestations in ProposalInjectTxs and bundles them into a
MsgObservedTxQuorum message injected via PrepareProposal. Two critical design properties interact to create
the vulnerability.

The first property is the signing scope. When a bifrost node observes an external transaction, it computes
the signable payload through GetSignablePayload:

    // common/common.go:18-21
    func (o *ObservedTx) GetSignablePayload() ([]byte, error) {
    	return o.Tx.Marshal()
    }

The Tx protobuf message contains only the transaction's core fields:

    // proto/thorchain/v1/common/common.proto:43-60
    message Tx {
      string id = 1;
      string chain = 2;
      string from_address = 3;
      string to_address = 4;
      repeated Coin coins = 5;
      repeated Coin gas = 6;
      string memo = 7;
    }

The ObservedTx wrapper contains additional metadata fields that are not covered by the signature:

    // proto/thorchain/v1/common/common.proto:85-100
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

The finalise_height field (field 8) and block_height (field 4) are entirely outside the signed payload. The
finality determination relies on a simple comparison of these two unsigned fields:

    // common/type_observed_tx.go:85-87
    func (m *ObservedTx) IsFinal() bool {
    	return m.FinaliseHeight == m.BlockHeight
    }

The second property is the absence of finality validation in ProcessProposal. When non-proposing validators
receive the proposed block, ProcessProposal only checks that each transaction can be decoded:

    // x/thorchain/keeper/abci/abci.go:103-112
    func (h *ProposalHandler) ProcessProposal(ctx sdk.Context, req *abci.RequestProcessProposal) (*abci.ResponseProcessProposal, error) {
    	for _, bz := range req.Txs {
    		_, err := h.decoder(bz)
    		if err != nil {
    			return nil, err
    		}
    	}
    	return h.processProposalHandler(ctx, req)
    }

There is no check that the FinaliseHeight in the decoded MsgObservedTxQuorum matches what the attestation
signers actually observed. The attestation verification in the handler only validates the signature against
Tx.Marshal():

    // x/thorchain/handler_quorum_helpers.go:38-74
    func verifyQuorumAttestation(activeNodeAccounts NodeAccounts, signBz []byte, att *common.Attestation) (cosmos.AccAddress, error) {
    	// ...
    	pk := secp256k1.PubKey{Key: att.PubKey}
    	// ...
    	if !pk.VerifySignature(signBz, att.Signature) {
    		return nil, fmt.Errorf("failed to verify signature: %s", pk.String())
    	}
    	return cosmos.AccAddress(pk.Address()), nil
    }

And the signBz passed to this function comes from obsTx.GetSignablePayload(), which as shown above returns
only Tx.Marshal(), not the full ObservedTx serialization.

The attack proceeds as follows. The attacker operates a single validator node. Their bifrost sidecar observes
a large inbound transaction on the source chain (for example, BTC) that has not yet reached the required
confirmation count. Their bifrost honestly reports this as a non-final observation, setting FinaliseHeight to
a future block height. This observation, along with its attestation signature, is gossipped to all other
validators. Other honest validators also observe the same transaction as non-final and gossip their own
attestations.

When the attacker's validator becomes the CometBFT block proposer (which occurs in round-robin rotation), it
executes PrepareProposal. The ProposalInjectTxs function calls ProcessForProposal on the quorum transaction
cache, which invokes the createMsg callback for each cached quorum transaction. At this point the attacker
modifies the ObservedTx metadata:

    // x/thorchain/ebifrost/ebifrost.go:650-684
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

The proposer inserts tx.ObsTx.FinaliseHeight = tx.ObsTx.BlockHeight before the NewMsgObservedTxQuorum call,
causing IsFinal() to return true. The honest validators' attestation signatures remain valid because they
cover only Tx.Marshal(), which has not changed.

When the block is accepted, the ObservedTxQuorumHandler processes the message. It calls
verifyQuorumAttestation for each attestation, which succeeds because the signatures match the unmodified Tx
payload. It then calls processTxInAttestation, where the voter accumulates attestations. Because the forged
ObservedTx has IsFinal() == true, the voter's HasFinalised check passes:

    // x/thorchain/types/type_observed_tx.go:146-152
    func (m *ObservedTxVoter) HasFinalised(nodeAccounts NodeAccounts) bool {
    	finalTx := m.GetTx(nodeAccounts)
    	if finalTx.IsEmpty() {
    		return false
    	}
    	return finalTx.IsFinal()
    }

The handleObservedTxInQuorum function then proceeds past the finality guard:

    // x/thorchain/handler_observed_tx_helpers.go:205-251
    hasFinalised := voter.HasFinalised(activeNodeAccounts)

    // ...

    if !hasFinalised {
    	ctx.Logger().Info("transaction pending confirmation counting", "hash", voter.TxID)
    	return nil
    }

With hasFinalised forged to true, execution continues to processOneTxIn, which parses the memo and
dispatches the appropriate handler (swap, add liquidity, etc.), immediately executing the transaction
against the pool.

The attacker can exploit the window between the premature execution and the source-chain confirmation
requirement. For UTXO chains like BTC, the attacker can attempt a double-spend or, for lower-hashrate chains
like DOGE, LTC, or BCH, perform a chain reorganization to invalidate the original deposit. THORChain has
already released the outbound, resulting in a net loss to the pool.

## Impact

This vulnerability enables direct theft of liquidity pool funds. A single malicious validator can force
immediate execution of any observed inbound transaction regardless of its actual confirmation status on the
source chain. The attacker deposits funds to a THORChain vault on a source chain, the forged finality causes
THORChain to immediately execute the swap and send the outbound, and the attacker then reverses the
source-chain deposit through double-spending or chain reorganization.

The financial impact scales with pool depth. The attacker can swap the maximum amount the pool's slippage
curve allows in a single transaction, or split across multiple blocks when they are the proposer. On UTXO
chains with lower hashrate (DOGE, LTC, BCH), reversal of the source deposit is feasible with modest mining
resources. On BTC itself, the attack requires either a double-spend of an unconfirmed transaction (if the
normal confirmation delay would have caught it) or a short-range reorg.

The attack requires controlling only one active validator node and waiting for it to become the block
proposer through normal CometBFT rotation. No private keys of other validators are needed, no special
network position is required, and the attestation signatures of honest validators are reused without
modification. The proposer rotation is deterministic and predictable, giving the attacker advance knowledge
of when they can execute.

This constitutes a critical severity issue: direct theft of funds from the protocol's liquidity pools,
achievable by a single validator with no external dependencies beyond standard proposer rotation.

## References

common/common.go GetSignablePayload signs only Tx.Marshal(), excluding ObservedTx metadata: https://gitlab.com/thorchain/thornode/-/blob/develop/common/common.go#L18-21
proto/thorchain/v1/common/common.proto Tx message (signed) vs ObservedTx message (unsigned fields 4, 8): https://gitlab.com/thorchain/thornode/-/blob/develop/proto/thorchain/v1/common/common.proto#L43-100
common/type_observed_tx.go IsFinal() compares unsigned FinaliseHeight to unsigned BlockHeight: https://gitlab.com/thorchain/thornode/-/blob/develop/common/type_observed_tx.go#L85-87
x/thorchain/ebifrost/ebifrost.go ProposalInjectTxs where proposer constructs injected transactions: https://gitlab.com/thorchain/thornode/-/blob/develop/x/thorchain/ebifrost/ebifrost.go#L650-684
x/thorchain/keeper/abci/abci.go ProcessProposal performs no finality validation: https://gitlab.com/thorchain/thornode/-/blob/develop/x/thorchain/keeper/abci/abci.go#L103-112
x/thorchain/handler_quorum_helpers.go verifyQuorumAttestation validates signature against Tx.Marshal() only: https://gitlab.com/thorchain/thornode/-/blob/develop/x/thorchain/handler_quorum_helpers.go#L38-74
x/thorchain/handler_observed_tx_helpers.go hasFinalised guard that is bypassed: https://gitlab.com/thorchain/thornode/-/blob/develop/x/thorchain/handler_observed_tx_helpers.go#L205-251
x/thorchain/types/type_observed_tx.go HasFinalised relies on IsFinal() of the forged ObservedTx: https://gitlab.com/thorchain/thornode/-/blob/develop/x/thorchain/types/type_observed_tx.go#L146-152

================================================================================
Proof of Concept — the harness (artefacts in poc.md)
================================================================================

The PoC demonstrates the complete attack chain on a local THORChain mocknet with four active validators: a
BTC inbound that has not met its confirmation requirement is forged as finalized by the block proposer (dog
node), causing THORChain to immediately execute the swap and transfer RUNE to the attacker's address.

The exploit modifies a single validator node (the "dog" node, acting as the attacker) via an environment
variable FORGE_FINALITY=1. When this variable is set, the node's ProposalInjectTxs callback sets
FinaliseHeight = BlockHeight on non-final inbound transactions before injecting them into the block. The
other three validators (cat, fox, pig) run unmodified code with FORGE_FINALITY unset.

Prerequisites

Docker and Docker Compose
THORChain monorepo (develop branch) cloned at a working directory
Go 1.24+ (for Docker image builds)
python3 with json module (standard library)

Step 1: Apply Patches

Three patches are required. The first adds the exploit code to the proposer's transaction injection
callback. The second adjusts the mocknet's hardcoded confirmation requirement (the default value of 1 makes
all transactions instantly final, masking the vulnerability). The third sets environment variables in Docker
Compose to distinguish the attacker node from honest nodes.

  [the three unified diffs, verbatim — poc.md §1. Patch 1 is `x/thorchain/ebifrost/ebifrost.go`, patch 2 is
   `bifrost/pkg/chainclients/shared/utxo/common_mocknet.go`, patch 3 is `build/docker/docker-compose.yml`;
   the notes on why patches 2 and 3 are test-harness scaffolding rather than exploit code are at the top of
   poc.md, marked as ours]

  The report's own summary of the three patches is the paragraph above this stub; only the diffs themselves
  are held in poc.md, unmodified.

Step 2: Build and Start

    make build-mocknet
    docker compose -f build/docker/docker-compose.yml --profile mocknet-cluster up -d

Wait for all four validators to become Active (takes approximately 3 minutes; churn interval is 60 blocks):

    until [ "$(curl -sf http://localhost:1317/thorchain/nodes | \
      python3 -c 'import sys,json; print(sum(1 for n in json.load(sys.stdin) if n["status"]=="Active"))')" = "4" ]; do
      sleep 5
    done

Step 3: Run the PoC Script

The attached poc_exploit.sh script automates the remaining steps: funding the BTC wallet, initializing the
BTC.BTC liquidity pool, sending the attack transaction with only 1 confirmation (when 10 are required), and
collecting evidence. Run it after all four validators are Active:

    bash poc_exploit.sh

The full script is provided below for reference — reproduced complete and unmodified in poc.md §2.

## Actual Execution Output

The following is the complete output from running poc_exploit.sh on a fresh mocknet cluster with four active
validators. The BTC transaction has only 1 confirmation when 10 are required for finality, yet the swap
executes immediately due to the forged FinaliseHeight.

    19:50:58 Phase 0: Sanity checks
    19:50:59   Active validators: 4
    19:50:59   dog FORGE_FINALITY=1
    19:50:59   cat FORGE_FINALITY=''
    19:50:59   fox FORGE_FINALITY=''
    19:50:59   pig FORGE_FINALITY=''
    19:50:59   BTC vault: bcrt1qml8payrsafq3vc95vu9yve6qnc9ujkjsyy8e5e
    19:50:59 Phase 1: Fund BTC wallet
    19:50:59   Mining 200 blocks to fund wallet...
    19:51:00   BTC wallet balance: 1250.00000000
    19:51:00 Phase 2: Initialize BTC.BTC pool
    19:51:00   Sending RUNE-side ADD...
    19:51:01   Sending BTC-side ADD (10 BTC)...
    19:51:01   BTC ADD tx: be900fed9c49d7500d6f29224d66f972bd1812086b81a0b149b7cffe45efaa71
    19:51:01   Waiting for pool to initialize (up to 10 minutes)...
    19:51:14   Pool initialized at iteration 5
    19:51:15   Pool ready: rune=1000000041730 asset=1000000000
    19:51:15 Phase 3: Record pre-attack state
    19:51:15   Attacker RUNE balance: 198999998000000
    19:51:15   Pool rune=1000000041730 asset=1000000000
    19:51:15 Phase 4: Send attack BTC swap (1 BTC -> RUNE)
    19:51:15   Attack TX: A8344B262EEAB79066147045F8E15853FB71D8348832DBB4A83F95476ECF3D9F
    19:51:16   Confirmations: 1 (need 10+ for finality)
    19:51:16 Phase 5: Waiting for exploit to trigger...
    19:51:30   SWAP EXECUTED at iteration 8!

    ============================================
          EVIDENCE CHAIN
    ============================================

    --- Evidence 1: Bifrost sends non-final attestation ---
    INF sent quorum tx to thornode - BTC,
        id: A8344B262EEAB79066147045F8E15853FB71D8348832DBB4A83F95476ECF3D9F,
        inbound: true, final: false, attestations: sent: 1, total: 1

    --- Evidence 2: Bifrost confirmation check ---
      (no ready=false logs found; tx may have reached required confs quickly)

    --- Evidence 3: Dog forges FinaliseHeight ---
    INF forged FinaliseHeight
        hash=A8344B262EEAB79066147045F8E15853FB71D8348832DBB4A83F95476ECF3D9F
        height=567 module=ebifrost

    --- Evidence 4: Injected as finalized=true ---
    INF Injecting quorum tx attestations=2 chain=BTC coins="100000000 BTC.BTC"
        finalized=true
        hash=A8344B262EEAB79066147045F8E15853FB71D8348832DBB4A83F95476ECF3D9F
        memo==:THOR.RUNE:tthor1zf3gsk7edzwl9syyefvfhle37cjtql35h6k85m module=ebifrost

    --- Evidence 5: Swap executed ---
    INF receive MsgSwap deposit=100000000 height=224
        source="100000000 BTC.BTC" swap type=market target asset=THOR.RUNE

    --- Evidence 6: TX status (outbound) ---
      Stages: inbound_finalised=True, swap_finalised=True
      Outbound: 82644666035 THOR.RUNE -> tthor1zf3gsk7edzwl9syyefvfhle37cjtql35h6k85m

    --- Evidence 7: Post-attack state ---
      Attacker RUNE: 198999998000000 -> 199082642666035 (gained: 82644666035)
      Pool RUNE: 1000000041730 -> 917333276304 (lost: 82666765426)
      Pool BTC:  1000000000 -> 1100000000

      CONCLUSION: Finality bypass confirmed.

The evidence chain shows that bifrost honestly reported the BTC transaction as non-final (final: false in
Evidence 1), the dog node forged FinaliseHeight to match BlockHeight (Evidence 3), injected the transaction
as finalized=true (Evidence 4), and THORChain immediately executed the swap at block 224 (Evidence 5). The
attacker received 82,644,666,035 RUNE from the pool while the source BTC transaction had only 1 of the 10
required confirmations.

The full script is provided below for reference.

  [at this point in the report the complete `poc_exploit.sh` follows. It is reproduced, every line and
   unmodified, in poc.md §2 — the six phases, the `fundrawtransaction`-based BTC sends, the evidence-collection
   block, and the two-line `RUNE_GAINED` / `POOL_RUNE_LOST` arithmetic that produces the numbers above. It is
   not duplicated here, and no line of it is omitted from this folder.]
