SushiSwap MISO — the batch mixin, the auction, and the two lines that turn one payment into many

Provenance. `sushiswap/miso` (GitHub), fetched 2026-12-17: `contracts/Utils/BoringBatchable.sol` (§1) and
`contracts/Auctions/DutchAuction.sol` (§2-§6), plus `spec/dutchAuction.spec` (§7). The `master` branch carries
the **patched** `DutchAuction`; the deployment that held the 109,000 ETH is the same contract with the final
`require` of `commitEth` absent (§3, and fix.md §2 for the line added). The two versions are marked separately
below so nothing is presented as deployed code that was not.

================================================================================
§1  `BoringBatchable` — the loop, and the comment that names the bug
================================================================================

Verbatim. `F2` is the whole vulnerability, written as a comment in the library, by its author, in 2021-01:

    pragma solidity 0.6.12;
    pragma experimental ABIEncoderV2;

    // solhint-disable avoid-low-level-calls
    // solhint-disable no-inline-assembly

    // Audit on 5-Jan-2021 by Keno and BoringCrypto

    import "./BoringERC20.sol";

    contract BaseBoringBatchable {
        /// @dev Helper function to extract a useful revert message from a failed call.
        /// If the returned data is malformed or not correctly abi encoded then this call can fail itself.
        function _getRevertMsg(bytes memory _returnData) internal pure returns (string memory) {
            // If the _res length is less than 68, then the transaction failed silently (without a revert message)
            if (_returnData.length < 68) return "Transaction reverted silently";

            assembly {
                // Slice the sighash.
                _returnData := add(_returnData, 0x04)
            }
            return abi.decode(_returnData, (string)); // All that remains is the revert string
        }

        /// @notice Allows batched call to self (this contract).
        /// @param calls An array of inputs for each call.
        /// @param revertOnFail If True then reverts after a failed call and stops doing further calls.
        /// @return successes An array indicating the success of a call, mapped one-to-one to `calls`.
        /// @return results An array with the returned data of each function call, mapped one-to-one to `calls`.
        // F1: External is ok here because this is the batch function, adding it to a batch makes no sense
        // F2: Calls in the batch may be payable, delegatecall operates in the same context, so each call in the batch has access to msg.value
        // C3: The length of the loop is fully under user control, so can't be exploited
        // C7: Delegatecall is only used on the same contract, so it's safe
        function batch(bytes[] calldata calls, bool revertOnFail) external payable returns (bool[] memory successes, bytes[] memory results) {
            successes = new bool[](calls.length);
            results = new bytes[](calls.length);
            for (uint256 i = 0; i < calls.length; i++) {
                (bool success, bytes memory result) = address(this).delegatecall(calls[i]);
                require(success || !revertOnFail, _getRevertMsg(result));
                successes[i] = success;
                results[i] = result;
            }
        }
    }

    contract BoringBatchable is BaseBoringBatchable {
        /// @notice Call wrapper that performs `ERC20.permit` on `token`.
        /// Lookup `IERC20.permit`.
        // F6: Parameters can be used front-run the permit and the user's permit will fail (due to nonce or other revert)
        //     if part of a batch this could be used to grief once as the second call would not need the permit
        function permitToken(
            IERC20 token,
            address from,
            address to,
            uint256 amount,
            uint256 deadline,
            uint8 v,
            bytes32 r,
            bytes32 s
        ) public {
            token.permit(from, to, amount, deadline, v, r, s);
        }
    }

Two review comments matter for how this was missed:

    // C3: The length of the loop is fully under user control, so can't be exploited

is true about *length* (no gas griefing by the caller on itself) and says nothing about *what each iteration
sees*. And `F2` is classified as an `F` — a "footgun", the library's own taxonomy for "dangerous but the
library is not broken" — rather than as a defect to be fixed. The audit line at the top, "Audit on 5-Jan-2021 by
Keno and BoringCrypto", is the provenance of the F2 comment itself.

================================================================================
§2  `DutchAuction` — the inheritance that makes it payable
================================================================================

