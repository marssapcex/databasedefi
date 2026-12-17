Token of Power — four excerpts, three repos, all behaving as documented

§1 TokenManager lets any holder forward a script into the DAO. §2 TokenManager mints without a cap. §3 Voting declares a
vote decided the moment YES exceeds a share of total supply — mid-vote. §4 MiniMeToken has no ceiling either. §5 Balancer's
ratio limit, which shaped the dump rather than stopping it.

Repos: `aragon/aragon-apps` (apps/voting, apps/token-manager, master), `aragon/minime` (archived 2023-03-08),
`balancer/balancer-core` (master). None of these were patched because of this incident, because in none of them is there
anything to patch.

================================================================================
§1  `apps/token-manager/contracts/TokenManager.sol` — the entry point is "hold one token"
================================================================================

    /**
    * @dev IForwarder interface conformance. Forwards any token holder action.
    * @param _evmScript Script being executed
    */
    function forward(bytes _evmScript) public {
        require(canForward(msg.sender, _evmScript), ERROR_CAN_NOT_FORWARD);
        bytes memory input = new bytes(0); // TODO: Consider input for this

        // Add the managed token to the blacklist to disallow a token holder from executing actions
        // on the token controller's (this contract) behalf
        address[] memory blacklist = new address[](1);
        blacklist[0] = address(token);

        runScript(_evmScript, input, blacklist);
    }

    function canForward(address _sender, bytes) public view returns (bool) {
        return hasInitialized() && token.balanceOf(_sender) > 0;
    }

`canForward` is `balanceOf(_sender) > 0`. **One token is enough.** Any TOP holder may route an arbitrary EVM script through
the TokenManager, which is the DAO's own forwarder — so the script runs with the TokenManager's identity and its roles, and
the only thing excluded is the one action that would let the holder touch the token directly (the blacklist above is
`address(token)`, not `address(this)`).

This is Aragon's intended design: it is how a token holder creates a vote. The TokenManager is granted `CREATE_VOTES_ROLE`
on the Voting app, so `forward` is the path that turns "I hold tokens" into "a vote exists". The attack uses it for exactly
that — the script calls `Voting.newVote(...)` — and then votes with its own balance in the next step.

`mint` and `issue` in the same file (see §2 of audit.md for the numbers):

    function mint(address _receiver, uint256 _amount) external authP(MINT_ROLE, arr(_receiver, _amount)) {
        require(_receiver != address(this), ERROR_MINT_RECEIVER_IS_TM);
        _mint(_receiver, _amount);
    }

    function issue(uint256 _amount) external authP(ISSUE_ROLE, arr(_amount)) {
        _mint(address(this), _amount);
    }

No cap, no rate limit, no total-supply parameter. Authorisation is `MINT_ROLE` and nothing else. On the TOP DAO, `MINT_ROLE`
is held by the Voting app — the only minter — which is precisely the entity a >50% holder speaks through.

================================================================================
§2  `apps/voting/contracts/Voting.sol` — "already decided" ignores the clock
================================================================================

    function newVote(bytes _executionScript, string _metadata, bool _castVote, bool _executesIfDecided)
        external
        auth(CREATE_VOTES_ROLE)
        returns (uint256 voteId)
    {
        return _newVote(_executionScript, _metadata, _castVote, _executesIfDecided);
    }

    function vote(uint256 _voteId, bool _supports, bool _executesIfDecided) external voteExists(_voteId) {
        require(_canVote(_voteId, msg.sender), ERROR_CAN_NOT_VOTE);
        _vote(_voteId, _supports, msg.sender, _executesIfDecided);
    }

