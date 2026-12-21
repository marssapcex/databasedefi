// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {PanopticHelper, IHelperERC20} from "../src/attacker/PanopticHelper.sol";

interface HelperVm {
    function envOr(string calldata name, string calldata defaultValue) external view returns (string memory value);
    function createSelectFork(string calldata urlOrAlias, bytes32 txHash) external returns (uint256 forkId);
    function prank(address msgSender, address txOrigin) external;
    function skip(bool skipTest, string calldata reason) external;
}

/// @notice Compile-time and encoding checks for the supplied helper reconstruction.
/// @dev These tests do not execute or claim to replay the historical attack.
contract PanopticHelperReconstructionTest {
    HelperVm private constant vm = HelperVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant OWNER = 0xaDAA9dE625C73eC8565290497A532ce9af2Fa798;
    address private constant PANOPTIC_POOL = 0x00000000000011a63e9aDe4C4983F3Da97D2ca9D;
    address private constant USDC = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address private constant WETH = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;
    bytes32 private constant TARGET_TX_HASH = 0x374992939e993607f34e942c1ff30ac543eeb797d0524e73b6825ada5e2bc45d;

    uint256 private constant POOL_ID = 0x000a0888e6a0c2dd;
    int24 private constant STRIKE = 203_090;

    uint256 private constant T0 = 5_085_947_447_530_803_346_358_688_334_557;
    uint256 private constant T1 = 5_085_947_447_641_483_810_800_945_644_253;
    uint256 private constant T2 = 5_085_947_447_789_057_763_390_622_057_181;
    uint256 private constant D = 5_085_947_457_160_003_752_835_074_278_109;
    uint256 private constant T3 = 15_345_046_580_992_252_224_456_409_821;
    uint256 private constant T4 = 15_345_056_044_171_962_037_456_388_829;

    PanopticHelper private helper = new PanopticHelper();

    /// @dev Opt-in execution of the reconstructed source, not the deployed helper.
    ///      No archive RPC is configured in the offline workspace, so this test
    ///      presently skips and must not be cited as a successful replay.
    function test_ReconstructedHelperRunOnExactPrestate() external {
        string memory rpc = vm.envOr("ETH_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true, "Set ETH_RPC_URL to a historical Ethereum mainnet RPC");
            return;
        }

        vm.createSelectFork(rpc, TARGET_TX_HASH);
        require(block.chainid == 1, "fork is not Ethereum mainnet");
        PanopticHelper reconstructed = new PanopticHelper();
        uint256 ownerUsdcBefore = IHelperERC20(USDC).balanceOf(OWNER);
        uint256 ownerWethBefore = IHelperERC20(WETH).balanceOf(OWNER);

        vm.prank(OWNER, OWNER);
        reconstructed.run(PANOPTIC_POOL);

        uint256 ownerUsdcAfter = IHelperERC20(USDC).balanceOf(OWNER);
        require(ownerUsdcAfter >= ownerUsdcBefore, "owner USDC decreased");
        require(ownerUsdcAfter - ownerUsdcBefore == 209_250_294_964, "owner USDC flow");
        require(IHelperERC20(WETH).balanceOf(OWNER) == ownerWethBefore, "owner WETH flow");
        require(IHelperERC20(USDC).balanceOf(address(reconstructed)) == 0, "helper USDC residue");
        require(IHelperERC20(WETH).balanceOf(address(reconstructed)) == 0, "helper WETH residue");
    }

    function test_RoundingReconstructionAndPublicTicks() external view {
        require(helper.nearestSpacing(203_093, 10) == STRIKE, "callback slot0 tick");
        require(helper.nearestSpacing(203_086, 10) == STRIKE, "risk-engine calldata tick");
        require(helper.nearestSpacing(203_085, 10) == STRIKE, "positive tie");
        require(helper.nearestSpacing(203_084, 10) == 203_080, "positive down");
        require(helper.nearestSpacing(-15, 10) == -10, "negative tie");
        require(helper.nearestSpacing(-16, 10) == -20, "negative floor");
        require(helper.nearestSpacing(-14, 10) == -10, "negative truncation guard");
    }

    function test_TokenIdsMatchTraceCalldata() external view {
        require(helper.leg(2, 0, 0, 0, 4, STRIKE, uint64(POOL_ID)) == T0, "T0");
        require(helper.leg(5, 0, 0, 0, 4, STRIKE, uint64(POOL_ID)) == T1, "T1");
        require(helper.leg(9, 0, 0, 0, 4, STRIKE, uint64(POOL_ID)) == T2, "T2");
        require(helper.leg(7, 0, 0, 1, 4, STRIKE, uint64(POOL_ID)) == D, "direct mint");
        require(helper.leg(1, 0, 0, 0, 0, STRIKE, uint64(POOL_ID)) == T3, "T3");
        require(helper.leg(1, 1, 0, 1, 0, STRIKE, uint64(POOL_ID)) == T4, "T4");
    }

    function test_PoolKeyAndMintEncodingMatchTraceAbi() external view {
        bytes memory key = helper.poolKey();
        require(key.length == 32, "pool key word count");
        require(abi.decode(key, (address)) == 0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640, "pool address");

        bytes memory mint =
            abi.encodeWithSelector(bytes4(0x41a058ef), key, T0, uint128(400_000_000), int24(-800_000), int24(800_000));
        (bytes4 selector, bytes memory args) = _split(mint);
        require(selector == bytes4(0x41a058ef), "mint selector");
        (bytes memory decodedKey, uint256 id, uint128 size, int24 low, int24 high) =
            abi.decode(args, (bytes, uint256, uint128, int24, int24));
        require(keccak256(decodedKey) == keccak256(key), "mint key");
        require(id == T0 && size == 400_000_000, "mint id/size");
        require(low == -800_000 && high == 800_000, "mint limits");

        bytes memory dispatch = abi.encodeWithSelector(
            bytes4(0xc25813aa), _one(T0), _one(T0), _size(400_000_000), _limits(), true, uint256(0)
        );
        (selector, args) = _split(dispatch);
        require(selector == bytes4(0xc25813aa), "dispatch selector");
        (
            uint256[] memory touched,
            uint256[] memory open,
            uint128[] memory sizes,
            int24[3][] memory limits,
            bool usePremia,
            uint256 builder
        ) = abi.decode(args, (uint256[], uint256[], uint128[], int24[3][], bool, uint256));
        require(touched.length == 1 && touched[0] == T0, "dispatch touched");
        require(open.length == 1 && open[0] == T0 && sizes[0] == 400_000_000, "dispatch open/size");
        require(limits.length == 1 && limits[0][0] == -800_000 && limits[0][1] == 800_000, "dispatch limits");
        require(usePremia && builder == 0, "dispatch flags");
    }

    function test_TraceDerivedWithdrawalAndSurplusAmounts() external view {
        // Width-0 dispatch sizes before T3/T4, using the two pre-dispatch snapshots.
        require(helper.surplusAmount(371_891_329_215, 21_250_457_722, 170_000_000_000) == 180_640_871_493, "T3");
        require(
            helper.surplusAmount(142_017_498_303_980_130_092, 14_750_355_823_452_165_727, 80 ether)
                == 47_267_142_480_527_964_365,
            "T4"
        );

        // USDC action 1341: min(371797993010, 371891329215 - 2 - 21252295411).
        require(helper.withdrawAmount(371_891_329_215, 21_252_295_411, 371_797_993_010) == 350_639_033_802, "USDC");
        // WETH action 1407: the available collateral is below assetsOf.
        require(
            helper.withdrawAmount(142_017_498_303_980_130_092, 14_751_264_196_073_558_376, 141_483_660_852_819_136_575)
                == 127_266_234_107_906_571_714,
            "WETH"
        );
    }

    function test_RouterTupleAndFlashLoanSelectors() external pure {
        // exactInputSingle tuple observed after the historical helper's run().
        bytes memory router = _routerCalldata();
        (bytes4 selector, bytes memory args) = _split(router);
        require(selector == bytes4(0x414bf389), "router selector");
        (
            address tokenIn,
            address tokenOut,
            uint24 fee,
            address recipient,
            uint256 deadline,
            uint256 amountIn,
            uint256 amountOutMinimum,
            uint160 limit
        ) = abi.decode(args, (address, address, uint24, address, uint256, uint256, uint256, uint160));
        require(tokenIn == 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2, "router tokenIn");
        require(tokenOut == 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48, "router tokenOut");
        require(fee == 500 && recipient == 0x5714e9f17EA7660450F03F241574ef6D05940163, "router fee/recipient");
        require(deadline == 1_797_636_395 && amountIn == 32_190_442_507_300_897_848, "router deadline/amount");
        require(amountOutMinimum == 0 && limit == 0, "router minimum/limit");

        require(
            bytes4(keccak256("flashLoan(address,address[],uint256[],bytes)")) == bytes4(0x5c38449e), "flash selector"
        );
        require(
            bytes4(keccak256("receiveFlashLoan(address[],uint256[],uint256[],bytes)")) == bytes4(0xf04f2707),
            "callback selector"
        );
        require(bytes4(keccak256("withdraw(uint256,address,address,uint256[],bool)")) == bytes4(0xe51161ba), "withdraw");
        require(bytes4(keccak256("run(address)")) == bytes4(0x522bb704), "run");
        require(bytes4(keccak256("deposit(uint256,address)")) == bytes4(0x6e553f65), "deposit");
        require(bytes4(keccak256("swap(address,bool,int256,uint160,bytes)")) == bytes4(0x128acb08), "swap");
    }

    function _routerCalldata() private pure returns (bytes memory) {
        RouterTuple memory p = RouterTuple({
            tokenIn: 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2,
            tokenOut: 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48,
            fee: 500,
            recipient: 0x5714e9f17EA7660450F03F241574ef6D05940163,
            deadline: 1_797_636_395,
            amountIn: 32_190_442_507_300_897_848,
            amountOutMinimum: 0,
            sqrtPriceLimitX96: 0
        });
        return abi.encodeWithSelector(bytes4(0x414bf389), p);
    }

    struct RouterTuple {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    function _split(bytes memory data) private pure returns (bytes4 selector, bytes memory args) {
        require(data.length >= 4, "calldata");
        selector = bytes4(data);
        args = new bytes(data.length - 4);
        for (uint256 i = 4; i < data.length; ++i) {
            args[i - 4] = data[i];
        }
    }

    function _one(uint256 id) private pure returns (uint256[] memory a) {
        a = new uint256[](1);
        a[0] = id;
    }

    function _size(uint128 size) private pure returns (uint128[] memory a) {
        a = new uint128[](1);
        a[0] = size;
    }

    function _limits() private pure returns (int24[3][] memory a) {
        a = new int24[3][](1);
        a[0] = [int24(-800_000), int24(800_000), int24(0)];
    }
}
