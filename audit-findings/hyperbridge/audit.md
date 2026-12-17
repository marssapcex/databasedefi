Hyperbridge — a proof that proves nothing, and 1 billion DOT minted through a governance call

name  : Hyperbridge (ISMP Token Gateway, Ethereum) — folder hyperbridge
date  : exploited 2026-04-13 03:55:23 UTC · patched library 2026-05-11 · bridging still paused
impact: 1,000,000,000 bridged DOT minted in one transaction, sold for 108.206143512481490001 ETH (~$237,000 realised); bridged DOT supply inflated 2,805x and its price collapsed from ~$1.22 to ~$0.00013; admin of the ERC-6160 DOT token handed to the attacker
type  : MMR verification edge case (leaf index at a subtree boundary drops the leaf, then a proof node is promoted to peak) + missing proof-to-request binding + governance action gated only on request.source
src   : https://github.com/polytope-labs/hyperbridge — evm/src/modules/HandlerV1.sol @ dbca42055 (handlePostRequests), evm/src/modules/TokenGateway.sol @ dbca42055 (handleChangeAssetAdmin) — src.md §1, §4
        @polytope-labs/solidity-merkle-trees 0.3.4 — src/MerkleMountainRange.sol (VerifyProof, CalculateRoot, leavesForSubtree) — src.md §2-3
        fix: library 1.0.0 = commit 12f352fb9 "Audit Fixes (#53)", 2026-05-11 — fix.md
        PoC/evidence: poc.md
        deployed: HandlerV1 0x6C84eDd2A018b1fe2Fc93a56066B5C60dA4E6D64 · TokenGateway 0xFd413e3AFe560182C4471F4d143A96d3e259B6dE · DOT 0x8d010bf9C26881788b4e6bf5Fd1bdC358c8F90b8

## What Hyperbridge is, and the one question the verifier had to answer

ISMP moves messages between chains by committing every outgoing request into an overlay Merkle tree per state
machine. A relayer later proves "this request was committed at state machine POLKADOT-3367, height H" against
the overlay root stored on Ethereum. MMR is the proof structure: a forest of perfect subtrees ("peaks") that are
bagged right-to-left into one root, which is why a verifier can be handed a subset of leaves plus a multiproof.

Every security property of the bridge reduces to one question: does the root recomputed from the supplied proof
depend on the supplied request? On 2026-04-13 the answer, for a carefully chosen input, was no. HandlerV1
verified a proof in which the request's commitment was never hashed into anything.

## The bug in three steps

Step 1 — an index at the boundary deletes the leaf. `CalculateRoot` walks the subtree heights of leafCount and,
for each subtree, splits the leaf list with `leavesForSubtree(leaves, current_subtree)` (src.md §3):

    for (; p < length; p++) {
        if (leafIndex <= leaves[p].leaf_index) { break; }
    }

The split condition is `<=`, so a leaf whose index equals the subtree boundary is placed on the *right* of the
split. With leafCount = 1 and the attacker's leaf_index = 1, the one and only leaf is moved out of the only
subtree; the subtree is empty and nothing remains to be verified.

Step 2 — an empty subtree is filled from the proof. The very next branch in `CalculateRoot` (src.md §2) is:

    if (subtreeLeaves.length == 0) {
        if (proofIter.data.length == proofIter.offset) { break; }
        else { push(peakRoots, next(proofIter)); }
    }

A subtree with no leaves does not revert; it consumes the next proof element and calls it a peak. With one
subtree, that element *is* the computed root. The attacker therefore set `multiproof[0]` to the overlay root
already stored on-chain for that height, and `CalculateRoot` returned exactly the value `VerifyProof` compares
against. The request commitment was not part of the arithmetic — the proof was self-fulfilling.

Step 3 — nothing else objected. `handlePostRequests` (src.md §1) checks destination (`EVM-1`), timeout
(`timeoutTimestamp = 0` means none), and replay, but replay is keyed on `leaf.request.hash()` only, so a fresh
request body rides along with an old, genuine proof. `challengePeriod` was 0 on this deployment, so the
fisherman window was disabled. The forged request was dispatched as if governance had signed it.

