BarnBridge — the pre-fix source: an open sweep function, and thresholds that shrink with the protocol

Two repositories, both archived and untouched since 2022. §1 the governance arithmetic, §2 the admin channel that the proposal
seized, §3 the unauthenticated sweep, §4 the pull from arbitrary wallets, §5 what the receipt says was actually called.
Nothing here is a bug in the sense of "code does not do what it says". Every function does exactly what it says; the
composition is the vulnerability.

================================================================================
§1  `BarnBridge-DAO/contracts/Governance.sol` — quorum and creation threshold are percentages of *stake*
================================================================================

    function _getCreationThreshold() internal view returns (uint256) {
        return barn.bondStaked().div(100);
    }

    function _getQuorum(uint256 proposalId) internal view returns (uint256) {
        Proposal storage proposal = proposals[proposalId];
        return barn.bondStakedAtTs(_getSnapshotTimestamp(proposal)).mul(proposal.parameters.minQuorum).div(100);
    }

    function _getAcceptanceThreshold(uint256 proposalId) internal view returns (uint256) {
        Proposal storage proposal = proposals[proposalId];
        return (proposal.forVotes + proposal.againstVotes).mul(proposal.parameters.acceptanceThreshold).div(100);
    }

Read the first two together. The right to submit a proposal is `1% of what is currently staked`. The obligation to reach quorum
is `40% of what was staked at the snapshot`. Neither is a fraction of BOND's **supply**. Compare with almost any other DAO,
where quorum is a fraction of supply precisely so that apathy cannot be turned into a weapon: here, apathy *is* the weapon,
because every exit lowers the ceiling. Both numbers are measured against the set of people who still care — which, in a
protocol that has been dead since 2023, is a set small enough to buy outright.

Parameters as committed (`contracts/Parameters.sol`, `abstract contract Parameters`):

    uint256 public warmUpDuration = 4 days;
    uint256 public activeDuration = 4 days;
    uint256 public queueDuration = 4 days;
    uint256 public gracePeriodDuration = 4 days;

    uint256 public acceptanceThreshold = 60;
    uint256 public minQuorum = 40;

    uint256 constant ACTIVATION_THRESHOLD = 400_000*10**18;
    uint256 constant PROPOSAL_MAX_ACTIONS = 10;

**Discrepancy worth recording:** the repo defaults are 4/4/4/4 days, but the deployed DAO is reported (BlockSec, and implied by
the on-chain timeline: submitted ~05-08 Jul, voted 11 Jul, executed 15 Jul) as **2-day warm-up, 3-day vote, 2-day queue**.
`setWarmUpDuration` / `setQueueDuration` / `setActiveDuration` are `onlyDAO`, so the deployed values were set by proposal and
cannot be read from this repository. The numbers that matter for the attack — `minQuorum = 40`, `acceptanceThreshold = 60` —
are consistent across both.

And the timing detail that kills the "but there is a timelock" defence: `queue()` computes

    uint256 eta = proposal.createTime + proposal.parameters.warmUpDuration
                + proposal.parameters.activeDuration + proposal.parameters.queueDuration;

i.e. the delay exists **before** the payload runs, which is a good property and gave the world four days of warning. It did not
matter, because four days of warning is worthless without someone watching — the proposal was public, titled as an upgrade, and
had zero NO votes.

================================================================================
§2  `BarnBridge-SmartYieldBonds/contracts/providers/CompoundProvider.sol` — one address decides who may pull
================================================================================

    address public override controller;

    modifier onlyController {
      require(
        msg.sender == controller,
        "PPC: only controller"
      );
      _;
    }

    modifier onlySmartYieldOrController {
      require(
        msg.sender == smartYield || msg.sender == controller,
        "PPC: only smartYield/controller"
      );
      _;
    }

    modifier onlyControllerOrDao {
      require(
        msg.sender == controller || msg.sender == CompoundController(controller).dao(),
        "PPC: only controller/DAO"
      );
      _;
    }

    function setController(address newController_)
      external override
      onlyControllerOrDao
    {
      // remove allowance on old controller
      IERC20 rewardToken = IERC20(IComptroller(ICToken(cToken).comptroller()).getCompAddress());
      rewardToken.safeApprove(controller, 0);

      controller = newController_;

      // give allowance to new controler
      updateAllowances();
    }