Verbatim, `contracts/Auctions/DutchAuction.sol`:

    /// @notice Attribution to delta.financial
    /// @notice Attribution to dutchswap.com

    contract DutchAuction is IMisoMarket, MISOAccessControls, BoringBatchable, SafeTransfer, Documents , ReentrancyGuard  {
        using BoringMath for uint256;
        using BoringMath128 for uint128;
        using BoringMath64 for uint64;

`BoringBatchable` is fourth in the list. There is no override, no `batch` wrapper, no `payable` guard, and no
`msg.value` accounting variable anywhere in the contract — the mixin's `payable batch` is the auction's
`payable batch`.

================================================================================
§3  `commitEth` — deployed, and patched
================================================================================

3a. THE VULNERABLE VERSION, as verified on `0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e`'s Etherscan page and reproduced in
the analyses of 2021-08-18/19 — the function ends at the refund transfer:

    /**
     * @notice Checks the amount of ETH to commit and adds the commitment. Refunds the buyer if commit is too high.
     * @param _beneficiary Auction participant ETH address.
     */
    function commitEth(
        address payable _beneficiary,
        bool readAndAgreedToMarketParticipationAgreement
    )
        public payable
    {
        require(paymentCurrency == ETH_ADDRESS, "DutchAuction: payment currency is not ETH address");
        if(readAndAgreedToMarketParticipationAgreement == false) {
            revertBecauseUserDidNotProvideAgreement();
        }
        // Get ETH able to be committed
        uint256 ethToTransfer = calculateCommitment(msg.value);

        /// @notice Accept ETH Payments.
        uint256 ethToRefund = msg.value.sub(ethToTransfer);
        if (ethToTransfer > 0) {
            _addCommitment(_beneficiary, ethToTransfer);
        }
        /// @notice Return any ETH to be refunded.
        if (ethToRefund > 0) {
            _beneficiary.transfer(ethToRefund);
        }
    }

Read it as the attacker does. Every line is correct for a single call from a single payer:

  - `msg.value` is the payment — the only input that carries ETH into the contract;
  - `calculateCommitment(msg.value)` clamps it to whatever capacity is left;
  - the difference is returned, because rejecting the whole transaction would be hostile to a user who
    over-bid by a rounding error;
  - `.transfer` (2300 gas) rather than `.call` — no reentrancy here, and irrelevant to this bug.

3b. THE PATCHED VERSION, `master`, `contracts/Auctions/DutchAuction.sol` — identical except for the last
statement, which is the fix:

        /// @notice Revert if commitmentsTotal exceeds the balance
        require(marketStatus.commitmentsTotal <= address(this).balance, "DutchAuction: The committed ETH exceeds the balance");
    }

Branch-level detail: the refund is `_beneficiary.transfer(ethToRefund)`, so an attacker needs no fallback —
`_beneficiary` is a parameter and can be an EOA. There is no `nonReentrant` on `commitEth`; the guard is on
`commitTokensFrom`, `finalize` and `withdrawTokens`.

================================================================================
§4  `calculateCommitment` — the clamp that produces the refund
================================================================================

Verbatim. This is the function that makes the second batched call compute a transfer of `0` — and therefore a
refund of the whole `msg.value`:

    /**
     * @notice Calculates the amount able to be committed during an auction.
     * @param _commitment Commitment user would like to make.
     * @return committed Amount allowed to commit.
     */
    function calculateCommitment(uint256 _commitment) public view returns (uint256 committed) {
        uint256 maxCommitment = uint256(marketInfo.totalTokens).mul(clearingPrice()).div(1e18);
        if (uint256(marketStatus.commitmentsTotal).add(_commitment) > maxCommitment) {
            return maxCommitment.sub(uint256(marketStatus.commitmentsTotal));
        }
        return _commitment;
    }

`clearingPrice()` is time-dependent in a Dutch auction, so `maxCommitment` moves. In the exploit's steady state
the cap is saturated, so the branch is taken and the return is `max - commitmentsTotal` — zero once full.
`commitmentsTotal` is read live, per call, because each delegatecall re-executes this function.

================================================================================
§5  `_addCommitment` — one write, no payment check
================================================================================

Verbatim:

    function _addCommitment(address _addr, uint256 _commitment) internal {
        require(block.timestamp >= uint256(marketInfo.startTime) && block.timestamp <= uint256(marketInfo.endTime), "DutchAuction: outside auction hours");
        MarketStatus storage status = marketStatus;

        uint256 newCommitment = commitments[_addr].add(_commitment);
        if (status.usePointList) {
            require(IPointList(pointList).hasPoints(_addr, newCommitment));
        }

        commitments[_addr] = newCommitment;
        status.commitmentsTotal = BoringMath.to128(uint256(status.commitmentsTotal).add(_commitment));
        emit AddedCommitment(_addr, _commitment);
    }

Note what is *not* here: no comparison against `address(this).balance`, no per-transaction accumulator, no
"already spent this `msg.value`" flag. The function trusts its caller (`commitEth`) to have already received the
money — which it has, once, for N calls. This is the exact spot the patch anchors its `require` (the balance
check is done in `commitEth` after `_addCommitment`, so it covers every path that credits a commitment).

The point-list hook in the middle is what the war room used for the batch auction, because it is the only
external call made per commitment: `hasPoints` is `view`, so it runs under `STATICCALL`, which is why a pause
built there can read the contract balance but cannot write state.

================================================================================
§6  The two payout paths — tokens, and refunds
================================================================================

