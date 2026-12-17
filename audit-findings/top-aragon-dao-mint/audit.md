Token of Power (TOP) — a 16,384-token supply, an uncapped mint, and a pool that was the entire market

name  : Token of Power (TOP), an Aragon DAO on Ethereum — MiniMeToken `0x0EBD5eC91680d3B0CEDbb1d5BB61851154D3eDb6`,
        TokenManager proxy `0x3ac18563…dbB7306`, Voting app `0xB501d26B…Bef6865`, Balancer V1 pool (BPool)
        `0x0fa3E014…3327329`
date  : 2026-06-09. Exploit tx `0x967aa34c69b7775c718545c7f94d92e965eb5fc553c0f27f6f1a9c65c93ac156`, one transaction:
        create → vote → execute → mint → dump
impact: **944.20 WETH gross out of the pool** — $1.585M (Blockaid), $1.58M (DefiLlama, Defimon), $1.59M elsewhere.
        **The attacker's own capital returning is inside that number:** ~662.86 WETH of the 944.20 was the seed he spent
        buying the majority out of the same pool, so the **net loss to the pool / net profit is ~281–282 WETH ≈ $472K**
        (BlockSec, Olympix). Both figures are correct answers to different questions and both are quoted below.
type  : **governance configuration + an uncapped mint.** Aragon's `Voting` app did what it documents: it executed a vote the
        moment YES exceeded the support threshold of total supply, even mid-vote, with no timelock. Aragon's `TokenManager`
        did what it documents: it let any TOP holder forward a script into the DAO, and it minted without a cap. Balancer
        enforced `MAX_IN_RATIO` exactly. **No contract was broken into.** The DAO's governance was bought for the price of
        50.000006% of a 16,384-token supply, and the mint was unbounded, so the usable prize was the pool's WETH
src   : `aragon/aragon-apps` @ master — `apps/token-manager/contracts/TokenManager.sol`
        (`canForward` = *any* holder with a balance, `forward`, `mint`, `issue`)
        `apps/voting/contracts/Voting.sol` (`_canExecute`'s first branch returns true before the vote closes; `_newVote` sets
        `votingPower = token.totalSupplyAt(snapshotBlock)`; `_isValuePct` is a strict `>`)
        `aragon/minime` @ master (archived 2023-03-08) — `generateTokens` with an overflow check and **no supply cap**
        `balancer/balancer-core` — `MAX_IN_RATIO = BONE / 2`, `swapExactAmountIn` reverts above it
        no patch: TOP has no team, no site, no socials and no post-mortem. The token is still deployed and still mintable
        by whoever controls the DAO (fix.md)
        PoC: no attacker tooling published; the single transaction is public and was reproduced by DeFiHackLabs and reported
        by Blockaid, Cyvers, PeckShield and Defimon. poc.md §1-§6 reconstructs the arithmetic — including where the
        $1.58M and the $472K come from — and §7 is the fork/RPC recon procedure this class of target is found with

## Verdict: the mint was the weapon, the pool was the exit

Read the two headline mistakes separately, because they fail differently:

**The vote could be executed by its own beneficiary, instantly.** `Voting._canExecute` starts with

    // Voting is already decided
    if (_isValuePct(vote_.yea, vote_.votingPower, vote_.supportRequiredPct)) {
        return true;
    }

`vote_.votingPower` is `token.totalSupplyAt(snapshotBlock)`. So "already decided" means "YES already exceeds the support
percentage of *total supply*" — not of votes cast, not after the voting period. With `supportRequiredPct` at 50%, an address
holding just over half the supply is a quorum, a majority and an execution trigger all at once, and `vote()` with
`_executesIfDecided = true` runs the payload in the same transaction. That is why the attacker's balance is **8,192.000001**
and not 8,192: `_isValuePct` is a strict `>`, and one micro-token over half is the difference between a failed proposal and a
completed heist.

**The mint had no ceiling.** `TokenManager.mint(receiver, amount)` is `authP(MINT_ROLE, …)` and calls
`MiniMeToken.generateTokens`, which checks for overflow and nothing else:

    function generateTokens(address _owner, uint _amount) onlyController public returns (bool) {
        uint curTotalSupply = totalSupply();
        require(curTotalSupply + _amount >= curTotalSupply); // Check for overflow
        ...
    }

The only authorisation is the controller (the TokenManager), and the only check is "the integer did not wrap". Ten billion
tokens against a 16,384 supply is a 610,000× dilution, and 610,000× is not an attack on a price — it is the deletion of the
asset. Everything the pool was holding became the attacker's for the cost of the tokens he bought *from that same pool*.

## The economics, and why the supply being tiny is the whole story

    TOP total supply                        16,384
    TOP sitting in the only market          ~91%  (≈14,900 TOP in the Balancer V1 TOP/WETH pool)
    majority needed                         8,192.000001  (>50% of total supply, strict `>`)
    cost of that majority                   ~662.86 WETH  (~$1.1M at the time), bought out of the very pool
    minted                                  10,000,000,000 TOP
    gross extracted                         944.20 WETH  ($1.585M)
    net to attacker (gross − seed)          ~281–282 WETH  (~$472K)
    laundering                              ~945 ETH into Tornado Cash; seed also came from Tornado Cash

A 16,384-token supply looks like a rounding error until you notice what it implies: **any** participant who acquires half of
it is simultaneously the majority, the quorum and the whole electorate, and the cost of that is a single swap. Compare with
a token with a meaningful float, where 50% of supply is the market cap — the attack self-limits.

Note also that the attacker did not need to buy a majority *from the market* in the abstract. 91% of the supply was in the
pool he was about to drain, so his purchase and his exit were the same venue, and the `MAX_IN_RATIO = 0.5` check that
Balancer uses to stop a swap from taking more than half the reserve is what set the shape of the dump loop rather than what
stopped it (poc.md §4).

## Honest assessment

**The $1.58M figure is gross, and repeating it as "lost" overstates the damage by ~3.4×.** $944.20 WETH left the pool, but
~662.86 WETH of it was the attacker's own money coming back out — he had just sold it *into* that pool to buy the majority.
The loss borne by liquidity providers is ~281 WETH, ~$472K. Both numbers are in circulation and neither is a lie; the
distinction is between "value that left the pool" and "value that the pool lost". This folder prints both, and it prints
which is which.

**"Uncapped mint = code bug" is a framing dispute, not a fact.** Olympix classes it as `missing_mint_cap` and calls it a code
defect; Blockaid, Cyvers, PeckShield and BlockSec call the incident a DAO misconfiguration. The source supports the second
framing: `MiniMeToken` is a *minting template*, uncapped by design, and the cap is supposed to come from the policy of
whoever holds the controller role. What TOP did was hand `MINT_ROLE` to an entity that executes whatever a >50% holder
submits, with no delay and no ceiling. That is a configuration decision — but it is a decision that **cannot be made safely
with this contract**, which is a fair thing to call a design defect. I record both readings rather than picking the
flattering one.

**Balancer was the venue, not the bug.** `MAX_IN_RATIO` behaved as written; the loop just called `swapExactAmountIn` enough
times to respect it. Any AMM would have absorbed the mint at whatever price its curve gave; the pool's only sin was being the
sole market for a token whose issuer could print.

**The most transferable lesson is the smallest number in the table.** 16,384. Governance security is usually discussed in
terms of thresholds and timelocks and turnout, but the first-order variable is **how much it costs to own the vote** — and
that is a product of supply, float and price, not of the governance contract's parameter table. A 50%-of-supply threshold on
a token whose entire float trades in one shallow pool is not a defence; it is a specification of the attack.