Note the shape of `onlyControllerOrDao`: the Provider consults **the controller it currently trusts** to ask who the DAO is.
`CompoundController(controller).dao()`. So the trust graph is Provider → Controller → DAO, and the DAO is whatever the
governance contract says it is. There is no second opinion anywhere in the chain, and no on-chain delay between "the DAO
passed a proposal" and "this address may now pull USDC from fifty wallets".

`setController` is the function proposal #14 called. It is a legitimate, documented, admin-only function. It has a single
job, it does that job correctly, and it is the whole attack surface.

================================================================================
§3  The same file — `transferFees()`, which has no access control at all
================================================================================

    function transferFees()
      external
      override
    {
      _withdrawProviderInternal(underlyingFees, 0);
      underlyingFees = 0;

      uint256 fees = IERC20(uToken).balanceOf(address(this));
      address to = CompoundController(controller).feesOwner();

      IERC20(uToken).safeTransfer(to, fees);

      emit TransferFees(msg.sender, to, fees);
    }

`external override` with **no modifier**. Anyone on Ethereum can call this. It measures the contract's entire underlying balance
and sends it to `CompoundController(controller).feesOwner()` — an address read from a contract that, as of §2, the attacker had
just replaced.

This is the cleanest statement of the finding in the whole folder: the exfiltration path needed **no new code**. The attacker
did not upload a malicious provider, did not exploit a reentrancy, did not touch storage. He changed one pointer and let the
existing, audited, unmodified sweep function do the transfer — with `msg.sender` being whoever called it, which he controlled.

(The `_withdrawProviderInternal(underlyingFees, 0)` call above matters for a subtle reason: it pulls the accumulated fee
portion out of Compound first. After the attacker had pushed victim USDC into the Provider via §4, those funds sit as
`underlyingFees` plus balance, and this call makes them withdrawable as cash.)

================================================================================
§4  `_takeUnderlying` — `from_` is an arbitrary address
================================================================================

    // take underlyingAmount_ from from_
    function _takeUnderlying(address from_, uint256 underlyingAmount_)
      external override
      onlySmartYieldOrController
    {
        uint256 balanceBefore = IERC20(uToken).balanceOf(address(this));
        IERC20(uToken).safeTransferFrom(from_, address(this), underlyingAmount_);
        uint256 balanceAfter = IERC20(uToken).balanceOf(address(this));
        require(
          0 == (balanceAfter - balanceBefore - underlyingAmount_),
          "PPC: _takeUnderlying amount"
        );
    }

In the honest flow, `from_` is the depositor and the caller is `smartYield` (the deposit path) — the user has just signed
`approve(provider, amount)` and is expecting exactly this `transferFrom`. The modifier also admits `controller`, and the
function takes `from_` as a parameter, so the controller may name **any** address that has ever approved this Provider.

That is the entire victim-selection mechanism: not a bug, an over-generous signature on a function that only needed to accept
`msg.sender`. It survived because the only role that could abuse it was the role the DAO appointed.

================================================================================
§5  What the receipt shows

Transaction `0xd191fead1b9a2244f2837560f35d4fc865404914d229bfcb0172d1a7a9895afb`, 2026-07-15 02:39:47 UTC, four minutes
after proposal #14 executed:

    USDC Transfer events in the receipt:  52
      of which victim -> CompoundProvider: 51
      final  Provider -> attacker:          1
    total moved:                          $774,943  (blockful's count)
    largest single victim:                ~$125,000
    wall-clock from first pull to exit:   12 min 36 s
    then:                                 776,600 USDC -> ~415 ETH via Uniswap at 02:52:35 UTC
    then:                                 ETH moved to a holding address at 06:45:47 UTC

A single transaction with 51 `transferFrom` calls is not a sophisticated exploit; it is a `for` loop over a list that took
months to assemble and one afternoon to be useful. Everything expensive about this attack happened long before the attack: the
approvals accumulated over years of a product that people trusted, and the governance decayed over three years of a company
that had settled with the SEC and stopped.

================================================================================
§6  What was *not* used

For the record, because these are the things people assume: no flash loan, no oracle manipulation, no reentrancy, no private
key compromise, no bug in Compound/Aave/Uniswap, no failure of the `safeTransferFrom` return check, and no bypass of any
`require`. Every `require` in the path passed, because every `require` was satisfied by the attacker holding a role he had
legitimately acquired by winning a vote.

The only thing that could be called a "missing check" is conceptual: `setController` has no `require(newController_ !=
attacker)`, obviously, and `transferFees` has no `onlyController`. The second one is a real defect by any modern standard —
a permissionless function that sweeps the full balance — and it is the one line in this folder that would be flagged by a
static analyser today.
