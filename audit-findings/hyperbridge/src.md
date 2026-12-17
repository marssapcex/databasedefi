Hyperbridge — vulnerable code, verbatim

The Ethereum-side ISMP gateway accepted a forged cross-chain request because the MMR verifier it calls can
return a root that contains none of the leaves it was asked to prove. Three layers had to fail together, and all
three are quoted below unedited:

  https://github.com/polytope-labs/hyperbridge  HandlerV1 (evm/src/modules/HandlerV1.sol @ dbca42055, 2025-06-23,
                                                 the layout the verified mainnet bundle uses) and TokenGateway
                                                 (evm/src/modules/TokenGateway.sol @ the same commit)
  @polytope-labs/solidity-merkle-trees 0.3.4     npm artifact published 2024-09-14, vendored into the deployed
                                                 bundle as node_modules/@polytope-labs/solidity-merkle-trees

Deployed on Ethereum mainnet: HandlerV1 0x6C84eDd2A018b1fe2Fc93a56066B5C60dA4E6D64, TokenGateway
0xFd413e3AFe560182C4471F4d143A96d3e259B6dE (Sourcify exact match, verified 2026-03-13, solc 0.8.20, not a
proxy).

  §1 HandlerV1.handlePostRequests — the entry point. It builds one MmrLeaf per request from the attacker-supplied
     leaf.index and asks VerifyProof whether that set sits under the stored overlayRoot.
  §2 MerkleMountainRange.VerifyProof + CalculateRoot — when a subtree ends up with no leaves attached, the
     library pushes the next proof element into peakRoots. With leafCount = 1 that element becomes the root.
  §3 MerkleMountainRange.leavesForSubtree — the split that produces the empty subtree: it breaks as soon as
     leafIndex <= leaves[p].leaf_index, so an index at or beyond the subtree boundary removes the leaf instead
     of being rejected.
  §4 TokenGateway — the sink. The ChangeAssetAdmin action checks only request.source and then hands the asset's
     ERC-6160 admin role to whatever address the request names.

================================================================================
1. evm/src/modules/HandlerV1.sol — handlePostRequests
================================================================================

    function handlePostRequests(IIsmpHost host, PostRequestMessage calldata request) external notFrozen(host) {
        uint256 timestamp = block.timestamp;
        uint256 delay = timestamp - host.stateMachineCommitmentUpdateTime(request.proof.height);
        uint256 challengePeriod = host.challengePeriod();
        if (challengePeriod != 0 && challengePeriod > delay) revert ChallengePeriodNotElapsed();

        uint256 requestsLen = request.requests.length;
        MmrLeaf[] memory leaves = new MmrLeaf[](requestsLen);

        for (uint256 i = 0; i < requestsLen; ++i) {
            PostRequestLeaf memory leaf = request.requests[i];
            // check destination
            if (!leaf.request.dest.equals(host.host())) revert InvalidMessageDestination();
            // check time-out
            if (timestamp >= leaf.request.timeout()) revert MessageTimedOut();
            // duplicate request?
            bytes32 commitment = leaf.request.hash();
            if (host.requestReceipts(commitment) != address(0)) revert DuplicateMessage();

            leaves[i] = MmrLeaf(leaf.kIndex, leaf.index, commitment);
        }

        bytes32 root = host.stateMachineCommitment(request.proof.height).overlayRoot;
        if (root == bytes32(0)) revert StateCommitmentNotFound();
        bool valid = MerkleMountainRange.VerifyProof(root, request.proof.multiproof, leaves, request.proof.leafCount);
        if (!valid) revert InvalidProof();

        for (uint256 i = 0; i < requestsLen; ++i) {
            PostRequestLeaf memory leaf = request.requests[i];
            host.dispatchIncoming(leaf.request, _msgSender());
        }
    }

