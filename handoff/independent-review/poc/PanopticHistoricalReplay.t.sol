// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @dev Minimal Foundry cheatcode interface; this PoC intentionally has no
/// forge-std or Panoptic source dependency. It calls the historical mainnet
/// helper bytecode on a local fork and never broadcasts a transaction.
interface Vm {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }

    function envOr(string calldata name, string calldata defaultValue) external view returns (string memory value);
    function createSelectFork(string calldata urlOrAlias, uint256 blockNumber) external returns (uint256 forkId);
    function createSelectFork(string calldata urlOrAlias, bytes32 txHash) external returns (uint256 forkId);
    function prank(address msgSender, address txOrigin) external;
    function recordLogs() external;
    function getRecordedLogs() external view returns (Log[] memory logs);
    function skip(bool skipTest, string calldata reason) external;
    function txGasPrice(uint256 newGasPrice) external;
}

interface IERC20Balance {
    function balanceOf(address account) external view returns (uint256);
}

interface IERC1155Balance {
    function balanceOf(address account, uint256 id) external view returns (uint256);
}

interface IHistoricalHelper {
    function run(address pool) external;
}

/// @notice Local-only replay and balance-delta checks for Panoptic tx
///         0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d.
/// @dev The exact-state replay forks immediately before the target tx (with its
///      38 same-block predecessors applied), then locally calls the same
///      deployed helper with the original sender and tx.origin. The helper has
///      no code at block 26660514; a separate test records that boundary.
contract PanopticHistoricalReplayTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    uint256 private constant FORK_BLOCK = 26_660_514;
    uint256 private constant TARGET_BLOCK = 26_660_515;
    uint256 private constant TARGET_TIMESTAMP = 1_797_636_395;
    uint256 private constant TARGET_GAS_PRICE = 179_441_363;

    bytes32 private constant TARGET_TX_HASH = 0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d;

    address private constant SENDER_AND_BENEFICIARY = 0xaDAA9dE625C73eC8565290497A532ce9af2Fa798;
    address private constant HELPER = 0x5714e9f17EA7660450F03F241574ef6D05940163;
    address private constant PANOPTIC_POOL = 0x00000000000011a63e9aDe4C4983F3Da97D2ca9D;
    address private constant SFPM = 0x0000000000000190c42e22C0f3b72bb8f988b0e6;
    address private constant BALANCER_VAULT = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
    address private constant UNISWAP_V3_POOL = 0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640;
    address private constant USDC = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address private constant WETH = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;

    uint256 private constant DIRECT_SFPM_ID = 5_085_947_457_160_003_752_835_074_278_109;
    uint256 private constant DIRECT_MINT_SIZE = 850_000;
    uint256 private constant DIRECT_MINT_CALLS = 30;
    uint256 private constant DIRECT_MINTED_SIZE = 25_500_000;

    uint256 private constant T0_ID = 5_085_947_447_530_803_346_358_688_334_557;
    bytes32 private constant PREMIUM_SETTLED_TOPIC = keccak256("PremiumSettled(address,uint256,uint256,int256)");

    int256 private constant EXPECTED_BENEFICIARY_USDC = 209_250_294_964;
    int256 private constant EXPECTED_PANOPTIC_USDC = -161_461_859_187;
    int256 private constant EXPECTED_UNISWAP_USDC = -47_788_435_777;
    int256 private constant EXPECTED_PANOPTIC_WETH = -33_044_247_991_199_189_143;
    int256 private constant EXPECTED_UNISWAP_WETH = 33_044_247_991_199_189_143;

    bytes32 private constant TRANSFER_SINGLE_TOPIC =
        keccak256("TransferSingle(address,address,address,uint256,uint256)");

    struct BalanceSnapshot {
        uint256 beneficiaryUsdc;
        uint256 beneficiaryWeth;
        uint256 helperUsdc;
        uint256 helperWeth;
        uint256 vaultUsdc;
        uint256 vaultWeth;
        uint256 panopticUsdc;
        uint256 panopticWeth;
        uint256 uniswapUsdc;
        uint256 uniswapWeth;
        uint256 directSfpmPosition;
    }

    struct FlowDelta {
        int256 beneficiaryUsdc;
        int256 beneficiaryWeth;
        int256 helperUsdc;
        int256 helperWeth;
        int256 vaultUsdc;
        int256 vaultWeth;
        int256 panopticUsdc;
        int256 panopticWeth;
        int256 uniswapUsdc;
        int256 uniswapWeth;
        uint256 directMintCalls;
        uint256 directMintedSize;
    }

    event ReplayObserved(
        int256 beneficiaryUsdc,
        int256 beneficiaryWeth,
        int256 helperUsdc,
        int256 helperWeth,
        int256 panopticUsdc,
        int256 panopticWeth,
        int256 uniswapUsdc,
        int256 uniswapWeth,
        int256 vaultUsdc,
        int256 vaultWeth,
        uint256 directMintCalls,
        uint256 directMintedSize
    );

    /// @notice Reproduces one candidate per-leg uint256/Q64 accumulator calculation.
    /// @dev This pure test does not model _calculateAccumulatedPremia or _getAvailablePremium,
    ///      and does not establish that the resulting delta produced the traced RiskEngine input.
    function test_ReplayAccumulatorMismatchWrapsToNegativePremium() external pure {
        uint256 currentAccumulator = 3_325_100_513_930_556;
        uint256 t0Snapshot = 3_325_100_513_941_325;
        uint256 t0Liquidity = 10_277_901_749_842_989;

        uint256 deltaPerLiquidity;
        unchecked {
            deltaPerLiquidity = ((currentAccumulator - t0Snapshot) * t0Liquidity) / 2 ** 64;
        }
        int128 signedPerLegDelta = int128(int256(deltaPerLiquidity));
        require(signedPerLegDelta == -7, "trace delta did not wrap to -7 wei");

        uint256 packedNegativePerLegDelta = uint256(uint128(signedPerLegDelta)) << 128;
        require(packedNegativePerLegDelta >> 128 == type(uint128).max - 6, "negative per-leg delta packing mismatch");
    }

    /// @notice Confirms the requested base fork is Ethereum mainnet block 26660514.
    function test_ForkAnchorIsMainnetBlock26660514() external {
        string memory rpc = vm.envOr("ETH_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true, "Set ETH_RPC_URL to a historical Ethereum mainnet RPC");
            return;
        }

        vm.createSelectFork(rpc, FORK_BLOCK);
        require(block.chainid == 1, "fork is not Ethereum mainnet");
        require(block.number == FORK_BLOCK, "wrong fork block");
        _requireProtocolCode();
    }

    /// @notice Confirms why the helper cannot be called directly from the
    ///         requested prior-block state: its runtime code is absent there.
    function test_HelperIsNotDeployedAtBlock26660514() external {
        string memory rpc = vm.envOr("ETH_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true, "Set ETH_RPC_URL to a historical Ethereum mainnet RPC");
            return;
        }

        vm.createSelectFork(rpc, FORK_BLOCK);
        require(block.chainid == 1, "fork is not Ethereum mainnet");
        require(block.number == FORK_BLOCK, "wrong fork block");
        require(HELPER.code.length == 0, "expected helper code absent at block 26660514");
    }

    /// @notice Replays the helper call from the exact pre-transaction state on
    ///         a local fork. Foundry first applies the 38 earlier transactions
    ///         in block 26660515; this call then uses the original sender and
    ///         tx.origin, but not the original signed transaction envelope.
    function test_ReplayHelperFromExactPrestate() external {
        string memory rpc = vm.envOr("ETH_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true, "Set ETH_RPC_URL to a historical Ethereum mainnet RPC");
            return;
        }

        vm.createSelectFork(rpc, TARGET_TX_HASH);
        require(block.chainid == 1, "fork is not Ethereum mainnet");
        require(block.number == TARGET_BLOCK, "target-tx fork is not at target block");
        require(block.timestamp == TARGET_TIMESTAMP, "unexpected target block timestamp");
        _requireProtocolCode();
        require(HELPER.code.length != 0, "historical helper not deployed before target tx");
        vm.txGasPrice(TARGET_GAS_PRICE);

        BalanceSnapshot memory before_ = _snapshot();
        vm.recordLogs();
        vm.prank(SENDER_AND_BENEFICIARY, SENDER_AND_BENEFICIARY);
        IHistoricalHelper(HELPER).run(PANOPTIC_POOL);
        Vm.Log[] memory logs = vm.getRecordedLogs();
        BalanceSnapshot memory after_ = _snapshot();

        FlowDelta memory delta = _buildDelta(before_, after_, logs);
        _assertCommonFlow(delta, before_, after_);
        _assertExactTargetLedger(delta);
        _assertT0PremiumSettlement(logs);
        _emitObserved(delta);
    }

    /// @notice The target emits this event while advancing T0's premium snapshot.
    function _assertT0PremiumSettlement(Vm.Log[] memory logs) private pure {
        bytes32 helperTopic = bytes32(uint256(uint160(HELPER)));
        bytes32 t0Topic = bytes32(T0_ID);

        for (uint256 i; i < logs.length; ++i) {
            Vm.Log memory entry = logs[i];
            if (
                entry.emitter != PANOPTIC_POOL || entry.topics.length != 3 || entry.topics[0] != PREMIUM_SETTLED_TOPIC
                    || entry.topics[1] != helperTopic || entry.topics[2] != t0Topic
            ) continue;

            (uint256 legIndex, int256 packedSettledAmounts) = abi.decode(entry.data, (uint256, int256));
            uint256 settledAmounts = uint256(packedSettledAmounts);
            require(legIndex == 0, "unexpected T0 settled leg");
            require(uint128(settledAmounts) == 2_777, "T0 USDC premium mismatch");
            require(uint128(settledAmounts >> 128) == 1_852_633_519_162, "T0 WETH premium mismatch");
            return;
        }

        revert("missing T0 PremiumSettled event");
    }

    function _requireProtocolCode() private view {
        require(PANOPTIC_POOL.code.length != 0, "historical Panoptic pool has no code");
        require(SFPM.code.length != 0, "historical SFPM has no code");
        require(USDC.code.length != 0 && WETH.code.length != 0, "historical token code missing");
    }

    function _snapshot() private view returns (BalanceSnapshot memory s) {
        IERC20Balance usdc = IERC20Balance(USDC);
        IERC20Balance weth = IERC20Balance(WETH);

        s.beneficiaryUsdc = usdc.balanceOf(SENDER_AND_BENEFICIARY);
        s.beneficiaryWeth = weth.balanceOf(SENDER_AND_BENEFICIARY);
        s.helperUsdc = usdc.balanceOf(HELPER);
        s.helperWeth = weth.balanceOf(HELPER);
        s.vaultUsdc = usdc.balanceOf(BALANCER_VAULT);
        s.vaultWeth = weth.balanceOf(BALANCER_VAULT);
        s.panopticUsdc = usdc.balanceOf(PANOPTIC_POOL);
        s.panopticWeth = weth.balanceOf(PANOPTIC_POOL);
        s.uniswapUsdc = usdc.balanceOf(UNISWAP_V3_POOL);
        s.uniswapWeth = weth.balanceOf(UNISWAP_V3_POOL);
        s.directSfpmPosition = IERC1155Balance(SFPM).balanceOf(HELPER, DIRECT_SFPM_ID);
    }

    function _buildDelta(BalanceSnapshot memory before_, BalanceSnapshot memory after_, Vm.Log[] memory logs)
        private
        pure
        returns (FlowDelta memory d)
    {
        d.beneficiaryUsdc = _signedDelta(before_.beneficiaryUsdc, after_.beneficiaryUsdc);
        d.beneficiaryWeth = _signedDelta(before_.beneficiaryWeth, after_.beneficiaryWeth);
        d.helperUsdc = _signedDelta(before_.helperUsdc, after_.helperUsdc);
        d.helperWeth = _signedDelta(before_.helperWeth, after_.helperWeth);
        d.vaultUsdc = _signedDelta(before_.vaultUsdc, after_.vaultUsdc);
        d.vaultWeth = _signedDelta(before_.vaultWeth, after_.vaultWeth);
        d.panopticUsdc = _signedDelta(before_.panopticUsdc, after_.panopticUsdc);
        d.panopticWeth = _signedDelta(before_.panopticWeth, after_.panopticWeth);
        d.uniswapUsdc = _signedDelta(before_.uniswapUsdc, after_.uniswapUsdc);
        d.uniswapWeth = _signedDelta(before_.uniswapWeth, after_.uniswapWeth);

        require(after_.directSfpmPosition >= before_.directSfpmPosition, "SFPM position balance decreased");
        d.directMintedSize = after_.directSfpmPosition - before_.directSfpmPosition;
        uint256 logMintedSize;
        (d.directMintCalls, logMintedSize) = _countDirectMints(logs);
        require(d.directMintedSize == logMintedSize, "SFPM balance/log mint mismatch");
    }

    function _assertCommonFlow(FlowDelta memory d, BalanceSnapshot memory before_, BalanceSnapshot memory after_)
        private
        pure
    {
        require(d.beneficiaryUsdc > 0, "beneficiary received no USDC");
        require(d.beneficiaryWeth == 0, "unexpected beneficiary WETH delta");
        require(d.helperUsdc == 0 && d.helperWeth == 0, "helper retained USDC/WETH");
        require(d.vaultUsdc == 0 && d.vaultWeth == 0, "flash-loan vault not repaid exactly");
        require(d.panopticUsdc + d.uniswapUsdc + d.beneficiaryUsdc == 0, "USDC ledger does not close");
        require(d.panopticWeth + d.uniswapWeth == 0, "WETH Panoptic/Uniswap deltas do not net to zero");
        require(d.directMintCalls == DIRECT_MINT_CALLS, "unexpected direct SFPM mint count");
        require(d.directMintedSize == DIRECT_MINTED_SIZE, "unexpected direct SFPM minted size");

        // Keep parameters used in the balance-delta assertions explicit in the trace.
        require(
            after_.directSfpmPosition - before_.directSfpmPosition == d.directMintedSize, "SFPM balance delta mismatch"
        );
    }

    function _assertExactTargetLedger(FlowDelta memory d) private pure {
        require(d.beneficiaryUsdc == EXPECTED_BENEFICIARY_USDC, "beneficiary USDC delta mismatch");
        require(d.beneficiaryWeth == 0, "beneficiary WETH delta mismatch");
        require(d.helperUsdc == 0 && d.helperWeth == 0, "helper delta mismatch");
        require(d.vaultUsdc == 0 && d.vaultWeth == 0, "Balancer vault delta mismatch");
        require(d.panopticUsdc == EXPECTED_PANOPTIC_USDC, "Panoptic USDC delta mismatch");
        require(d.uniswapUsdc == EXPECTED_UNISWAP_USDC, "Uniswap USDC delta mismatch");
        require(d.panopticWeth == EXPECTED_PANOPTIC_WETH, "Panoptic WETH delta mismatch");
        require(d.uniswapWeth == EXPECTED_UNISWAP_WETH, "Uniswap WETH delta mismatch");
    }

    function _countDirectMints(Vm.Log[] memory logs) private pure returns (uint256 callCount, uint256 totalSize) {
        bytes32 helperTopic = bytes32(uint256(uint160(HELPER)));
        bytes32 zeroTopic = bytes32(0);

        for (uint256 i; i < logs.length; ++i) {
            Vm.Log memory entry = logs[i];
            if (entry.emitter != SFPM || entry.topics.length != 4) continue;
            if (entry.topics[0] != TRANSFER_SINGLE_TOPIC) continue;
            if (entry.topics[1] != helperTopic || entry.topics[2] != zeroTopic || entry.topics[3] != helperTopic) {
                continue;
            }

            (uint256 id, uint256 amount) = abi.decode(entry.data, (uint256, uint256));
            if (id == DIRECT_SFPM_ID && amount == DIRECT_MINT_SIZE) {
                ++callCount;
                totalSize += amount;
            }
        }
    }

    function _emitObserved(FlowDelta memory d) private {
        emit ReplayObserved(
            d.beneficiaryUsdc,
            d.beneficiaryWeth,
            d.helperUsdc,
            d.helperWeth,
            d.panopticUsdc,
            d.panopticWeth,
            d.uniswapUsdc,
            d.uniswapWeth,
            d.vaultUsdc,
            d.vaultWeth,
            d.directMintCalls,
            d.directMintedSize
        );
    }

    function _signedDelta(uint256 before_, uint256 after_) private pure returns (int256) {
        if (after_ >= before_) return int256(after_ - before_);
        return -int256(before_ - after_);
    }
}
