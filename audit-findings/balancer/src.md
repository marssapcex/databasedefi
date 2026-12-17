Balancer — the rounding and the zero-supply branch, verbatim

Provenance. balancer/balancer-v2-monorepo, three files, quoted unmodified:

  §1  pkg/solidity-utils/contracts/helpers/ScalingHelpers.sol   — the rounding primitive
  §2  pkg/pool-linear/contracts/LinearMath.sol                  — the `bptSupply == 0` branch
  §3  pkg/pool-linear/contracts/LinearPool.sol                  — swap dispatch and `_getVirtualSupply`

These are the library files that the deployed bb-a-* Linear Pools were built against; the pools
themselves are frozen and were never replaced. §1 and §2 are the exact functions both Balancer's and
the independent post-mortems name as the root cause. §3 is the current (refactored `NewBasePool`)
version of the pool contract: the deployed 2021-22 pools had a different dispatch shape, but the
downscaling site and the virtual-supply definition are the same — which is why the published PoC still
reproduces against a mainnet fork.

================================================================================
§1  ScalingHelpers — three directions of rounding, and the one that returns zero
================================================================================

/**
 * @dev Applies `scalingFactor` to `amount`, resulting in a larger or equal value depending on whether it needed
 * scaling or not.
 */
function _upscale(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    // Upscale rounding wouldn't necessarily always go in the same direction: in a swap for example the balance of
    // token in should be rounded up, and that of token out rounded down. This is the only place where we round in
    // the same direction for all amounts, as the impact of this rounding is expected to be minimal.
    return FixedPoint.mulDown(amount, scalingFactor);
}

/**
 * @dev Reverses the `scalingFactor` applied to `amount`, resulting in a smaller or equal value depending on
 * whether it needed scaling or not. The result is rounded down.
 */
function _downscaleDown(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    return FixedPoint.divDown(amount, scalingFactor);
}

/**
 * @dev Reverses the `scalingFactor` applied to `amount`, resulting in a smaller or equal value depending on
 * whether it needed scaling or not. The result is rounded up.
 */
function _downscaleUp(uint256 amount, uint256 scalingFactor) pure returns (uint256) {
    return FixedPoint.divUp(amount, scalingFactor);
}

The comment on `_upscale` is the whole incident, written down years early: *"the impact of this
rounding is expected to be minimal."* It is minimal per operation, and unbounded per batch of
operations chosen by an adversary. For a 6-decimal token the scaling factor is `1e12`, so

    _downscaleDown(999_999_999_999, 1e12) == 0

A swap whose output is that dust pays the caller nothing — and, in the pool's accounting, still accepts
and records the input.

================================================================================
§2  LinearMath — `bptSupply == 0` means "price everything at 1:1"
================================================================================

    function _calcBptOutPerMainIn(
        uint256 mainIn,
        uint256 mainBalance,
        uint256 wrappedBalance,
        uint256 bptSupply,
        Params memory params
    ) internal pure returns (uint256) {
        // Amount out, so we round down overall.

        if (bptSupply == 0) {
            // BPT typically grows in the same ratio the invariant does. The first time liquidity is added however, the
            // BPT supply is initialized to equal the invariant (which in this case is just the nominal main balance as
            // there is no wrapped balance).
            return _toNominal(mainIn, params);
        }

        uint256 previousNominalMain = _toNominal(mainBalance, params);
        uint256 afterNominalMain = _toNominal(mainBalance.add(mainIn), params);
        uint256 deltaNominalMain = afterNominalMain.sub(previousNominalMain);
        uint256 invariant = _calcInvariant(previousNominalMain, wrappedBalance);
        return Math.divDown(Math.mul(bptSupply, deltaNominalMain), invariant);
    }

    function _calcMainInPerBptOut(
        uint256 bptOut,
        uint256 mainBalance,
        uint256 wrappedBalance,
        uint256 bptSupply,
        Params memory params
    ) internal pure returns (uint256) {
        // Amount in, so we round up overall.

        if (bptSupply == 0) {
            // BPT typically grows in the same ratio the invariant does. The first time liquidity is added however, the
            // BPT supply is initialized to equal the invariant (which in this case is just the nominal main balance as
            // there is no wrapped balance).
            return _fromNominal(bptOut, params);
        }

        uint256 previousNominalMain = _toNominal(mainBalance, params);
        uint256 invariant = _calcInvariant(previousNominalMain, wrappedBalance);
        uint256 deltaNominalMain = Math.divUp(Math.mul(invariant, bptOut), bptSupply);
        uint256 afterNominalMain = previousNominalMain.add(deltaNominalMain);
        uint256 newMainBalance = _fromNominal(afterNominalMain, params);
        return newMainBalance.sub(mainBalance);
    }

Both branches are labelled "the first time liquidity is added". `bptSupply` is not a storage flag; it
is computed per call from the pool's balances. On a live pool it can be driven to zero, and then these
two functions stop pricing against the invariant and start converting at par — `_toNominal` /
`_fromNominal` are linear, so the ratio collapses to ~1 (modulo the target band).

================================================================================
§3  LinearPool — where the output is downscaled, and what "supply" is
================================================================================

    function _swapGivenWrappedIn(
        SwapRequest memory request,
        uint256[] memory balances,
        LinearMath.Params memory params
    ) internal view returns (uint256) {
        _require(request.tokenOut == _mainToken || request.tokenOut == this, Errors.INVALID_TOKEN);
        return
            request.tokenOut == this
                ? LinearMath._calcBptOutPerWrappedIn(
                    request.amount,
                    balances[_mainIndex],
                    balances[_wrappedIndex],
                    _getVirtualSupply(balances[_BPT_INDEX]),
                    params
                )
                : LinearMath._calcMainOutPerWrappedIn(request.amount, balances[_mainIndex], params);
    }

and the definition of the quantity every formula divides by:

    // This is the maximum token amount the Vault can hold. In regular operation, the total BPT supply remains constant
    // and equal to _INITIAL_BPT_SUPPLY, but most of it remains in the Pool, waiting to be exchanged for tokens. The
    // actual amount of BPT in circulation is the total supply minus the amount held by the Pool, and is known as the
    // 'virtual supply'.

    uint256 private constant _INITIAL_BPT_SUPPLY = 2**(112) - 1;

and in recovery-mode exit, the same quantity again:

        uint256 virtualSupply = _getVirtualSupply(registeredBalances[bptIndex]);
        uint256 bptRatio = bptAmountIn.divDown(virtualSupply);

`virtualSupply = totalSupply - bptHeldByPool`. Two consequences the design did not separate:

    the rate is `(nominal main + wrapped) / virtualSupply`, so anything that changes the BPT balance
    changes the price — and a zero-priced swap output does exactly that, one-sided

    `virtualSupply` can be made arbitrarily small, including zero, without the pool ever being
    uninitialised — which reaches the branch in §2

================================================================================
§4  What the parent pool trusted

The Composable Stable Pool (`bb-a-USD`) holds the three Linear Pool BPTs as its assets and, for each,
caches a rate read from the constituent: `_updateTokenRateCache` calls the token's `getRate()` and
stores it, and the cached value becomes a scaling factor in the parent's own maths. So a displaced
rate inside `bb-a-USDC` is not a local mispricing — it is an input to the parent's invariant, and the
parent will happily trade its other constituents against it.

That is the trust boundary of this incident, and it is the same shape as the rest of this collection:
a value produced by one component, consumed by another without a bound, where the producer's output
was a number an attacker could choose.