## The sink: ChangeAssetAdmin gated by a string

TokenGateway routes action byte 0x04 to `handleChangeAssetAdmin` (src.md §4):

    function handleChangeAssetAdmin(PostRequest calldata request) internal {
        if (!request.source.equals(IIsmpHost(_params.host).hyperbridge())) revert UnauthorizedAction();
        ChangeAssetAdmin memory asset = abi.decode(request.body[1:], (ChangeAssetAdmin));
        address erc6160Address = _erc6160s[asset.assetId];
        if (asset.newAdmin == address(0)) revert ZeroAddress();
        if (erc6160Address == address(0)) revert UnknownAsset();
        IERC6160Ext20(erc6160Address).changeAdmin(asset.newAdmin);

The only authorization is `request.source` — a field the attacker writes. Note what is not there: the
`authenticate(request)` modifier that the incoming-asset paths apply. The request said
`source = "POLKADOT-3367"`, which is exactly what `host.hyperbridge()` returns, so the check passed.

The rest is the ERC-6160 permission model: `changeAdmin` makes the new admin a role admin for both MINTER_ROLE
and BURNER_ROLE, with no timelock and no second confirmation. The attacker's helper became the DOT
administrator and minted 1,000,000,000 DOT — 2,805 times the 356,466 tokens that existed — then approved it to
OdosRouter V3 and routed it through Uniswap V4 for 108.206143512481490001 ETH.

## Why the loss is $237,000 and not the nominal $1.2B

The minted supply was ~$1.2B at the pre-exploit price. The realised extraction was 108.206 ETH, about $237,000
at the time, because there was only so much ETH in the pools that would buy the token. Bridged DOT went from
~$1.22 to ~$0.00013 within minutes. The asymmetry matters for how this class of bug is ranked: an unlimited
mint against a thin pool is a small theft and a total loss of trust in the asset at the same time.

## Blast radius

A smaller extraction through Token Gateway preceded the main event by about an hour, and the same `onAccept`
path was reused against MANTA (~211K) and CERE (~23B) tokens. Native Polkadot was untouched — this was a wrapped-asset and
governance failure, not a consensus failure. Exchanges suspended bridged DOT deposits; EthereumHost was frozen;
Token Gateway bridging remains paused.

## Fix

The library fix is small and precise (fix.md): @polytope-labs/solidity-merkle-trees 1.0.0 (2026-05-11) rejects
empty leaf sets (`EmptyLeaves`), non-increasing indices (`UnsortedLeaves`), a one-leaf tree carrying any proof
(`UnconsumedProof`), and any proof element left unconsumed. Each of those alone would have rejected the forged
packet. It landed a month after the exploit, in the release built from commit 12f352fb9 "Audit Fixes (#53)".

The other two layers still need discipline, because they are design questions rather than bugs:

- bind the proof to the request. Replay protection on `request.hash()` does not bind anything; the commitment
  consumed must cover the proof and the payload together.
- treat governance actions as privileged. `handleChangeAssetAdmin` should be behind the same `authenticate`
  check as asset transfers, and behind a non-zero challenge period — a verifier bug is survivable if forged
  state commitments cannot become actionable instantly.
- one property, many proofs: an MMR verifier must never accept a root it did not derive from the leaves. Any
  branch that reads from the proof when the leaf set is empty is a signing oracle.

## Timeline (UTC)

    2026-04-13 03:39  ~$500 test transaction against HandlerV1; Hypernative flags the deployer
    2026-04-13 03:55:23  exploit tx 0x240aeb9a…1109 (block 24,868,295): forged handlePostRequests accepted,
                         DOT admin moved to the helper, 1e27 DOT minted, sold for 108.2061 ETH
    2026-04-13 ~04:33  further mints/dumps against the same path (MANTA, CERE), bridged DOT collapses
    2026-04-15  library 0.6.1; hyperbridge introduces HandlerV2 (commit dae517baf)
    2026-04-16  Hyperbridge posts recovery plan: bridging stays paused until the patch is independently
                audited and the report published
    2026-05-11  solidity-merkle-trees 1.0.0 "Audit Fixes (#53)" — the guards in fix.md