`_executesIfDecided` is the parameter that makes the whole attack atomic. Then:

    function _newVote(bytes _executionScript, string _metadata, bool _castVote, bool _executesIfDecided) internal returns (uint256 voteId) {
        uint64 snapshotBlock = getBlockNumber64() - 1; // avoid double voting in this very block
        uint256 votingPower = token.totalSupplyAt(snapshotBlock);
        require(votingPower > 0, ERROR_NO_VOTING_POWER);
        ...
        vote_.supportRequiredPct = supportRequiredPct;
        vote_.minAcceptQuorumPct = minAcceptQuorumPct;
        vote_.votingPower = votingPower;
        ...

**`vote_.votingPower` is the total supply, not the votes cast.** Every threshold in this app is a fraction of the whole
token, which is a perfectly reasonable design on the assumption that no single holder is a majority — the assumption that
TOP's 16,384 supply makes false.

    function _canExecute(uint256 _voteId) internal view returns (bool) {
        Vote storage vote_ = votes[_voteId];

        if (vote_.executed) {
            return false;
        }

        // Voting is already decided
        if (_isValuePct(vote_.yea, vote_.votingPower, vote_.supportRequiredPct)) {
            return true;
        }

        // Vote ended?
        if (_isVoteOpen(vote_)) {
            return false;
        }
        // Has enough support?
        uint256 totalVotes = vote_.yea.add(vote_.nay);
        if (!_isValuePct(vote_.yea, totalVotes, vote_.supportRequiredPct)) {
            return false;
        }
        // Has min quorum?
        if (!_isValuePct(vote_.yea, vote_.votingPower, vote_.minAcceptQuorumPct)) {
            return false;
        }
        return true;
    }

The first branch is checked **before** `_isVoteOpen`. So a vote whose YES already exceeds `supportRequiredPct` of total
supply is executable immediately, during its own voting period, and if the voter passed `_executesIfDecided = true` the
execution happens inside `vote()`:

    function _vote(uint256 _voteId, bool _supports, address _voter, bool _executesIfDecided) internal {
        Vote storage vote_ = votes[_voteId];
        uint256 voterStake = token.balanceOfAt(_voter, vote_.snapshotBlock);
        ...
        if (_executesIfDecided && _canExecute(_voteId)) {
            // We've already checked if the vote can be executed with `_canExecute()`
            _unsafeExecuteVote(_voteId);
        }
    }

And the strictness that explains the `.000001`:

    function _isValuePct(uint256 _value, uint256 _total, uint256 _pct) internal pure returns (bool) {
        if (_total == 0) {
            return false;
        }

        uint256 computedPct = _value.mul(PCT_BASE) / _total;
        return computedPct > _pct;
    }

Strictly greater. 8,192 of 16,384 = exactly 50% = not enough. 8,192.000001 = enough.

================================================================================
§3  `aragon/minime` — `generateTokens`, uncapped by design
================================================================================

    function generateTokens(address _owner, uint _amount) onlyController public returns (bool) {
        uint curTotalSupply = totalSupply();
        require(curTotalSupply + _amount >= curTotalSupply); // Check for overflow
        uint previousBalanceTo = balanceOf(_owner);
        require(previousBalanceTo + _amount >= previousBalanceTo); // Check for overflow
        updateValueAtNow(totalSupplyHistory, curTotalSupply + _amount);
        updateValueAtNow(balances[_owner], previousBalanceTo + _amount);
        Transfer(0, _owner, _amount);
        return true;
    }

Two overflow checks. No maximum supply, no issuance schedule, no timelock, no `require(_amount < cap)`. MiniMeToken is a
*minting template*: the cap is whatever policy the token's controller implements, and the TokenManager implements none.
Whoever holds the controller role can issue any quantity to any address, atomically.

================================================================================
§4  `balancer-core/BPool.sol` + `BConst.sol` — the limit that shaped the dump
================================================================================

    uint public constant MAX_IN_RATIO      = BONE / 2;

    function swapExactAmountIn(...) ... {
        ...
        require(tokenAmountIn <= bmul(inRecord.balance, MAX_IN_RATIO), "ERR_MAX_IN_RATIO");
        ...
    }

A swap may add at most **50%** of the pool's current balance of the input token. It is a price-manipulation guard, not a
supply guard — the attacker respected it and looped (poc.md §4). Nothing here is wrong; it is quoted because the shape of
the extraction (`sell half the reserve, repeat`) is entirely determined by this line.

================================================================================
§5  What was not involved

No private key, no reentrancy, no oracle, no bridge, no flash loan. The attacker's *capital* came from Tornado Cash and
returned there; the exploit itself was funded by selling 662.86 WETH into the pool he later drained. There is no vulnerable
line in this folder in the sense of "could not be reached by an authorised caller" — every call the attacker made was
authorised, by a balance he had bought and a role the DAO had granted.

The one genuine defect, in any reading: `TokenManager` grants `MINT_ROLE` to an app that executes, without delay, whatever
the token's majority submits. A DAO cannot safely hold an uncapped mint under those conditions, and TOP did.