================================================================================
2. @polytope-labs/solidity-merkle-trees 0.3.4 — src/MerkleMountainRange.sol, VerifyProof and CalculateRoot
================================================================================

    function VerifyProof(
        bytes32 root,
        bytes32[] memory proof,
        MmrLeaf[] memory leaves,
        uint256 mmrSize
    ) internal pure returns (bool) {
        return root == CalculateRoot(proof, leaves, mmrSize);
    }

    function CalculateRoot(
        bytes32[] memory proof,
        MmrLeaf[] memory leaves,
        uint256 leafCount
    ) internal pure returns (bytes32) {
        // special handle the only 1 leaf MMR
        if (leafCount == 1 && leaves.length == 1 && leaves[0].leaf_index == 0) {
            return leaves[0].hash;
        }

        uint256[] memory subtrees = subtreeHeights(leafCount);
        uint256 length = subtrees.length;
        Iterator memory peakRoots = Iterator(0, new bytes32[](length));
        Iterator memory proofIter = Iterator(0, proof);

        uint256 current_subtree;
        for (uint256 p; p < length; ) {
            uint256 height = subtrees[p];
            current_subtree += 2 ** height;

            MmrLeaf[] memory subtreeLeaves = new MmrLeaf[](0);
            if (leaves.length > 0) {
                (subtreeLeaves, leaves) = leavesForSubtree(
                    leaves,
                    current_subtree
                );
            }

            if (subtreeLeaves.length == 0) {
                if (proofIter.data.length == proofIter.offset) {
                    break;
                } else {
                    push(peakRoots, next(proofIter));
                }
            } else if (subtreeLeaves.length == 1 && height == 0) {
                push(peakRoots, subtreeLeaves[0].hash);
            } else {
                push(
                    peakRoots,
                    CalculateSubtreeRoot(subtreeLeaves, proofIter, height)
                );
            }

            unchecked {
                ++p;
            }
        }

        unchecked {
            peakRoots.offset--;
        }

        while (peakRoots.offset != 0) {
            bytes32 right = previous(peakRoots);
            bytes32 left = previous(peakRoots);
            unchecked {
                ++peakRoots.offset;
            }
            peakRoots.data[peakRoots.offset] = keccak256(
                abi.encodePacked(right, left)
            );
        }

        return peakRoots.data[0];
    }

================================================================================
3. same file — leavesForSubtree
================================================================================

    function leavesForSubtree(
        MmrLeaf[] memory leaves,
        uint256 leafIndex
    ) internal pure returns (MmrLeaf[] memory, MmrLeaf[] memory) {
        uint256 p;
        uint256 length = leaves.length;
        for (; p < length; p++) {
            if (leafIndex <= leaves[p].leaf_index) {
                break;
            }
        }

        uint256 len = p == 0 ? 0 : p;
        MmrLeaf[] memory left = new MmrLeaf[](len);
        MmrLeaf[] memory right = new MmrLeaf[](length - len);

        uint256 i;
        uint256 leftLength = left.length;
        while (i < leftLength) {
            left[i] = leaves[i];
            ++i;
        }

        uint256 j;
        while (i < length) {
            right[j] = leaves[i];
            ++i;
            ++j;
        }

        return (left, right);
    }

================================================================================
4. evm/src/modules/TokenGateway.sol — dispatch and handleChangeAssetAdmin
================================================================================

        } else if (action == OnAcceptActions.ChangeAssetAdmin) {
            handleChangeAssetAdmin(incoming.request);
        } else if (action == OnAcceptActions.NewContractInstance) {
            handleNewContractInstance(incoming.request);
        }

    function handleChangeAssetAdmin(PostRequest calldata request) internal {
        if (!request.source.equals(IIsmpHost(_params.host).hyperbridge())) revert UnauthorizedAction();

        ChangeAssetAdmin memory asset = abi.decode(request.body[1:], (ChangeAssetAdmin));
        address erc6160Address = _erc6160s[asset.assetId];

        if (asset.newAdmin == address(0)) revert ZeroAddress();
        if (erc6160Address == address(0)) revert UnknownAsset();

        IERC6160Ext20(erc6160Address).changeAdmin(asset.newAdmin);

        emit AssetAdminChanged({asset: erc6160Address, newAdmin: asset.newAdmin});
    }
