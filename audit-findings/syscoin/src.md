Syscoin — vulnerable code, verbatim

The Syscoin bridge moves value between a Bitcoin-derived UTXO chain and NEVM (the EVM side). A withdrawal from
NEVM to the UTXO side is authorised by an SPV proof of a burn: the user freezes and burns an ERC-20 on NEVM and
the relay, after verifying the burn transaction against a Syscoin block header, tells the vault manager to
release native SYS. Two components read the same burn transaction and must agree on what it means. They did not.

  relay (on-chain, verified source)  SyscoinRelay at 0xd714E7915362FF89388025F584726E6dF26D20f9 on NEVM,
                                     file contracts/SyscoinRelay.sol — §1
                                     (Blockscout exact match; the deployed contract, not a repository copy)
  core (consensus)                   https://github.com/syscoin/syscoin @ master,
                                     src/primitives/transaction.cpp, CMutableTransaction::LoadAssets — §2

The mismatch, in one sentence: the relay reads only the first asset commitment in the burn payload
(parseFirstAssetCommitmentInTx, §1), while the node assigns every commitment to its output and lets the last one
win (LoadAssets, §2). A transaction carrying two commitments for the same output is therefore "asset 4" to the
node and "asset 123456 = native SYS" to the relay, and assetGuid 123456 is the value SyscoinVaultManager
special-cases as native SYS.

================================================================================
1. SyscoinRelay.sol — parseFirstAssetCommitmentInTx, scanBurnTx, parseBurnTx, relayTx
================================================================================

    function parseFirstAssetCommitmentInTx(
        bytes memory txBytes,
        uint pos,
        int opIndex
    ) internal pure returns (uint, uint64, uint) {
        uint numAssets;
        uint assetGuid;
        uint64 assetGuid64;
        uint bytesToRead;
        uint numOutputs;
        uint output_value;
        uint maxVal = 2 ** 64;
        (numAssets, pos) = parseCompactSize(txBytes, pos);

        for (uint assetIndex = 0; assetIndex < numAssets; assetIndex++) {
            if (assetIndex == 0) {
                (assetGuid, pos) = parseVarInt(txBytes, pos, maxVal);
                assetGuid64 = uint64(assetGuid);
                (numOutputs, pos) = parseCompactSize(txBytes, pos);
                for (uint i = 0; i < numOutputs; i++) {
                    (bytesToRead, pos) = parseCompactSize(txBytes, pos);
                    if (int(bytesToRead) == opIndex) {
                        (output_value, pos) = parseVarInt(txBytes, pos, maxVal);
                    } else {
                        (, pos) = parseVarInt(txBytes, pos, maxVal);
                    }
                }
                if (opIndex >= 0) {
                    require(
                        output_value > 0,
                        "#SyscoinRelay parseFirstAssetCommitmentInTx(): output index not found"
                    );
                    output_value = DecompressAmount(uint64(output_value));
                }
            } else {
                (, pos) = parseVarInt(txBytes, pos, maxVal);
                (numOutputs, pos) = parseCompactSize(txBytes, pos);
                for (uint i = 0; i < numOutputs; i++) {
                    (, pos) = parseCompactSize(txBytes, pos);
                    (, pos) = parseVarInt(txBytes, pos, maxVal);
                }
            }
        }
        return (output_value, assetGuid64, pos);
    }

    // parse the burn transaction to find output_value, destination address, and assetGuid
    function scanBurnTx(
        bytes memory txBytes,
        uint opIndex,
        uint pos
    )
        public
        pure
        returns (
            uint output_value,
            address destinationAddress,
            uint64 assetGuid
        )
    {
        uint numBytesInAddress;
        (output_value, assetGuid, pos) = parseFirstAssetCommitmentInTx(
            txBytes,
            pos,
            int(opIndex)
        );
        // Now read the next opcode for the Ethereum address
        (numBytesInAddress, pos) = getOpcode(txBytes, pos);
        require(
            numBytesInAddress == 0x14,
            "#SyscoinRelay scanBurnTx(): Invalid destinationAddress"
        );
        destinationAddress = readEthereumAddress(txBytes, pos);
    }

    function parseBurnTx(
        bytes memory txBytes
    )
        public
        pure
        returns (
            uint errorCode,
            uint output_value,
            address destinationAddress,
            uint64 assetGuid
        )
    {
        uint32 version;
        uint pos = 0;
        uint opIndex = 0;
        version = bytesToUint32Flipped(txBytes, pos);
        if (version != SYSCOIN_TX_VERSION_ALLOCATION_BURN_TO_NEVM) {
            return (ERR_PARSE_TX_SYS, 0, address(0), 0);
        }
        (opIndex, pos) = getOpReturnPos(txBytes, 4);
        (output_value, destinationAddress, assetGuid) = scanBurnTx(
            txBytes,
            opIndex,
            pos
        );
        return (0, output_value, destinationAddress, assetGuid);
    }

        (
            uint errorCode,
            uint value,
            address destinationAddress,
            uint64 assetGuid
        ) = parseBurnTx(_txBytes);
        if (errorCode != 0) {
            emit RelayTransaction(bytes32(txHash), errorCode);
            return errorCode;
        }

        // pass assetGuid
        syscoinVaultManager.processTransaction(
            txHash,
            value,
            destinationAddress,
            assetGuid
        );
        return value;
    }

================================================================================
2. syscoin/syscoin src/primitives/transaction.cpp — CMutableTransaction::LoadAssets()
   Note the absence of any check that two commitments do not name the same output, and the plain assignment
   that lets a later commitment overwrite an earlier one.
================================================================================

void CMutableTransaction::LoadAssets()
{
    if(HasAssets()) {
        CAssetAllocation allocation(*this);
        if(allocation.IsNull()) {
            throw std::ios_base::failure("Unknown asset data");
        }
        if(allocation.voutAssets.empty()) {
            throw std::ios_base::failure("asset empty map");
        }
        const size_t nVoutSize = vout.size();
        for(const auto &it: allocation.voutAssets) {
            const uint64_t &nAsset = it.key;
            if(it.values.empty()) {
                throw std::ios_base::failure("asset empty outputs");
            }
            for(const auto& voutAsset: it.values) {
                const uint32_t& nOut = voutAsset.n;
                if(nOut >= nVoutSize) {
                    throw std::ios_base::failure("asset vout out of range");
                }
                if(!MoneyRange(voutAsset.nValue)) {
                    throw std::ios_base::failure("asset vout value out of range");
                }
                // store in vout
                CAssetCoinInfo& coinInfo = vout[nOut].assetInfo;
                coinInfo.nAsset = nAsset;
                coinInfo.nValue = voutAsset.nValue;
            }
        }       
    }
}


================================================================================
3. Why these two readings differ, precisely
================================================================================

  Relay      for assetIndex == 0 it parses assetGuid and looks for the output index it was given; every later
             commitment is walked over without recording its assetGuid ("else { (, pos) = parseVarInt(...) }"). The
             first commitment is authoritative by construction — hence the function's name.
  Core       LoadAssets() iterates all commitments and writes vout[nOut].assetInfo = {nAsset, nValue}. Two
             commitments naming the same nOut overwrite each other, so the output carries the asset of the
             last commitment while the amount of the earlier one is simply replaced.
  Bridge     the relay passes its assetGuid to SyscoinVaultManager.processTransaction; 123456 is native SYS, so
             the vault releases native SYS for a transaction the node considers a custom-asset burn.
