// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/******************************************************************************\
* Author: Nick Mudge <nick@perfectabstractions.com> (https://twitter.com/mudgen)
* EIP-2535 Diamonds: https://eips.ethereum.org/EIPS/eip-2535
/******************************************************************************/

interface IDiamondCut {
  enum FacetCutAction {
    Add,
    Replace,
    Remove
  }
  // Add=0, Replace=1, Remove=2

  struct FacetCut {
    address facetAddress;
    FacetCutAction action;
    bytes4[] functionSelectors;
  }

  /// @notice Add/replace/remove any number of functions and optionally execute
  ///         a function with delegatecall
  /// @param _diamondCut Contains the facet addresses and function selectors
  /// @param _init The address of the contract or facet to execute _calldata
  /// @param _calldata A function call, including function selector and arguments
  ///                  _calldata is executed with delegatecall on _init
  function diamondCut(
    FacetCut[] calldata _diamondCut,
    address _init,
    bytes calldata _calldata
  ) external;

  event DiamondCut(FacetCut[] _diamondCut, address _init, bytes _calldata);
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/******************************************************************************\
* Author: Nick Mudge <nick@perfectabstractions.com> (https://twitter.com/mudgen)
* EIP-2535 Diamonds: https://eips.ethereum.org/EIPS/eip-2535
/******************************************************************************/

// A loupe is a small magnifying glass used to look at diamonds.
// These functions look at diamonds
interface IDiamondLoupe {
  /// These functions are expected to be called frequently
  /// by tools.

  struct Facet {
    address facetAddress;
    bytes4[] functionSelectors;
  }

  /// @notice Gets all facet addresses and their four byte function selectors.
  /// @return facets_ Facet
  function facets() external view returns (Facet[] memory facets_);

  /// @notice Gets all the function selectors supported by a specific facet.
  /// @param _facet The facet address.
  /// @return facetFunctionSelectors_
  function facetFunctionSelectors(
    address _facet
  ) external view returns (bytes4[] memory facetFunctionSelectors_);

  /// @notice Get all the facet addresses used by a diamond.
  /// @return facetAddresses_
  function facetAddresses() external view returns (address[] memory facetAddresses_);

  /// @notice Gets the facet that supports the given selector.
  /// @dev If facet is not found return address(0).
  /// @param _functionSelector The function selector.
  /// @return facetAddress_ The facet address.
  function facetAddress(bytes4 _functionSelector) external view returns (address facetAddress_);
}
// SPDX-License-Identifier: MIT
pragma solidity 0.8.21;

abstract contract Errors {
  error AlreadyInitialized();
}
// SPDX-License-Identifier: MIT
pragma solidity 0.8.21;

/******************************************************************************\
* Author: Nick Mudge <nick@perfectabstractions.com> (https://twitter.com/mudgen)
* EIP-2535 Diamonds: https://eips.ethereum.org/EIPS/eip-2535
/******************************************************************************/
import {IDiamondCut} from '../interfaces/IDiamondCut.sol';

// Remember to add the loupe functions from DiamondLoupeFacet to the diamond.
// The loupe functions are required by the EIP2535 Diamonds standard

error InitializationFunctionReverted(address _initializationContractAddress, bytes _calldata);

library LibDiamond {
  bytes32 constant DIAMOND_STORAGE_POSITION = keccak256('diamond.standard.diamond.storage');

  struct FacetAddressAndPosition {
    address facetAddress;
    uint96 functionSelectorPosition; // position in facetFunctionSelectors.functionSelectors array
  }

  struct FacetFunctionSelectors {
    bytes4[] functionSelectors;
    uint256 facetAddressPosition; // position of facetAddress in facetAddresses array
  }

  struct DiamondStorage {
    // maps function selector to the facet address and
    // the position of the selector in the facetFunctionSelectors.selectors array
    mapping(bytes4 => FacetAddressAndPosition) selectorToFacetAndPosition;
    // maps facet addresses to function selectors
    mapping(address => FacetFunctionSelectors) facetFunctionSelectors;
    // facet addresses
    address[] facetAddresses;
    address contractOwner;
  }

  function diamondStorage() internal pure returns (DiamondStorage storage ds) {
    bytes32 position = DIAMOND_STORAGE_POSITION;
    assembly {
      ds.slot := position
    }
  }

  event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

  function setContractOwner(address _newOwner) internal {
    DiamondStorage storage ds = diamondStorage();
    address previousOwner = ds.contractOwner;
    ds.contractOwner = _newOwner;
    emit OwnershipTransferred(previousOwner, _newOwner);
  }

  function contractOwner() internal view returns (address contractOwner_) {
    contractOwner_ = diamondStorage().contractOwner;
  }

  function enforceIsContractOwner() internal view {
    require(msg.sender == diamondStorage().contractOwner, 'LibDiamond: Must be contract owner');
  }

  event DiamondCut(IDiamondCut.FacetCut[] _diamondCut, address _init, bytes _calldata);

  // Internal function version of diamondCut
  function diamondCut(
    IDiamondCut.FacetCut[] memory _diamondCut,
    address _init,
    bytes memory _calldata
  ) internal {
    for (uint256 facetIndex; facetIndex < _diamondCut.length; facetIndex++) {
      IDiamondCut.FacetCutAction action = _diamondCut[facetIndex].action;
      if (action == IDiamondCut.FacetCutAction.Add) {
        addFunctions(
          _diamondCut[facetIndex].facetAddress,
          _diamondCut[facetIndex].functionSelectors
        );
      } else if (action == IDiamondCut.FacetCutAction.Replace) {
        replaceFunctions(
          _diamondCut[facetIndex].facetAddress,
          _diamondCut[facetIndex].functionSelectors
        );
      } else if (action == IDiamondCut.FacetCutAction.Remove) {
        removeFunctions(
          _diamondCut[facetIndex].facetAddress,
          _diamondCut[facetIndex].functionSelectors
        );
      } else {
        revert('LibDiamondCut: Incorrect FacetCutAction');
      }
    }
    emit DiamondCut(_diamondCut, _init, _calldata);
    initializeDiamondCut(_init, _calldata);
  }

  function addFunctions(address _facetAddress, bytes4[] memory _functionSelectors) internal {
    require(_functionSelectors.length > 0, 'LibDiamondCut: No selectors in facet to cut');
    DiamondStorage storage ds = diamondStorage();
    require(_facetAddress != address(0), "LibDiamondCut: Add facet can't be address(0)");
    uint96 selectorPosition = uint96(
      ds.facetFunctionSelectors[_facetAddress].functionSelectors.length
    );
    // add new facet address if it does not exist
    if (selectorPosition == 0) {
      addFacet(ds, _facetAddress);
    }
    for (uint256 selectorIndex; selectorIndex < _functionSelectors.length; selectorIndex++) {
      bytes4 selector = _functionSelectors[selectorIndex];
      address oldFacetAddress = ds.selectorToFacetAndPosition[selector].facetAddress;
      require(
        oldFacetAddress == address(0),
        "LibDiamondCut: Can't add function that already exists"
      );
      addFunction(ds, selector, selectorPosition, _facetAddress);
      selectorPosition++;
    }
  }

  function replaceFunctions(address _facetAddress, bytes4[] memory _functionSelectors) internal {
    require(_functionSelectors.length > 0, 'LibDiamondCut: No selectors in facet to cut');
    DiamondStorage storage ds = diamondStorage();
    require(_facetAddress != address(0), "LibDiamondCut: Add facet can't be address(0)");
    uint96 selectorPosition = uint96(
      ds.facetFunctionSelectors[_facetAddress].functionSelectors.length
    );
    // add new facet address if it does not exist
    if (selectorPosition == 0) {
      addFacet(ds, _facetAddress);
    }
    for (uint256 selectorIndex; selectorIndex < _functionSelectors.length; selectorIndex++) {
      bytes4 selector = _functionSelectors[selectorIndex];
      address oldFacetAddress = ds.selectorToFacetAndPosition[selector].facetAddress;
      require(
        oldFacetAddress != _facetAddress,
        "LibDiamondCut: Can't replace function with same function"
      );
      removeFunction(ds, oldFacetAddress, selector);
      addFunction(ds, selector, selectorPosition, _facetAddress);
      selectorPosition++;
    }
  }

  function removeFunctions(address _facetAddress, bytes4[] memory _functionSelectors) internal {
    require(_functionSelectors.length > 0, 'LibDiamondCut: No selectors in facet to cut');
    DiamondStorage storage ds = diamondStorage();
    // if function does not exist then do nothing and return
    require(_facetAddress == address(0), 'LibDiamondCut: Remove facet address must be address(0)');
    for (uint256 selectorIndex; selectorIndex < _functionSelectors.length; selectorIndex++) {
      bytes4 selector = _functionSelectors[selectorIndex];
      address oldFacetAddress = ds.selectorToFacetAndPosition[selector].facetAddress;
      removeFunction(ds, oldFacetAddress, selector);
    }
  }

  function addFacet(DiamondStorage storage ds, address _facetAddress) internal {
    enforceHasContractCode(_facetAddress, 'LibDiamondCut: New facet has no code');
    ds.facetFunctionSelectors[_facetAddress].facetAddressPosition = ds.facetAddresses.length;
    ds.facetAddresses.push(_facetAddress);
  }

  function addFunction(
    DiamondStorage storage ds,
    bytes4 _selector,
    uint96 _selectorPosition,
    address _facetAddress
  ) internal {
    ds.selectorToFacetAndPosition[_selector].functionSelectorPosition = _selectorPosition;
    ds.facetFunctionSelectors[_facetAddress].functionSelectors.push(_selector);
    ds.selectorToFacetAndPosition[_selector].facetAddress = _facetAddress;
  }

  function removeFunction(
    DiamondStorage storage ds,
    address _facetAddress,
    bytes4 _selector
  ) internal {
    require(_facetAddress != address(0), "LibDiamondCut: Can't remove function that doesn't exist");
    // an immutable function is a function defined directly in a diamond
    require(_facetAddress != address(this), "LibDiamondCut: Can't remove immutable function");
    // replace selector with last selector, then delete last selector
    uint256 selectorPosition = ds.selectorToFacetAndPosition[_selector].functionSelectorPosition;
    uint256 lastSelectorPosition = ds
      .facetFunctionSelectors[_facetAddress]
      .functionSelectors
      .length - 1;
    // if not the same then replace _selector with lastSelector
    if (selectorPosition != lastSelectorPosition) {
      bytes4 lastSelector = ds.facetFunctionSelectors[_facetAddress].functionSelectors[
        lastSelectorPosition
      ];
      ds.facetFunctionSelectors[_facetAddress].functionSelectors[selectorPosition] = lastSelector;
      ds.selectorToFacetAndPosition[lastSelector].functionSelectorPosition = uint96(
        selectorPosition
      );
    }
    // delete the last selector
    ds.facetFunctionSelectors[_facetAddress].functionSelectors.pop();
    delete ds.selectorToFacetAndPosition[_selector];

    // if no more selectors for facet address then delete the facet address
    if (lastSelectorPosition == 0) {
      // replace facet address with last facet address and delete last facet address
      uint256 lastFacetAddressPosition = ds.facetAddresses.length - 1;
      uint256 facetAddressPosition = ds.facetFunctionSelectors[_facetAddress].facetAddressPosition;
      if (facetAddressPosition != lastFacetAddressPosition) {
        address lastFacetAddress = ds.facetAddresses[lastFacetAddressPosition];
        ds.facetAddresses[facetAddressPosition] = lastFacetAddress;
        ds.facetFunctionSelectors[lastFacetAddress].facetAddressPosition = facetAddressPosition;
      }
      ds.facetAddresses.pop();
      delete ds.facetFunctionSelectors[_facetAddress].facetAddressPosition;
    }
  }

  function initializeDiamondCut(address _init, bytes memory _calldata) internal {
    if (_init == address(0)) {
      return;
    }
    enforceHasContractCode(_init, 'LibDiamondCut: _init address has no code');
    (bool success, bytes memory error) = _init.delegatecall(_calldata);
    if (!success) {
      if (error.length > 0) {
        // bubble up error
        /// @solidity memory-safe-assembly
        assembly {
          let returndata_size := mload(error)
          revert(add(32, error), returndata_size)
        }
      } else {
        revert InitializationFunctionReverted(_init, _calldata);
      }
    }
  }

  function enforceHasContractCode(address _contract, string memory _errorMessage) internal view {
    uint256 contractSize;
    assembly {
      contractSize := extcodesize(_contract)
    }
    require(contractSize > 0, _errorMessage);
  }
}
// SPDX-License-Identifier: MIT
pragma solidity 0.8.21;

/******************************************************************************\
* Author: Nick Mudge <nick@perfectabstractions.com> (https://twitter.com/mudgen)
* EIP-2535 Diamonds: https://eips.ethereum.org/EIPS/eip-2535
*
* Implementation of a diamond.
/******************************************************************************/

import {LibDiamond} from './libraries/LibDiamond.sol';
import {IDiamondCut} from './interfaces/IDiamondCut.sol';
import {Errors} from './libraries/Errors.sol';
import {IDiamondLoupe} from './interfaces/IDiamondLoupe.sol';

contract SifiDiamond {
  constructor(address _contractOwner, address _diamondCutFacet) payable {
    LibDiamond.setContractOwner(_contractOwner);

    // Add the diamondCut external function from the diamondCutFacet
    IDiamondCut.FacetCut[] memory cut = new IDiamondCut.FacetCut[](1);
    bytes4[] memory functionSelectors = new bytes4[](1);
    functionSelectors[0] = IDiamondCut.diamondCut.selector;
    cut[0] = IDiamondCut.FacetCut({
      facetAddress: _diamondCutFacet,
      action: IDiamondCut.FacetCutAction.Add,
      functionSelectors: functionSelectors
    });
    LibDiamond.diamondCut(cut, address(0), '');
  }

  // Find facet for function that is called and execute the
  // function if a facet is found and return any value.
  fallback() external payable {
    LibDiamond.DiamondStorage storage ds;
    bytes32 position = LibDiamond.DIAMOND_STORAGE_POSITION;
    // get diamond storage
    assembly {
      ds.slot := position
    }
    // get facet from function selector
    address facet = ds.selectorToFacetAndPosition[msg.sig].facetAddress;
    require(facet != address(0), 'Diamond: Function does not exist');
    // Execute external function from facet using delegatecall and return any value.
    assembly {
      // copy function selector and any arguments
      calldatacopy(0, 0, calldatasize())
      // execute function call using the facet
      let result := delegatecall(gas(), facet, 0, calldatasize(), 0, 0)
      // get any return value
      returndatacopy(0, 0, returndatasize())
      // return any return value or error back to the caller
      switch result
      case 0 {
        revert(0, returndatasize())
      }
      default {
        return(0, returndatasize())
      }
    }
  }

  receive() external payable {}
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IERC20} from '@openzeppelin/contracts/token/ERC20/IERC20.sol';
import {SafeERC20} from '@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol';
import {LibWarp} from '../libraries/LibWarp.sol';
import {LibStarVault} from '../libraries/LibStarVault.sol';
import {Stream} from '../libraries/Stream.sol';
import {LibUniV2Like} from '../libraries/LibUniV2Like.sol';
import {IUniswapV2Pair} from '../interfaces/external/IUniswapV2Pair.sol';
import {IWarpLink} from '../interfaces/IWarpLink.sol';
import {LibUniV3Like} from '../libraries/LibUniV3Like.sol';
import {IUniV3Callback} from '../interfaces/IUniV3Callback.sol';
import {IUniswapV3Pool} from '../interfaces/external/IUniswapV3Pool.sol';
import {LibCurve} from '../libraries/LibCurve.sol';
import {IPermit2} from '../interfaces/external/IPermit2.sol';
import {IAllowanceTransfer} from '../interfaces/external/IAllowanceTransfer.sol';
import {PermitParams} from '../libraries/PermitParams.sol';
import {IStargateRouter} from '../interfaces/external/IStargateRouter.sol';
import {IStargateReceiver} from '../interfaces/external/IStargateReceiver.sol';
import {IStargateComposer} from '../interfaces/external/IStargateComposer.sol';
import {IEnergyShield} from '../interfaces/IEnergyShield.sol';

abstract contract WarpLinkCommandTypes {
  uint256 internal constant COMMAND_TYPE_WRAP = 1;
  uint256 internal constant COMMAND_TYPE_UNWRAP = 2;
  uint256 internal constant COMMAND_TYPE_WARP_UNI_V2_LIKE_EXACT_INPUT_SINGLE = 3;
  uint256 internal constant COMMAND_TYPE_SPLIT = 4;
  uint256 internal constant COMMAND_TYPE_WARP_UNI_V2_LIKE_EXACT_INPUT = 5;
  uint256 internal constant COMMAND_TYPE_WARP_UNI_V3_LIKE_EXACT_INPUT_SINGLE = 6;
  uint256 internal constant COMMAND_TYPE_WARP_UNI_V3_LIKE_EXACT_INPUT = 7;
  uint256 internal constant COMMAND_TYPE_WARP_CURVE_EXACT_INPUT_SINGLE = 8;
  uint256 internal constant COMMAND_TYPE_JUMP_STARGATE = 9;
  uint256 internal constant COMMAND_TYPE_WARP_STATELESS_SINGLE = 10;
  uint256 internal constant COMMAND_TYPE_WARP_STATELESS_MULTI = 11;
}

contract WarpLink is IWarpLink, IStargateReceiver, WarpLinkCommandTypes {
  using SafeERC20 for IERC20;
  using Stream for uint256;

  struct WarpUniV2LikeWarpSingleParams {
    address tokenOut;
    address pool;
    bool zeroForOne; // tokenIn < tokenOut
    uint16 poolFeeBps;
  }

  struct WarpUniV2LikeExactInputParams {
    // NOTE: Excluding the first token
    address[] tokens;
    address[] pools;
    uint16[] poolFeesBps;
  }

  struct WarpUniV3LikeExactInputSingleParams {
    address tokenOut;
    address pool;
    bool zeroForOne; // tokenIn < tokenOut
    uint16 poolFeeBps;
  }

  struct WarpCurveExactInputSingleParams {
    address tokenOut;
    address pool;
    uint8 tokenIndexIn;
    uint8 tokenIndexOut;
    uint8 kind;
    bool underlying;
  }

  struct JumpStargateParams {
    uint16 dstChainId;
    uint256 srcPoolId;
    uint256 dstPoolId;
    uint256 dstGasForCall;
    bytes payload;
  }

  struct WarpStatelessSingleParams {
    address tokenOut;
    address target;
    bytes data;
    bool push;
    bool delivers;
  }

  struct WarpStatelessMultiParams {
    address tokenOut;
    address[] targets;
    bytes data;
    uint256[] offsets;
    /**
     * The current token amount will be written as uint256 to these offsets in the data.
     */
    uint256[] amountOffsets;
    bool push;
    bool delivers;
  }

  struct TransientState {
    address paramPartner;
    uint16 paramFeeBps;
    address paramRecipient;
    address paramTokenIn;
    uint256 paramAmountIn;
    uint256 paramAmountOut;
    uint16 paramSlippageBps;
    uint48 paramDeadline;
    uint256 amount;
    address payer;
    address token;
    /**
     * Whether to use a permit transfer (0 or 1). Only applicable when `payer` is not `address(this)`
     */
    uint256 usePermit;
    /**
     * 0 or 1
     */
    uint256 jumped;
    /**
     * The amount of native value not spent. The native value starts off as
     * `msg.value - params.amount` and is decreased by spending money on jumps.
     *
     * Any leftover native value is returned to `msg.sender`
     */
    uint256 nativeValueRemaining;
  }

  /**
   * Reverts with `InsufficientTokensDelivered` if less than `amount` tokens were delivered
   */
  function ensureDeliveredTokens(
    uint256 amount,
    uint256 balancePrev,
    uint256 balanceNext
  ) internal pure {
    unchecked {
      if (balanceNext < balancePrev || balanceNext < balancePrev + amount) {
        revert InsufficientTokensDelivered();
      }
    }
  }

  /**
   * Moves `t.amount` of `t.token` to `to` if `t.payer` is not this contract.
   * When `t.token` is the native token, no actions are taken.
   * `t.payer`  and `t.usePermit` are left unchanged.
   */
  function moveTokensTo(TransientState memory t, address to) internal {
    if (t.payer == address(this)) {
      if (t.token != address(0)) {
        IERC20(t.token).safeTransfer(to, t.amount);
      }
    } else {
      // Transfer tokens from the sender
      if (t.usePermit == 1) {
        // NOTE: `t.usePermit` is left as 1
        LibWarp.state().permit2.transferFrom(t.payer, to, uint160(t.amount), t.token);
      } else {
        IERC20(t.token).safeTransferFrom(t.payer, to, t.amount);
      }
    }
  }

  /**
   * Moves `t.amount` of `t.token` to this contract if `t.payer` is not this contract.
   * If `t.token` is the native token, no checks are made/actions taken.
   * `t.payer` is set to this contract.
   */
  function moveTokensToContract(TransientState memory t) internal {
    moveTokensTo(t, address(this));

    // Update the payer to this contract
    t.payer = address(this);
  }

  function processSplit(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    uint256 parts = stream.readUint8();
    uint256 amountRemaining = t.amount;
    uint256 amountOutSum;

    if (parts < 2) {
      revert NotEnoughParts();
    }

    // Store the token out for the previous part to ensure every part has the same output token
    address firstPartTokenOut;
    address firstPartPayerOut;

    for (uint256 partIndex; partIndex < parts; ) {
      // TODO: Unchecked?
      // For the last part, use the remaining amount. Else read the % from the stream
      uint256 partAmount = partIndex < parts - 1
        ? (t.amount * stream.readUint16()) / 10_000
        : amountRemaining;

      if (partAmount > amountRemaining) {
        revert InsufficientAmountRemaining();
      }

      amountRemaining -= partAmount;

      TransientState memory tPart;

      tPart.amount = partAmount;
      tPart.payer = t.payer;
      tPart.token = t.token;

      tPart = engageInternal(stream, tPart);

      if (tPart.jumped == 1) {
        revert IllegalJumpInSplit();
      }

      if (partIndex == 0) {
        firstPartPayerOut = tPart.payer;
        firstPartTokenOut = tPart.token;
      } else {
        if (tPart.token != firstPartTokenOut) {
          revert InconsistentPartTokenOut();
        }

        if (tPart.payer != firstPartPayerOut) {
          revert InconsistentPartPayerOut();
        }
      }

      // NOTE: Checked
      amountOutSum += tPart.amount;

      unchecked {
        partIndex++;
      }
    }

    t.payer = firstPartPayerOut;
    t.token = firstPartTokenOut;
    t.amount = amountOutSum;

    return t;
  }

  /**
   * Wrap ETH into WETH using the WETH contract
   *
   * The ETH must already be in this contract
   *
   * The next token will be WETH, with the amount and payer unchanged
   */
  function processWrap(TransientState memory t) internal returns (TransientState memory) {
    LibWarp.State storage s = LibWarp.state();

    if (t.token != address(0)) {
      revert UnexpectedTokenForWrap();
    }

    if (t.payer != address(this)) {
      // It's not possible to move a user's ETH
      revert UnexpectedPayerForWrap();
    }

    t.token = address(s.weth);

    s.weth.deposit{value: t.amount}();

    return t;
  }

  /**
   * Unwrap WETH into ETH using the WETH contract
   *
   * The payer can be the sender or this contract. After this operation, the
   * token will be ETH (0) and the amount will be unchanged. The next payer
   * will be this contract.
   */
  function processUnwrap(TransientState memory t) internal returns (TransientState memory) {
    LibWarp.State storage s = LibWarp.state();

    if (t.token != address(s.weth)) {
      revert UnexpectedTokenForUnwrap();
    }

    moveTokensToContract(t);

    s.weth.withdraw(t.amount);

    t.token = address(0);

    return t;
  }

  /**
   * Warp a single token in a Uniswap V2-like pool
   *
   * Since the pool is not trusted, the amount out is checked before
   * and after the swap to ensure the correct amount was delivered.
   *
   * The payer can be the sender or this contract. The token must not be ETH (0).
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *   - tokenOut (address)
   *   - pool (address)
   *   - zeroForOne (0 or 1, uint8)
   *   - poolFeeBps (uint16)
   */
  function processWarpUniV2LikeExactInputSingle(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    if (t.token == address(0)) {
      revert NativeTokenNotSupported();
    }

    WarpUniV2LikeWarpSingleParams memory params;

    params.tokenOut = stream.readAddress();
    params.pool = stream.readAddress();
    params.zeroForOne = stream.readUint8() == 1;
    params.poolFeeBps = stream.readUint16();

    if (t.payer == address(this)) {
      // Transfer tokens to the pool
      IERC20(t.token).safeTransfer(params.pool, t.amount);
    } else {
      // Transfer tokens from the sender to the pool
      if (t.usePermit == 1) {
        LibWarp.state().permit2.transferFrom(t.payer, params.pool, (uint160)(t.amount), t.token);
      } else {
        // NOTE: `t.usePermit` is left as 1
        IERC20(t.token).safeTransferFrom(t.payer, params.pool, t.amount);
      }

      // Update the payer to this contract
      t.payer = address(this);
    }

    (uint256 reserveIn, uint256 reserveOut, ) = IUniswapV2Pair(params.pool).getReserves();

    if (!params.zeroForOne) {
      // Token in > token out
      (reserveIn, reserveOut) = (reserveOut, reserveIn);
    }

    unchecked {
      // For 30 bps, multiply by 997
      uint256 feeFactor = 10_000 - params.poolFeeBps;

      t.amount =
        ((t.amount * feeFactor) * reserveOut) /
        ((reserveIn * 10_000) + (t.amount * feeFactor));
    }

    // NOTE: This check can be avoided if the factory is trusted
    uint256 balancePrev = IERC20(params.tokenOut).balanceOf(address(this));

    IUniswapV2Pair(params.pool).swap(
      params.zeroForOne ? 0 : t.amount,
      params.zeroForOne ? t.amount : 0,
      address(this),
      ''
    );

    ensureDeliveredTokens(t.amount, balancePrev, IERC20(params.tokenOut).balanceOf(address(this)));

    t.token = params.tokenOut;

    return t;
  }

  /**
   * Warp multiple tokens in a series of Uniswap V2-like pools
   *
   * Since the pools are not trusted, the balance of `params.tokenOut` is checked
   * before the first swap and after the last swap to ensure the correct amount
   * was delivered.
   *
   * The payer can be the sender or this contract. The token must not be ETH (0).
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the last swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - pool length (uint8)
   *  - tokens (address 0, address 1, address pool length - 1) excluding the first
   *  - pools (address 0, address 1, address pool length - 1)
   *  - pool fees (uint16 0, uint16 1, uint16 pool length - 1)
   */
  function processWarpUniV2LikeExactInput(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpUniV2LikeExactInputParams memory params;

    uint256 poolLength = stream.readUint8();

    params.tokens = new address[](poolLength + 1);

    // The params will contain all tokens including the first to remain compatible
    // with the LibUniV2Like library's getAmountsOut function
    params.tokens[0] = t.token;

    for (uint256 index; index < poolLength; ) {
      params.tokens[index + 1] = stream.readAddress();

      unchecked {
        index++;
      }
    }

    params.pools = stream.readAddresses(poolLength);
    params.poolFeesBps = stream.readUint16s(poolLength);

    uint256 balancePrev = IERC20(params.tokens[poolLength]).balanceOf(address(this));

    uint256[] memory amounts = LibUniV2Like.getAmountsOut(
      params.poolFeesBps,
      t.amount,
      params.tokens,
      params.pools
    );

    if (t.payer == address(this)) {
      // Transfer tokens from this contract to the first pool
      IERC20(t.token).safeTransfer(params.pools[0], t.amount);
    } else {
      if (t.usePermit == 1) {
        // Transfer tokens from the sender to the first pool
        LibWarp.state().permit2.transferFrom(
          t.payer,
          params.pools[0],
          (uint160)(t.amount),
          t.token
        );
      } else {
        // NOTE: `t.usePermit` is left as 1
        IERC20(t.token).safeTransferFrom(t.payer, params.pools[0], t.amount);
      }

      // Update the payer to this contract
      t.payer = address(this);
    }

    // Same as UniV2Like
    for (uint index; index < poolLength; ) {
      uint256 indexPlusOne = index + 1;
      bool zeroForOne = params.tokens[index] < params.tokens[indexPlusOne] ? true : false;
      address to = index < params.tokens.length - 2 ? params.pools[indexPlusOne] : address(this);

      IUniswapV2Pair(params.pools[index]).swap(
        zeroForOne ? 0 : amounts[indexPlusOne],
        zeroForOne ? amounts[indexPlusOne] : 0,
        to,
        ''
      );

      unchecked {
        index++;
      }
    }

    t.amount = amounts[amounts.length - 1];

    ensureDeliveredTokens(
      t.amount,
      balancePrev,
      IERC20(params.tokens[poolLength]).balanceOf(address(this))
    );

    t.token = params.tokens[poolLength];

    return t;
  }

  /**
   * Warp a single token in a Uniswap V3-like pool
   *
   * Since the pool is not trusted, the amount out is checked before
   * and after the swap to ensure the correct amount was delivered.
   *
   * The payer can be the sender or this contract. The token must not be ETH (0).
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - tokenOut (address)
   *  - pool (address)
   */
  function processWarpUniV3LikeExactInputSingle(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpUniV3LikeExactInputSingleParams memory params;

    params.tokenOut = stream.readAddress();
    params.pool = stream.readAddress();

    if (t.token == address(0)) {
      revert NativeTokenNotSupported();
    }

    // NOTE: The pool is untrusted
    uint256 balancePrev = IERC20(params.tokenOut).balanceOf(address(this));

    bool zeroForOne = t.token < params.tokenOut;

    LibUniV3Like.beforeCallback(
      LibUniV3Like.CallbackState({
        payer: t.payer,
        token: t.token,
        amount: t.amount,
        usePermit: t.usePermit
      })
    );

    if (zeroForOne) {
      (, int256 amountOutSigned) = IUniswapV3Pool(params.pool).swap(
        address(this),
        zeroForOne,
        int256(t.amount),
        LibUniV3Like.MIN_SQRT_RATIO,
        ''
      );

      t.amount = uint256(-amountOutSigned);
    } else {
      (int256 amountOutSigned, ) = IUniswapV3Pool(params.pool).swap(
        address(this),
        zeroForOne,
        int256(t.amount),
        LibUniV3Like.MAX_SQRT_RATIO,
        ''
      );

      t.amount = uint256(-amountOutSigned);
    }

    LibUniV3Like.afterCallback();

    ensureDeliveredTokens(t.amount, balancePrev, IERC20(params.tokenOut).balanceOf(address(this)));

    t.token = params.tokenOut;

    // TODO: Compare check-and-set vs set
    t.payer = address(this);

    return t;
  }

  /**
   * Warp multiple tokens in a series of Uniswap V3-like pools
   *
   * Since the pools are not trusted, the balance of `params.tokenOut` is checked
   * before the first swap and after the last swap to ensure the correct amount
   * was delivered.
   *
   * The payer can be the sender or this contract. The token must not be ETH (0).
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the last swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - pool length (uint8)
   *  - tokens (address 0, address 1, address pool length - 1) excluding the first
   *  - pools (address 0, address 1, address pool length - 1)
   */
  function processWarpUniV3LikeExactInput(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpUniV2LikeExactInputParams memory params;

    uint256 poolLength = stream.readUint8();

    // The first token is not included
    params.tokens = stream.readAddresses(poolLength);
    params.pools = stream.readAddresses(poolLength);

    address lastToken = params.tokens[poolLength - 1];

    uint256 balancePrev = IERC20(lastToken).balanceOf(address(this));

    for (uint index; index < poolLength; ) {
      address tokenIn = index == 0 ? t.token : params.tokens[index - 1]; // TOOD: unchecked
      t.token = params.tokens[index];
      bool zeroForOne = tokenIn < t.token;

      LibUniV3Like.beforeCallback(
        LibUniV3Like.CallbackState({
          payer: t.payer,
          token: tokenIn,
          amount: t.amount,
          usePermit: t.usePermit
        })
      );

      if (index == 0) {
        // Update the payer to this contract
        // TODO: Compare check-and-set vs set
        t.payer = address(this);
      }

      address pool = params.pools[index];

      if (zeroForOne) {
        (, int256 amountOutSigned) = IUniswapV3Pool(pool).swap(
          address(this),
          zeroForOne,
          int256(t.amount),
          LibUniV3Like.MIN_SQRT_RATIO,
          ''
        );

        t.amount = uint256(-amountOutSigned);
      } else {
        (int256 amountOutSigned, ) = IUniswapV3Pool(pool).swap(
          address(this),
          zeroForOne,
          int256(t.amount),
          LibUniV3Like.MAX_SQRT_RATIO,
          ''
        );

        t.amount = uint256(-amountOutSigned);
      }

      LibUniV3Like.afterCallback();

      unchecked {
        index++;
      }
    }

    ensureDeliveredTokens(t.amount, balancePrev, IERC20(lastToken).balanceOf(address(this)));

    return t;
  }

  /**
   * Warp a single token in a Curve-like pool
   *
   * Since the pool is not trusted, the amount out is checked before
   * and after the swap to ensure the correct amount was delivered.
   *
   * The payer can be the sender or this contract. The token may be ETH (0)
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - tokenOut (address)
   *  - pool (address)
   */
  function processWarpCurveExactInputSingle(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpCurveExactInputSingleParams memory params;

    params.tokenOut = stream.readAddress();
    params.pool = stream.readAddress();
    params.tokenIndexIn = stream.readUint8();
    params.tokenIndexOut = stream.readUint8();
    params.kind = stream.readUint8();
    params.underlying = stream.readUint8() == 1;

    // NOTE: The pool is untrusted
    bool isFromEth = t.token == address(0);
    bool isToEth = params.tokenOut == address(0);

    moveTokensToContract(t);

    uint256 balancePrev = isToEth
      ? address(this).balance
      : IERC20(params.tokenOut).balanceOf(address(this));

    if (!isFromEth) {
      // TODO: Is this necessary to support USDT?
      IERC20(t.token).forceApprove(params.pool, t.amount);
    }

    LibCurve.exchange({
      kind: params.kind,
      underlying: params.underlying,
      pool: params.pool,
      eth: isFromEth ? t.amount : 0,
      useEth: isFromEth || isToEth,
      i: params.tokenIndexIn,
      j: params.tokenIndexOut,
      dx: t.amount,
      // NOTE: There is no need to set a min out since the balance will be verified
      min_dy: 0
    });

    uint256 balanceNext = isToEth
      ? address(this).balance
      : IERC20(params.tokenOut).balanceOf(address(this));

    t.token = params.tokenOut;
    t.amount = balanceNext - balancePrev;

    return t;
  }

  /**
   * Cross-chain callback from Stargate
   *
   * The tokens have already been received by this contract, `t.payer` is set to this contract
   * before `sgReceive` is called by the router.
   *
   * The `_nonce` field is not checked since it's assumed that LayerZero will not deliver the
   * same message more than once.
   *
   * The Stargate composer is trusted, meaning `_token` and `amountLD` is not verified. Should the
   * Stargate composer be compromised, an attacker can drain this contract.
   *
   * If the payload can not be decoded, tokens are left in this contract.
   * If execution runs out of gas, tokens are left in this contract.
   *
   * If an error occurs during engage, such as insufficient output amount, tokens are refunded
   * to the recipient.
   *
   * See https://stargateprotocol.gitbook.io/stargate/interfaces/evm-solidity-interfaces/istargatereceiver.sol
   */
  function sgReceive(
    uint16, // _srcChainId
    bytes memory _srcAddress,
    uint256, // _nonce
    address _token,
    uint256 amountLD,
    bytes memory payload
  ) external {
    if (msg.sender != address(LibWarp.state().stargateComposer)) {
      revert InvalidSgReceiverSender();
    }

    // NOTE: Addresses cannot be decode from bytes using `abi.decode`
    // From https://ethereum.stackexchange.com/a/50528
    address srcAddress;

    assembly {
      srcAddress := mload(add(_srcAddress, 20))
    }

    if (srcAddress != address(this)) {
      // NOTE: This assumes that this contract is deployed at the same address on every chain
      revert InvalidSgReceiveSrcAddress();
    }

    Params memory params = abi.decode(payload, (Params));

    if (params.tokenIn == address(0)) {
      // Distinguish between receiving ETH and SGETH. Note that the `params.tokenIn` address is useless
      // otherwise because `_token` may be different on this chain
      _token = address(0);
    }

    try
      IWarpLink(this).warpLinkEngage{value: _token == address(0) ? amountLD : 0}(
        Params({
          partner: params.partner,
          feeBps: params.feeBps,
          slippageBps: params.slippageBps,
          recipient: params.recipient,
          tokenIn: _token,
          tokenOut: params.tokenOut,
          amountIn: amountLD,
          amountOut: params.amountOut,
          deadline: params.deadline,
          commands: params.commands
        })
      )
    {} catch {
      // Refund tokens to the recipient
      if (_token == address(0)) {
        payable(params.recipient).transfer(amountLD);
      } else {
        IERC20(_token).safeTransfer(params.recipient, amountLD);
      }
    }
  }

  /**
   * Jump to another chain using the Stargate bridge
   *
   * After this operation, the token will be unchanged and `t.amount` will
   * be how much was sent. `t.jumped` will be set to `1` to indicate
   * that no more commands should be run
   *
   * The user may construct a command where `srcPoolId` is not for `t.token`. This is harmless
   * because only `t.token` can be moved by Stargate.
   *
   * This command must not run inside of a split.
   *
   * If the jump is the final operation, meaning the tokens will be delivered to the recipient on
   * the other chain without further processing, the fee is charged and the `Warp` event is emitted
   * in this function.
   *
   * A bridge fee must be paid in the native token. This fee is determined with
   * `IStargateRouter.quoteLayerZeroFee`
   *
   * The value for `t.token` remains the same and is not chained.
   *
   * Params are read from the stream as:
   *   - dstChainId (uint16)
   *   - srcPoolId (uint8)
   *   - dstPoolId (uint8)
   *   - dstGasForCall (uint32)
   *   - tokenOut (address) when `dstGasForCall` > 0
   *   - amountOut (uint256) when `dstGasForCall` > 0
   *   - commands (uint256 length, ...bytes) when `dstGasForCall` > 0
   */
  function processJumpStargate(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    // TODO: Does this use the same gas than (a, b, c,) = (stream.read, ...)?
    JumpStargateParams memory params;
    params.dstChainId = stream.readUint16();
    params.srcPoolId = stream.readUint8();
    params.dstPoolId = stream.readUint8();
    params.dstGasForCall = stream.readUint32();

    if (params.dstGasForCall > 0) {
      // NOTE: `amountIn` is left as zero
      Params memory destParams;
      destParams.partner = t.paramPartner;
      destParams.feeBps = t.paramFeeBps;
      destParams.slippageBps = t.paramSlippageBps;
      destParams.recipient = t.paramRecipient;
      // NOTE: Used to distinguish ETH vs SGETH. Tokens on the other chain do not not necessarily have
      // the same address as on this chain
      destParams.tokenIn = t.token;
      destParams.tokenOut = stream.readAddress();
      destParams.amountOut = stream.readUint256();
      destParams.deadline = t.paramDeadline;
      destParams.commands = stream.readBytes();
      params.payload = abi.encode(destParams);
    }

    // Enforce minimum amount/max slippage
    if (t.amount < LibWarp.applySlippage(t.paramAmountOut, t.paramSlippageBps)) {
      revert InsufficientOutputAmount();
    }

    if (t.token != t.paramTokenIn) {
      emit LibWarp.Warp(t.paramPartner, t.paramTokenIn, t.token, t.paramAmountIn, t.amount);

      if (params.payload.length == 0) {
        // If the tokens are being delivered directly to the recipient without a second
        // WarpLink engage, the fee is charged on this chain
        // NOTE: It is not possible to know how many tokens were delivered. Therfore positive slippage
        // is never charged
        t.amount = LibStarVault.calculateAndRegisterFee(
          t.paramPartner,
          t.token,
          t.paramFeeBps,
          t.amount,
          t.amount
        );
      }
    }

    IStargateComposer stargateComposer = LibWarp.state().stargateComposer;

    moveTokensToContract(t);

    if (t.token != address(0)) {
      // Allow Stargate to transfer the tokens. When there is a payload, the composer is used, else the router
      IERC20(t.token).forceApprove(
        params.payload.length == 0 ? stargateComposer.stargateRouter() : address(stargateComposer),
        t.amount
      );
    }

    t.jumped = 1;

    // Swap on the composer if there is a payload, else the router
    IStargateRouter(
      params.payload.length == 0 ? stargateComposer.stargateRouter() : address(stargateComposer)
    ).swap{
      value: t.token == address(0) ? t.amount + t.nativeValueRemaining : t.nativeValueRemaining
    }({
      _dstChainId: params.dstChainId,
      _srcPoolId: params.srcPoolId,
      _dstPoolId: params.dstPoolId,
      //  NOTE: There is no guarantee that `msg.sender` can handle receiving tokens/ETH
      // TODO: Use `msg.sender` if it's EOA, else use this contract
      _refundAddress: payable(address(this)),
      _amountLD: t.amount,
      // NOTE: This is imperfect because the user may already have eaten some slippage and may eat
      // more on the other chain. It also assumes the tokens are of nearly equal value
      _minAmountLD: LibWarp.applySlippage(t.amount, t.paramSlippageBps),
      _lzTxParams: IStargateRouter.lzTxObj({
        dstGasForCall: params.dstGasForCall,
        dstNativeAmount: 0,
        dstNativeAddr: ''
      }),
      // NOTE: This assumes the contract is deployed at the same address on every chain.
      // If this is not the case, a new param needs to be added with the next WarpLink address
      _to: abi.encodePacked(params.payload.length > 0 ? address(this) : t.paramRecipient),
      _payload: params.payload
    });

    t.nativeValueRemaining = 0;

    return t;
  }

  /**
   * Warp using the Energy shield (single call)
   *
   * While the target call is not trusted, the Energy Shield is trusted to report
   * the correct output amount.
   *
   * The payer can be the sender or this contract. The token may be ETH (0)
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - tokenOut (address)
   *  - target (address)
   *  - data (bytes)
   *  - amountOffset (uint16), when > 0 the amount is written this many bytes into `data`
   *  - push (uint8, 0 or 1)
   *  - delivers (uint8, 0 or 1)
   */
  function processWarpStatelessSingle(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpStatelessSingleParams memory params;

    params.tokenOut = stream.readAddress();
    params.target = stream.readAddress();

    bytes memory data = stream.readBytes();

    uint256 amountOffset = stream.readUint16();

    if (amountOffset > 0) {
      uint256 amount = t.amount;

      // Write amount at the offset in data
      assembly {
        mstore(add(add(data, 32), amountOffset), amount)
      }
    }

    params.data = data;
    params.push = stream.readUint8() == 1;
    params.delivers = stream.readUint8() == 1;

    IEnergyShield energyShield = LibWarp.state().energyShield;

    moveTokensTo(t, params.push ? params.target : address(energyShield));

    // NOTE: The EnergyShield is trusted to report the correct output amount
    t.amount = LibWarp.state().energyShield.single{value: t.token == address(0) ? t.amount : 0}(
      IEnergyShield.SingleParams({
        tokenOut: params.tokenOut,
        target: params.target,
        data: params.data,
        delivers: params.delivers
      })
    );

    t.token = params.tokenOut;
    t.payer = address(this);

    return t;
  }

  /**
   * Warp using the Energy Shield (multi call)
   *
   * While the target call is not trusted, the Energy Shield is trusted to report
   * the correct output amount.
   *
   * The payer can be the sender or this contract. The token may be ETH (0)
   *
   * After this operation, the token will be `params.tokenOut` and the amount will
   * be the output of the swap. The next payer will be this contract.
   *
   * Params are read from the stream as:
   *  - tokenOut (address)
   *  - target count (uint8)
   *  - targets (target count of address)
   *  - data (bytes)
   *  - offsets (target count - 1 of uint16)
   *  - push (uint8, 0 or 1)
   *  - delivers (uint8, 0 or 1)
   */
  function processWarpStatelessMulti(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    WarpStatelessMultiParams memory params;

    params.tokenOut = stream.readAddress();

    uint256 targetCount = stream.readUint8();
    params.targets = new address[](targetCount);

    unchecked {
      for (uint256 index; index < targetCount; index++) {
        params.targets[index] = stream.readAddress();
      }
    }

    bytes memory data = stream.readBytes();

    unchecked {
      params.offsets = new uint256[](targetCount - 1);
    }

    unchecked {
      for (uint256 index = 0; index < targetCount - 1; index++) {
        params.offsets[index] = stream.readUint16();
      }
    }

    uint256 amountOffsetsLength = stream.readUint8();

    unchecked {
      for (uint256 index; index < amountOffsetsLength; index++) {
        uint256 amountOffset = stream.readUint16();

        uint256 amount = t.amount;

        // Write amount at the offset in data
        assembly {
          mstore(add(add(data, 32), amountOffset), amount)
        }
      }
    }

    params.data = data;
    params.push = stream.readUint8() == 1;
    params.delivers = stream.readUint8() == 1;

    IEnergyShield energyShield = LibWarp.state().energyShield;

    moveTokensTo(t, params.push ? params.targets[0] : address(energyShield));

    // NOTE: The EnergyShield is trusted to report the correct output amount
    t.amount = LibWarp.state().energyShield.multi{value: t.token == address(0) ? t.amount : 0}(
      IEnergyShield.MultiParams({
        tokenOut: params.tokenOut,
        targets: params.targets,
        data: params.data,
        offsets: params.offsets,
        delivers: params.delivers
      })
    );

    t.token = params.tokenOut;
    t.payer = address(this);

    return t;
  }

  function engageInternal(
    uint256 stream,
    TransientState memory t
  ) internal returns (TransientState memory) {
    uint256 commandCount = stream.readUint8();

    // TODO: End of stream check?
    for (uint256 commandIndex; commandIndex < commandCount; commandIndex++) {
      // TODO: Unchecked?
      uint256 commandType = stream.readUint8();

      if (commandType == COMMAND_TYPE_WRAP) {
        t = processWrap(t);
      } else if (commandType == COMMAND_TYPE_UNWRAP) {
        t = processUnwrap(t);
      } else if (commandType == COMMAND_TYPE_WARP_UNI_V2_LIKE_EXACT_INPUT_SINGLE) {
        t = processWarpUniV2LikeExactInputSingle(stream, t);
      } else if (commandType == COMMAND_TYPE_SPLIT) {
        t = processSplit(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_UNI_V2_LIKE_EXACT_INPUT) {
        t = processWarpUniV2LikeExactInput(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_UNI_V3_LIKE_EXACT_INPUT_SINGLE) {
        t = processWarpUniV3LikeExactInputSingle(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_UNI_V3_LIKE_EXACT_INPUT) {
        t = processWarpUniV3LikeExactInput(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_CURVE_EXACT_INPUT_SINGLE) {
        t = processWarpCurveExactInputSingle(stream, t);
      } else if (commandType == COMMAND_TYPE_JUMP_STARGATE) {
        if (commandIndex != commandCount - 1) {
          revert JumpMustBeLastCommand();
        }

        t = processJumpStargate(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_STATELESS_SINGLE) {
        t = processWarpStatelessSingle(stream, t);
      } else if (commandType == COMMAND_TYPE_WARP_STATELESS_MULTI) {
        t = processWarpStatelessMulti(stream, t);
      } else {
        revert UnhandledCommand();
      }
    }

    return t;
  }

  function createTransientStateFromParams(
    Params calldata params
  ) internal pure returns (TransientState memory) {
    TransientState memory t;
    t.paramPartner = params.partner;
    t.paramFeeBps = params.feeBps;
    t.paramSlippageBps = params.slippageBps;
    t.paramRecipient = params.recipient;
    t.paramTokenIn = params.tokenIn;
    t.paramAmountIn = params.amountIn;
    t.paramAmountOut = params.amountOut;
    t.paramSlippageBps = params.slippageBps;
    t.paramDeadline = params.deadline;
    t.amount = params.amountIn;
    t.token = params.tokenIn;

    return t;
  }

  /**
   * Shared logic for `warpLinkEngage` and `warpLinkEngagePermit` to be run once the `TransientState`
   * has been initialized.
   */
  function warpLinkEngageRoot(Params calldata params, TransientState memory t) internal {
    uint256 stream = Stream.createStream(params.commands);

    t = engageInternal(stream, t);

    uint256 amountOut = t.amount;
    address tokenOut = t.token;

    if (tokenOut != params.tokenOut) {
      revert UnexpectedTokenOut();
    }

    // Enforce minimum amount/max slippage
    if (amountOut == 0 || amountOut < LibWarp.applySlippage(params.amountOut, params.slippageBps)) {
      revert InsufficientOutputAmount();
    }

    if (t.jumped == 1) {
      // The coins have jumped away from this chain. Fees are colelcted before
      // the jump or on the other chain.
      //
      // `t.nativeValueRemaining` is not checked since it should be zero
      return;
    }

    // Collect fees
    amountOut = LibStarVault.calculateAndRegisterFee(
      params.partner,
      params.tokenOut,
      params.feeBps,
      params.amountOut,
      amountOut
    );

    if (amountOut == 0) {
      revert InsufficientOutputAmount();
    }

    // Deliver tokens
    if (tokenOut == address(0)) {
      payable(params.recipient).transfer(amountOut);
    } else {
      IERC20(tokenOut).safeTransfer(params.recipient, amountOut);
    }

    if (t.nativeValueRemaining > 0) {
      // TODO: Is this the correct recipient?
      payable(msg.sender).transfer(t.nativeValueRemaining);
    }

    emit LibWarp.Warp(params.partner, params.tokenIn, params.tokenOut, params.amountIn, amountOut);
  }

  function warpLinkEngage(Params calldata params) external payable {
    if (block.timestamp > params.deadline) {
      revert DeadlineExpired();
    }

    TransientState memory t = createTransientStateFromParams(params);

    if (params.tokenIn == address(0)) {
      if (msg.value < params.amountIn) {
        revert InsufficientEthValue();
      }

      t.nativeValueRemaining = msg.value - params.amountIn;

      // The ETH has already been moved to this contract
      t.payer = address(this);
    } else {
      // Tokens will initially moved from the sender
      t.payer = msg.sender;

      t.nativeValueRemaining = msg.value;
    }

    warpLinkEngageRoot(params, t);
  }

  function warpLinkEngagePermit(
    Params calldata params,
    PermitParams calldata permit
  ) external payable {
    TransientState memory t = createTransientStateFromParams(params);

    t.usePermit = 1;

    // Tokens will initially moved from the sender
    t.payer = msg.sender;

    t.nativeValueRemaining = msg.value;

    // Permit tokens / set allowance
    LibWarp.state().permit2.permit(
      msg.sender,
      IAllowanceTransfer.PermitSingle({
        details: IAllowanceTransfer.PermitDetails({
          token: params.tokenIn,
          amount: (uint160)(params.amountIn),
          expiration: (uint48)(params.deadline),
          nonce: (uint48)(permit.nonce)
        }),
        spender: address(this),
        sigDeadline: (uint256)(params.deadline)
      }),
      permit.signature
    );

    warpLinkEngageRoot(params, t);
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import {IEIP712} from './IEIP712.sol';

/// @title AllowanceTransfer
/// @notice Handles ERC20 token permissions through signature based allowance setting and ERC20 token transfers by checking allowed amounts
/// @dev Requires user's token approval on the Permit2 contract
interface IAllowanceTransfer is IEIP712 {
  /// @notice Thrown when an allowance on a token has expired.
  /// @param deadline The timestamp at which the allowed amount is no longer valid
  error AllowanceExpired(uint256 deadline);

  /// @notice Thrown when an allowance on a token has been depleted.
  /// @param amount The maximum amount allowed
  error InsufficientAllowance(uint256 amount);

  /// @notice Thrown when too many nonces are invalidated.
  error ExcessiveInvalidation();

  /// @notice Emits an event when the owner successfully invalidates an ordered nonce.
  event NonceInvalidation(
    address indexed owner,
    address indexed token,
    address indexed spender,
    uint48 newNonce,
    uint48 oldNonce
  );

  /// @notice Emits an event when the owner successfully sets permissions on a token for the spender.
  event Approval(
    address indexed owner,
    address indexed token,
    address indexed spender,
    uint160 amount,
    uint48 expiration
  );

  /// @notice Emits an event when the owner successfully sets permissions using a permit signature on a token for the spender.
  event Permit(
    address indexed owner,
    address indexed token,
    address indexed spender,
    uint160 amount,
    uint48 expiration,
    uint48 nonce
  );

  /// @notice Emits an event when the owner sets the allowance back to 0 with the lockdown function.
  event Lockdown(address indexed owner, address token, address spender);

  /// @notice The permit data for a token
  struct PermitDetails {
    // ERC20 token address
    address token;
    // the maximum amount allowed to spend
    uint160 amount;
    // timestamp at which a spender's token allowances become invalid
    uint48 expiration;
    // an incrementing value indexed per owner,token,and spender for each signature
    uint48 nonce;
  }

  /// @notice The permit message signed for a single token allownce
  struct PermitSingle {
    // the permit data for a single token alownce
    PermitDetails details;
    // address permissioned on the allowed tokens
    address spender;
    // deadline on the permit signature
    uint256 sigDeadline;
  }

  /// @notice The permit message signed for multiple token allowances
  struct PermitBatch {
    // the permit data for multiple token allowances
    PermitDetails[] details;
    // address permissioned on the allowed tokens
    address spender;
    // deadline on the permit signature
    uint256 sigDeadline;
  }

  /// @notice The saved permissions
  /// @dev This info is saved per owner, per token, per spender and all signed over in the permit message
  /// @dev Setting amount to type(uint160).max sets an unlimited approval
  struct PackedAllowance {
    // amount allowed
    uint160 amount;
    // permission expiry
    uint48 expiration;
    // an incrementing value indexed per owner,token,and spender for each signature
    uint48 nonce;
  }

  /// @notice A token spender pair.
  struct TokenSpenderPair {
    // the token the spender is approved
    address token;
    // the spender address
    address spender;
  }

  /// @notice Details for a token transfer.
  struct AllowanceTransferDetails {
    // the owner of the token
    address from;
    // the recipient of the token
    address to;
    // the amount of the token
    uint160 amount;
    // the token to be transferred
    address token;
  }

  /// @notice A mapping from owner address to token address to spender address to PackedAllowance struct, which contains details and conditions of the approval.
  /// @notice The mapping is indexed in the above order see: allowance[ownerAddress][tokenAddress][spenderAddress]
  /// @dev The packed slot holds the allowed amount, expiration at which the allowed amount is no longer valid, and current nonce thats updated on any signature based approvals.
  function allowance(
    address user,
    address token,
    address spender
  ) external view returns (uint160 amount, uint48 expiration, uint48 nonce);

  /// @notice Approves the spender to use up to amount of the specified token up until the expiration
  /// @param token The token to approve
  /// @param spender The spender address to approve
  /// @param amount The approved amount of the token
  /// @param expiration The timestamp at which the approval is no longer valid
  /// @dev The packed allowance also holds a nonce, which will stay unchanged in approve
  /// @dev Setting amount to type(uint160).max sets an unlimited approval
  function approve(address token, address spender, uint160 amount, uint48 expiration) external;

  /// @notice Permit a spender to a given amount of the owners token via the owner's EIP-712 signature
  /// @dev May fail if the owner's nonce was invalidated in-flight by invalidateNonce
  /// @param owner The owner of the tokens being approved
  /// @param permitSingle Data signed over by the owner specifying the terms of approval
  /// @param signature The owner's signature over the permit data
  function permit(
    address owner,
    PermitSingle memory permitSingle,
    bytes calldata signature
  ) external;

  /// @notice Permit a spender to the signed amounts of the owners tokens via the owner's EIP-712 signature
  /// @dev May fail if the owner's nonce was invalidated in-flight by invalidateNonce
  /// @param owner The owner of the tokens being approved
  /// @param permitBatch Data signed over by the owner specifying the terms of approval
  /// @param signature The owner's signature over the permit data
  function permit(address owner, PermitBatch memory permitBatch, bytes calldata signature) external;

  /// @notice Transfer approved tokens from one address to another
  /// @param from The address to transfer from
  /// @param to The address of the recipient
  /// @param amount The amount of the token to transfer
  /// @param token The token address to transfer
  /// @dev Requires the from address to have approved at least the desired amount
  /// of tokens to msg.sender.
  function transferFrom(address from, address to, uint160 amount, address token) external;

  /// @notice Transfer approved tokens in a batch
  /// @param transferDetails Array of owners, recipients, amounts, and tokens for the transfers
  /// @dev Requires the from addresses to have approved at least the desired amount
  /// of tokens to msg.sender.
  function transferFrom(AllowanceTransferDetails[] calldata transferDetails) external;

  /// @notice Enables performing a "lockdown" of the sender's Permit2 identity
  /// by batch revoking approvals
  /// @param approvals Array of approvals to revoke.
  function lockdown(TokenSpenderPair[] calldata approvals) external;

  /// @notice Invalidate nonces for a given (token, spender) pair
  /// @param token The token to invalidate nonces for
  /// @param spender The spender to invalidate nonces for
  /// @param newNonce The new nonce to set. Invalidates all nonces less than it.
  /// @dev Can't invalidate more than 2**16 nonces per transaction.
  function invalidateNonces(address token, address spender, uint48 newNonce) external;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

// Kind 1
// Example v0.2.4 tripool (stables)
// See https://etherscan.io/address/0xbEbc44782C7dB0a1A60Cb6fe97d0b483032FF1C7
interface ICurvePoolKind1 {
  function coins(uint256 index) external view returns (address);

  function base_coins(uint256 index) external view returns (address);

  function exchange(int128 i, int128 j, uint256 dx, uint256 min_dy) external payable;

  function exchange_underlying(int128 i, int128 j, uint256 dx, uint256 min_dy) external payable;
}

// Kind 2
// Example v0.2.8, Stableswap, v0.2.5 Curve GUSD Metapool
// See https://etherscan.io/address/0xdc24316b9ae028f1497c275eb9192a3ea0f67022
interface ICurvePoolKind2 {
  function coins(uint256 index) external view returns (address);

  function base_coins(uint256 index) external view returns (address);

  // 0x3df02124
  function exchange(
    int128 i,
    int128 j,
    uint256 dx,
    uint256 min_dy
  ) external payable returns (uint256);

  function exchange_underlying(
    int128 i,
    int128 j,
    uint256 dx,
    uint256 min_dy
  ) external payable returns (uint256);
}

// Kind 3
// Example v0.3.0, "# EUR/3crv pool where 3crv is _second_, not first"
// See https://etherscan.io/address/0x5D0F47B32fDd343BfA74cE221808e2abE4A53827
// NOTE: This contract has an `exchange_underlying` with a receiver also
interface ICurvePoolKind3 {
  function coins(uint256 index) external view returns (address);

  function underlying_coins(uint256 index) external view returns (address);

  function exchange(
    uint256 i,
    uint256 j,
    uint256 dx,
    uint256 min_dy
  ) external payable returns (uint256);

  function exchange(
    uint256 i,
    uint256 j,
    uint256 dx,
    uint256 min_dy,
    bool use_eth
  ) external payable returns (uint256);

  function exchange_underlying(
    uint256 i,
    uint256 j,
    uint256 dx,
    uint256 min_dy
  ) external payable returns (uint256);
}

// Kind 4, uint256s with no return value
// Example v0.2.15, "Pool for USDT/BTC/ETH or similar"
// See https://arbiscan.io/address/0x960ea3e3C7FB317332d990873d354E18d7645590#code
interface ICurvePoolKind4 {
  function coins(uint256 index) external view returns (address);

  function underlying_coins(uint256 index) external view returns (address);

  function exchange(uint256 i, uint256 j, uint256 dx, uint256 min_dy) external payable;

  function exchange_underlying(uint256 i, uint256 j, uint256 dx, uint256 min_dy) external payable;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

interface IEIP712 {
  function DOMAIN_SEPARATOR() external view returns (bytes32);
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import {ISignatureTransfer} from './ISignatureTransfer.sol';
import {IAllowanceTransfer} from './IAllowanceTransfer.sol';

/// @notice Permit2 handles signature-based transfers in SignatureTransfer and allowance-based transfers in AllowanceTransfer.
/// @dev Users must approve Permit2 before calling any of the transfer functions.
interface IPermit2 is ISignatureTransfer, IAllowanceTransfer {
  // IPermit2 unifies the two interfaces so users have maximal flexibility with their approval.
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import {IEIP712} from './IEIP712.sol';

/// @title SignatureTransfer
/// @notice Handles ERC20 token transfers through signature based actions
/// @dev Requires user's token approval on the Permit2 contract
interface ISignatureTransfer is IEIP712 {
  /// @notice Thrown when the requested amount for a transfer is larger than the permissioned amount
  /// @param maxAmount The maximum amount a spender can request to transfer
  error InvalidAmount(uint256 maxAmount);

  /// @notice Thrown when the number of tokens permissioned to a spender does not match the number of tokens being transferred
  /// @dev If the spender does not need to transfer the number of tokens permitted, the spender can request amount 0 to be transferred
  error LengthMismatch();

  /// @notice Emits an event when the owner successfully invalidates an unordered nonce.
  event UnorderedNonceInvalidation(address indexed owner, uint256 word, uint256 mask);

  /// @notice The token and amount details for a transfer signed in the permit transfer signature
  struct TokenPermissions {
    // ERC20 token address
    address token;
    // the maximum amount that can be spent
    uint256 amount;
  }

  /// @notice The signed permit message for a single token transfer
  struct PermitTransferFrom {
    TokenPermissions permitted;
    // a unique value for every token owner's signature to prevent signature replays
    uint256 nonce;
    // deadline on the permit signature
    uint256 deadline;
  }

  /// @notice Specifies the recipient address and amount for batched transfers.
  /// @dev Recipients and amounts correspond to the index of the signed token permissions array.
  /// @dev Reverts if the requested amount is greater than the permitted signed amount.
  struct SignatureTransferDetails {
    // recipient address
    address to;
    // spender requested amount
    uint256 requestedAmount;
  }

  /// @notice Used to reconstruct the signed permit message for multiple token transfers
  /// @dev Do not need to pass in spender address as it is required that it is msg.sender
  /// @dev Note that a user still signs over a spender address
  struct PermitBatchTransferFrom {
    // the tokens and corresponding amounts permitted for a transfer
    TokenPermissions[] permitted;
    // a unique value for every token owner's signature to prevent signature replays
    uint256 nonce;
    // deadline on the permit signature
    uint256 deadline;
  }

  /// @notice A map from token owner address and a caller specified word index to a bitmap. Used to set bits in the bitmap to prevent against signature replay protection
  /// @dev Uses unordered nonces so that permit messages do not need to be spent in a certain order
  /// @dev The mapping is indexed first by the token owner, then by an index specified in the nonce
  /// @dev It returns a uint256 bitmap
  /// @dev The index, or wordPosition is capped at type(uint248).max
  function nonceBitmap(address, uint256) external view returns (uint256);

  /// @notice Transfers a token using a signed permit message
  /// @dev Reverts if the requested amount is greater than the permitted signed amount
  /// @param permit The permit data signed over by the owner
  /// @param owner The owner of the tokens to transfer
  /// @param transferDetails The spender's requested transfer details for the permitted token
  /// @param signature The signature to verify
  function permitTransferFrom(
    PermitTransferFrom memory permit,
    SignatureTransferDetails calldata transferDetails,
    address owner,
    bytes calldata signature
  ) external;

  /// @notice Transfers a token using a signed permit message
  /// @notice Includes extra data provided by the caller to verify signature over
  /// @dev The witness type string must follow EIP712 ordering of nested structs and must include the TokenPermissions type definition
  /// @dev Reverts if the requested amount is greater than the permitted signed amount
  /// @param permit The permit data signed over by the owner
  /// @param owner The owner of the tokens to transfer
  /// @param transferDetails The spender's requested transfer details for the permitted token
  /// @param witness Extra data to include when checking the user signature
  /// @param witnessTypeString The EIP-712 type definition for remaining string stub of the typehash
  /// @param signature The signature to verify
  function permitWitnessTransferFrom(
    PermitTransferFrom memory permit,
    SignatureTransferDetails calldata transferDetails,
    address owner,
    bytes32 witness,
    string calldata witnessTypeString,
    bytes calldata signature
  ) external;

  /// @notice Transfers multiple tokens using a signed permit message
  /// @param permit The permit data signed over by the owner
  /// @param owner The owner of the tokens to transfer
  /// @param transferDetails Specifies the recipient and requested amount for the token transfer
  /// @param signature The signature to verify
  function permitTransferFrom(
    PermitBatchTransferFrom memory permit,
    SignatureTransferDetails[] calldata transferDetails,
    address owner,
    bytes calldata signature
  ) external;

  /// @notice Transfers multiple tokens using a signed permit message
  /// @dev The witness type string must follow EIP712 ordering of nested structs and must include the TokenPermissions type definition
  /// @notice Includes extra data provided by the caller to verify signature over
  /// @param permit The permit data signed over by the owner
  /// @param owner The owner of the tokens to transfer
  /// @param transferDetails Specifies the recipient and requested amount for the token transfer
  /// @param witness Extra data to include when checking the user signature
  /// @param witnessTypeString The EIP-712 type definition for remaining string stub of the typehash
  /// @param signature The signature to verify
  function permitWitnessTransferFrom(
    PermitBatchTransferFrom memory permit,
    SignatureTransferDetails[] calldata transferDetails,
    address owner,
    bytes32 witness,
    string calldata witnessTypeString,
    bytes calldata signature
  ) external;

  /// @notice Invalidates the bits specified in mask for the bitmap at the word position
  /// @dev The wordPos is maxed at type(uint248).max
  /// @param wordPos A number to index the nonceBitmap at
  /// @param mask A bitmap masked against msg.sender's current bitmap at the word position
  function invalidateUnorderedNonces(uint256 wordPos, uint256 mask) external;
}
// SPDX-License-Identifier: BUSL-1.1
import {IStargateRouter} from './IStargateRouter.sol';

pragma solidity >=0.7.6;
pragma abicoder v2;

interface IStargateComposer is IStargateRouter {
  function stargateRouter() external view returns (address);
}
// SPDX-License-Identifier: BUSL-1.1

pragma solidity >=0.7.6;

interface IStargateReceiver {
  function sgReceive(
    uint16 _srcChainId, // the remote chainId sending the tokens
    bytes memory _srcAddress, // the remote Bridge address
    uint256 _nonce,
    address _token, // the token contract on the local chain
    uint256 amountLD, // the qty of local _token contract tokens
    bytes memory payload
  ) external;
}
// SPDX-License-Identifier: BUSL-1.1

pragma solidity >=0.7.6;
pragma abicoder v2;

interface IStargateRouter {
  struct lzTxObj {
    uint256 dstGasForCall;
    uint256 dstNativeAmount;
    bytes dstNativeAddr;
  }

  function swap(
    uint16 _dstChainId,
    uint256 _srcPoolId,
    uint256 _dstPoolId,
    address payable _refundAddress,
    uint256 _amountLD,
    uint256 _minAmountLD,
    lzTxObj memory _lzTxParams,
    bytes calldata _to,
    bytes calldata _payload
  ) external payable;
}
pragma solidity >=0.5.0;

interface IUniswapV2Pair {
  function getReserves()
    external
    view
    returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast);

  function swap(uint amount0Out, uint amount1Out, address to, bytes calldata data) external;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IUniswapV3Pool {
  function swap(
    address recipient,
    bool zeroForOne,
    int256 amountSpecified,
    uint160 sqrtPriceLimitX96,
    bytes calldata data
  ) external returns (int256 amount0, int256 amount1);

  function token0() external view returns (address);

  function token1() external view returns (address);

  function liquidity() external view returns (uint128);
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IEnergyShield {
  error CallFailed();
  error EthTransferFailed();

  struct SingleParams {
    address tokenOut;
    address target;
    bytes data;
    /**
     *
     * When true, the target is expected to deliver the tokens directly to `msg.sender`
     * When false, the target is expected to deliver the tokens to the energy shield
     */
    bool delivers;
  }

  struct MultiParams {
    address tokenOut;
    address[] targets;
    bytes data;
    /**
     * The offsets in data for each target excluding the first, which would be 0
     */
    uint256[] offsets;
    /**
     *
     * When true, the final target is expected to deliver the tokens directly to `msg.sender`
     * When false, the final target is expected to deliver the tokens to the energy shield
     */
    bool delivers;
  }

  function single(SingleParams calldata params) external payable returns (uint256 amountOut);

  function multi(MultiParams calldata params) external payable returns (uint256 amountOut);

  function drain(address token) external;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface ILibCurve {
  error UnhandledPoolKind();
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface ILibStarVault {
  /**
   * The swap fee is over the maximum allowed
   */
  error FeeTooHigh(uint256 maxFeeBps);

  event Fee(
    address indexed partner,
    address indexed token,
    uint256 partnerFee,
    uint256 protocolFee
  );
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface ILibUniV3Like {
  error CallbackAlreadyActive();
  error CallbackStillActive();
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface ILibWarp {
  event Warp(
    address indexed partner,
    address indexed tokenIn,
    address indexed tokenOut,
    uint256 amountIn,
    uint256 amountOut
  );
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IUniV3Callback {
  error CallbackInactive();
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {PermitParams} from '../libraries/PermitParams.sol';
import {ILibCurve} from '../interfaces/ILibCurve.sol';
import {ILibStarVault} from '../interfaces/ILibStarVault.sol';
import {ILibUniV3Like} from '../interfaces/ILibUniV3Like.sol';
import {ILibWarp} from '../interfaces/ILibWarp.sol';

interface IWarpLink is ILibCurve, ILibStarVault, ILibUniV3Like, ILibWarp {
  error UnhandledCommand();
  error InsufficientEthValue();
  error InsufficientOutputAmount();
  error InsufficientTokensDelivered();
  error UnexpectedTokenForWrap();
  error UnexpectedTokenForUnwrap();
  error UnexpectedTokenOut();
  error InsufficientAmountRemaining();
  error NotEnoughParts();
  error InconsistentPartTokenOut();
  error InconsistentPartPayerOut();
  error UnexpectedPayerForWrap();
  error NativeTokenNotSupported();
  error DeadlineExpired();
  error IllegalJumpInSplit();
  error JumpMustBeLastCommand();
  error InvalidSgReceiverSender();
  error InvalidSgReceiveSrcAddress();

  struct Params {
    address partner;
    uint16 feeBps;
    /**
     * How much below `amountOut` the user will accept
     */
    uint16 slippageBps;
    address recipient;
    address tokenIn;
    address tokenOut;
    uint256 amountIn;
    /**
     * The amount the user was quoted
     */
    uint256 amountOut;
    uint48 deadline;
    bytes commands;
  }

  function warpLinkEngage(Params calldata params) external payable;

  function warpLinkEngagePermit(
    Params calldata params,
    PermitParams calldata permit
  ) external payable;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {ICurvePoolKind1, ICurvePoolKind2, ICurvePoolKind3, ICurvePoolKind4} from '../interfaces/external/ICurvePool.sol';

/**
 * NOTE: Events and errors must be copied to ILibCurve
 */
library LibCurve {
  error UnhandledPoolKind();

  function exchange(
    uint8 kind,
    bool underlying,
    address pool,
    uint256 eth,
    uint8 i,
    uint8 j,
    uint256 dx,
    uint256 min_dy,
    bool useEth
  ) internal {
    if (kind == 1) {
      if (underlying) {
        ICurvePoolKind1(pool).exchange_underlying{value: eth}(
          int128(uint128(i)),
          int128(uint128(j)),
          dx,
          min_dy
        );
      } else {
        ICurvePoolKind1(pool).exchange{value: eth}(
          int128(uint128(i)),
          int128(uint128(j)),
          dx,
          min_dy
        );
      }
    } else if (kind == 2) {
      if (underlying) {
        ICurvePoolKind2(pool).exchange_underlying{value: eth}(
          int128(uint128(i)),
          int128(uint128(j)),
          dx,
          min_dy
        );
      } else {
        ICurvePoolKind2(pool).exchange{value: eth}(
          int128(uint128(i)),
          int128(uint128(j)),
          dx,
          min_dy
        );
      }
    } else if (kind == 3) {
      if (underlying) {
        ICurvePoolKind3(pool).exchange_underlying{value: eth}(uint256(i), uint256(j), dx, min_dy);
      } else if (useEth) {
        ICurvePoolKind3(pool).exchange{value: eth}(uint256(i), uint256(j), dx, min_dy, true);
      } else {
        ICurvePoolKind3(pool).exchange(uint256(i), uint256(j), dx, min_dy);
      }
    } else if (kind == 4) {
      if (underlying) {
        revert UnhandledPoolKind();
      } else {
        ICurvePoolKind4(pool).exchange{value: eth}(uint256(i), uint256(j), dx, min_dy);
      }
    } else {
      revert UnhandledPoolKind();
    }
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * NOTE: Events and errors must be copied to ILibStarVault
 */
library LibStarVault {
  /**
   * The swap fee is over the maximum allowed
   */
  error FeeTooHigh(uint256 maxFeeBps);

  event Fee(
    address indexed partner,
    address indexed token,
    uint256 partnerFee,
    uint256 protocolFee
  );

  struct State {
    /**
     * Token balances per partner
     * Mapping: Partner -> token -> balance
     */
    mapping(address => mapping(address => uint256)) partnerBalances;
    /**
     * Total balances per token for all partners.
     * Mapping: token -> balance
     */
    mapping(address => uint256) partnerBalancesTotal;
  }

  uint256 private constant MAX_FEE_BPS = 2_000;

  function state() internal pure returns (State storage s) {
    /**
     * NOTE: Three storage slots used to store all partners addresses and partner tokens were
     * removed to save gas.
     */
    unchecked {
      uint256 storagePosition = uint256(keccak256('diamond.storage.LibStarVault')) + 3;

      assembly {
        s.slot := storagePosition
      }
    }
  }

  /**
   * By using a library function we ensure that the storage used by the library is whichever contract
   * is calling this function
   */
  function registerCollectedFee(
    address partner,
    address token,
    uint256 partnerFee,
    uint256 protocolFee
  ) internal {
    State storage s = state();

    unchecked {
      s.partnerBalances[partner][token] += partnerFee;
      s.partnerBalancesTotal[token] += partnerFee;
    }

    emit Fee(partner, token, partnerFee, protocolFee);
  }

  function calculateAndRegisterFee(
    address partner,
    address token,
    uint256 feeBps,
    uint256 amountOutQuoted,
    uint256 amountOutActual
  ) internal returns (uint256 amountOutUser_) {
    if (feeBps > MAX_FEE_BPS) {
      revert FeeTooHigh(MAX_FEE_BPS);
    }

    unchecked {
      uint256 feeTotal;
      uint256 feeBasis = amountOutActual;

      if (amountOutActual > amountOutQuoted) {
        // Positive slippage
        feeTotal = amountOutActual - amountOutQuoted;

        // Change the fee basis for use below
        feeBasis = amountOutQuoted;
      }

      // Fee taken from actual
      feeTotal += (feeBasis * feeBps) / 10_000;

      // If a partner is set, split the fee in half
      uint256 feePartner = partner == address(0) ? 0 : (feeTotal * 50) / 100;
      uint256 feeProtocol = feeTotal - feePartner;

      if (feeProtocol > 0) {
        registerCollectedFee(partner, token, feePartner, feeProtocol);
      }

      return amountOutActual - feeTotal;
    }
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IUniswapV2Pair} from 'contracts/interfaces/external/IUniswapV2Pair.sol';

library LibUniV2Like {
  function getAmountsOut(
    uint16[] memory poolFeesBps,
    uint256 amountIn,
    address[] memory tokens,
    address[] memory pools
  ) internal view returns (uint256[] memory amounts) {
    uint256 poolLength = pools.length;

    amounts = new uint256[](tokens.length);
    amounts[0] = amountIn;

    for (uint256 index; index < poolLength; ) {
      address token0 = tokens[index];
      address token1 = tokens[index + 1];

      // For 30 bps, multiply by 9970
      uint256 feeFactor = 10_000 - poolFeesBps[index];

      (uint256 reserveIn, uint256 reserveOut, ) = IUniswapV2Pair(pools[index]).getReserves();

      if (token0 > token1) {
        (reserveIn, reserveOut) = (reserveOut, reserveIn);
      }

      unchecked {
        amountIn =
          ((amountIn * feeFactor) * reserveOut) /
          ((reserveIn * 10_000) + (amountIn * feeFactor));
      }

      // Recycling `amountIn`
      amounts[index + 1] = amountIn;

      unchecked {
        index++;
      }
    }
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * NOTE: Events and errors must be copied to ILibUniV3Like
 */
library LibUniV3Like {
  error CallbackAlreadyActive();
  error CallbackStillActive();

  bytes32 constant DIAMOND_STORAGE_SLOT = keccak256('diamond.storage.LibUniV3Like');

  /// @dev The minimum value that can be returned from #getSqrtRatioAtTick. Equivalent to getSqrtRatioAtTick(MIN_TICK)
  uint160 internal constant MIN_SQRT_RATIO = 4295128739 + 1;

  /// @dev The maximum value that can be returned from #getSqrtRatioAtTick. Equivalent to getSqrtRatioAtTick(MAX_TICK)
  uint160 internal constant MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970342 - 1;

  struct CallbackState {
    uint256 amount;
    address payer;
    address token;
    /**
     * Whether to use a permit transfer (0 or 1)
     */
    uint256 usePermit;
  }

  struct State {
    // TODO: Does this help by using `MSTORE8`?
    uint8 isActive;
    /**
     * Transient storage variable used in the callback
     */
    CallbackState callback;
  }

  function state() internal pure returns (State storage s) {
    bytes32 slot = DIAMOND_STORAGE_SLOT;

    assembly {
      s.slot := slot
    }
  }

  function beforeCallback(CallbackState memory callback) internal {
    if (state().isActive == 1) {
      revert CallbackAlreadyActive();
    }

    state().isActive = 1;
    state().callback = callback;
  }

  function afterCallback() internal view {
    if (state().isActive == 1) {
      // The field is expected to be zeroed out by the callback
      revert CallbackStillActive();
    }
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {IWETH} from '@uniswap/v2-periphery/contracts/interfaces/IWETH.sol';
import {IPermit2} from '../interfaces/external/IPermit2.sol';
import {IStargateComposer} from '../interfaces/external/IStargateComposer.sol';
import {IEnergyShield} from '../interfaces/IEnergyShield.sol';

/**
 * NOTE: Events and errors must be copied to ILibWarp
 */
library LibWarp {
  event Warp(
    address indexed partner,
    address indexed tokenIn,
    address indexed tokenOut,
    uint256 amountIn,
    uint256 amountOut
  );

  struct State {
    IWETH weth;
    IPermit2 permit2;
    IStargateComposer stargateComposer;
    uint256 unusedEnergyShieldLegacy;
    IEnergyShield energyShield;
  }

  bytes32 constant DIAMOND_STORAGE_SLOT = keccak256('diamond.storage.LibWarp');

  function state() internal pure returns (State storage s) {
    bytes32 slot = DIAMOND_STORAGE_SLOT;

    assembly {
      s.slot := slot
    }
  }

  function applySlippage(uint256 amount, uint16 slippage) internal pure returns (uint256) {
    return (amount * (10_000 - slippage)) / 10_000;
  }
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

struct PermitParams {
  uint256 nonce;
  bytes signature;
}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * Stream reader
 *
 * Note that the stream position is always behind by one as per the
 * original implementation
 *
 * See https://github.com/sushiswap/sushiswap/blob/master/protocols/route-processor/contracts/InputStream.sol
 */
library Stream {
  function createStream(bytes memory data) internal pure returns (uint256 stream) {
    assembly {
      // Get a pointer to the next free memory
      stream := mload(0x40)

      // Move the free memory pointer forward by 64 bytes, since
      // this function will store 2 words (64 bytes) to memory.
      mstore(0x40, add(stream, 64))

      // Store a pointer to the data in the first word of the stream
      mstore(stream, data)

      // Store a pointer to the end of the data in the second word of the stream
      let length := mload(data)
      mstore(add(stream, 32), add(data, length))
    }
  }

  function isNotEmpty(uint256 stream) internal pure returns (bool) {
    uint256 pos;
    uint256 finish;
    assembly {
      pos := mload(stream)
      finish := mload(add(stream, 32))
    }
    return pos < finish;
  }

  function readUint8(uint256 stream) internal pure returns (uint8 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 1)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint16(uint256 stream) internal pure returns (uint16 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 2)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint24(uint256 stream) internal pure returns (uint24 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 3)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint32(uint256 stream) internal pure returns (uint32 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 4)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint48(uint256 stream) internal pure returns (uint48 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 6)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint160(uint256 stream) internal pure returns (uint160 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 20)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readUint256(uint256 stream) internal pure returns (uint256 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 32)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readBytes32(uint256 stream) internal pure returns (bytes32 res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 32)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readAddress(uint256 stream) internal pure returns (address res) {
    assembly {
      let pos := mload(stream)
      pos := add(pos, 20)
      res := mload(pos)
      mstore(stream, pos)
    }
  }

  function readBytes(uint256 stream) internal pure returns (bytes memory res) {
    assembly {
      let pos := mload(stream)
      res := add(pos, 32)
      let length := mload(res)
      mstore(stream, add(res, length))
    }
  }

  function readAddresses(
    uint256 stream,
    uint256 count
  ) internal pure returns (address[] memory res) {
    res = new address[](count);

    for (uint256 index; index < count; ) {
      res[index] = readAddress(stream);

      unchecked {
        index++;
      }
    }
  }

  function readUint16s(uint256 stream, uint256 count) internal pure returns (uint16[] memory res) {
    res = new uint16[](count);

    for (uint256 index; index < count; ) {
      res[index] = readUint16(stream);

      unchecked {
        index++;
      }
    }
  }
}