`tokensClaimable`, verbatim — why a fake commitment is worth tokens:

    function tokensClaimable(address _user) public view returns (uint256 claimerCommitment) {
        if (commitments[_user] == 0) return 0;
        uint256 unclaimedTokens = IERC20(auctionToken).balanceOf(address(this));

        claimerCommitment = commitments[_user].mul(uint256(marketInfo.totalTokens)).div(uint256(marketStatus.commitmentsTotal));
        claimerCommitment = claimerCommitment.sub(claimed[_user]);

        if(claimerCommitment > unclaimedTokens){
            claimerCommitment = unclaimedTokens;
        }
    }

`withdrawTokens`, verbatim — the other half, and the reason the exploit needs a *successful* auction to convert
the ETH loss into a token gain, but not to take the ETH:

    function withdrawTokens(address payable beneficiary) public   nonReentrant  {
        if (auctionSuccessful()) {
            require(marketStatus.finalized, "DutchAuction: not finalized");
            /// @dev Successful auction! Transfer claimed tokens.
            uint256 tokensToClaim = tokensClaimable(beneficiary);
            require(tokensToClaim > 0, "DutchAuction: No tokens to claim");
            claimed[beneficiary] = claimed[beneficiary].add(tokensToClaim);
            _safeTokenPayment(auctionToken, beneficiary, tokensToClaim);
        } else {
            /// @dev Auction did not meet reserve price.
            /// @dev Return committed funds back to user.
            require(block.timestamp > uint256(marketInfo.endTime), "DutchAuction: auction has not finished yet");
            uint256 fundsCommitted = commitments[beneficiary];
            commitments[beneficiary] = 0; // Stop multiple withdrawals and free some gas
            _safeTokenPayment(paymentCurrency, beneficiary, fundsCommitted);
        }
    }

and `finalize`, which pays the whole `commitmentsTotal` to the creator's wallet — the call that a drained
contract can no longer satisfy, and the call the rescue used to remove the ETH from harm's way:

    function finalize() public   nonReentrant  {
        require(hasAdminRole(msg.sender)
                || hasSmartContractRole(msg.sender)
                || wallet == msg.sender
                || finalizeTimeExpired(), "DutchAuction: sender must be an admin");

        require(marketInfo.totalTokens > 0, "Not initialized");
        MarketStatus storage status = marketStatus;
        require(!status.finalized, "DutchAuction: auction already finalized");
        if (auctionSuccessful()) {
            /// @dev Successful auction
            /// @dev Transfer contributed tokens to wallet.
            _safeTokenPayment(paymentCurrency, wallet, uint256(status.commitmentsTotal));
        } else {
            /// @dev Failed auction
            /// @dev Return auction tokens back to wallet.
            require(block.timestamp > uint256(marketInfo.endTime), "DutchAuction: auction has not finished yet");
            _safeTokenPayment(auctionToken, wallet, uint256(marketInfo.totalTokens));
        }
        status.finalized = true;
        emit AuctionFinalized();
    }

================================================================================
§7  The specification that was already there — `spec/dutchAuction.spec`
================================================================================

Verbatim from `sushiswap/miso`, the Certora specification that is part of the audit evidence Sushi cites. The
rule below states the property the patch enforces, and it is parametric over methods, so `batch` is in scope:

    // The payamentToken balance of the systems is at least as the sum of
    // commitments until the auction is successfully finalized
    rule commitmentsLeqPaymentTokensBalance(bool auctionSuccess, method f) {
        env eF;
        env e;

        require eF.msg.sender != currentContract; // needed for commitTokens and commitTokensFrom
        require e.block.timestamp == eF.block.timestamp;
        require auctionSuccess == auctionSuccessful(e);

        // need to do this for initialization methods since they change the paymentCurrency
        // and the auctionToken.
        address paymentToken = paymentCurrency();
        address auctionCurrency = auctionToken();
        require auctionCurrency != paymentToken;
        //safe assumption - proven
        require sumCommitments() <= getCommitmentsTotal();

        // finalize reduces the system's balance in case of a successful auction
        require(f.selector != finalize().selector || !auctionSuccess);

        require tokenBalanceOf(paymentToken, currentContract) >= sumCommitments();

        calldataarg args;
        f(eF, args);

        assert tokenBalanceOf(paymentToken, currentContract) >= sumCommitments();
    }

The same file also carries the invariants the exploit *does* preserve — `commitmentsTotal()` (the ghost sum of
per-user commitments equals `commitmentsTotal`) and `sumLessThanTotal()` — which is worth internalising: an
auction whose `commitmentsTotal` bookkeeping is perfect, and whose ETH is gone, passes the bookkeeping
invariants and fails only the solvency one. And a comment listing the rules that were timing out
("Rules that are timing out." above `additivityOfCommitEth`) — the ordinary, unavoidable shape of a prover run,
recorded in the repo.

Whether this rule ran green on the deployed artifact cannot be determined from what is public; audit.md says so
instead of guessing.
