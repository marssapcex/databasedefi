Token of Power — nobody shipped a fix; here is the one that matters, and the four that do not

§1 the state of the deployment, §2 the decisive fix (a delay), §3 the four secondary ones, §4 why "don't use a tiny supply"
is not advice, §5 what Balancer could do, §6 scorecard.

================================================================================
§1  Who would even patch this

TOP has no team, no site, no social profile, no post-mortem, no pause and no compensation plan. Etherscan lists no official
links; DeFiLlama records the incident and nothing else. The TokenManager still holds `MINT_ROLE`-grantable authority, the
`Voting` app still executes mid-vote, and `MiniMeToken.generateTokens` still has no ceiling. **The contract set that printed
ten billion tokens in June 2026 is still live**, and the price of a majority is whatever the remaining pool charges today.

So this section is not a patch log. It is what a live deployment of this template should change, in order of how much each
line buys you.

================================================================================
§2  The decisive fix: one delay between "decided" and "executed"

Every other measure in this file is worth less than this one. In the actual transaction, the distance between the attacker
becoming the majority and the tokens existing was **zero blocks**. Give that gap any non-zero length and the attack stops
being atomic:

    - `Voting._canExecute` must not return true while `_isVoteOpen(vote_)` — delete the "already decided" early return, or
      gate it behind `vote_.endDate <= now`. Aragon's own comment calls it "Voting is already decided"; for a >50% holder it
      means "voting is unnecessary". This is a one-line change and it is the difference between a heist and a proposal.
    - install a `TimeLock`/`DelayedScript` app (or the Agent's `delay`) in front of the minter, so execution is queued for
      N hours. The attacker's entire capital structure depends on same-transaction execution: he bought the majority out of
      the pool he intended to drain, so at T+1h his 662 WETH is still in the pool and his majority is visible to everyone.
    - with any delay at all, a guardian/emergency-cancel role (Aragon's `Abrogation`/`Disputable` pattern) can void it.

Cost: proposals take hours instead of seconds. On a governance token whose only function is a vote on a mint, that is free.

================================================================================
§3  The four secondary fixes

**(a) Cap the mint, in the minter.** `MiniMeToken` has no ceiling by design; the `TokenManager` should have had
`require(totalSupply + amount <= MAX_SUPPLY)`. If a fixed 16,384 supply was the intent — and the token's behaviour says it
was — then `MINT_ROLE` should have been renounced entirely after the initial distribution. An uncapped mint role on a
16,384-supply token is a loaded gun in a room with no door.

**(b) Do not grant `MINT_ROLE` to `Voting`.** The minter is the most dangerous role in the system; it should not be reachable
by a single passing vote, and certainly not by a vote the beneficiary executes. Split it: a 3-of-5 multisig that can only
mint against a passed proposal, with the proposal hash and amount in the tx.

**(c) Fix the denominators.** `supportRequiredPct` against `totalSupply` is fine; the fatal part is that "YES > 50% of
supply" was reachable by one address. Thresholds should be measured against *participating* stake for support and against
total supply for quorum, so that a single buyer must do both things: acquire a majority **and** wait out a real voting
period.

**(d) Take `MINT_ROLE` away from anything that a token holder can reach via `forward`.** `canForward` is `balanceOf > 0`
(src.md §1) — one token, any script. It is an intentional Aragon design and it is safe only when every script the forwarder
can reach is harmless. Minting is not harmless.

================================================================================
§4  "Don't use a supply of 16,384" is a diagnosis, not a fix

The honest lesson of TOP is quantitative and uncomfortable: **governance security is priced by the float, not by the
parameters.** 16,384 tokens in one shallow pool means the cost of a majority is one swap, and no threshold table survives
that. A protocol that wants a small supply must therefore treat its own token as an attack surface with a *budget*:

    cost of a majority  ≈  liquidity depth of the token's market
    value at risk       =  everything the governance role can reach (here: an uncapped mint, and therefore a pool)

If those two numbers are within an order of magnitude — as they were here, ~$1.1M to buy versus ~$1.6M in the pool — the
governance token is not a security mechanism, it is a purchase order. The only structural answers are to raise the cost
(deeper float, vesting, lockups) or to remove the mint from governance entirely. TOP could not do the first and did not do
the second.

================================================================================
§5  What Balancer could (and could not) do

`MAX_IN_RATIO = BONE/2` did its job: it capped each swap at half the reserve, so the dump had to loop, and the loop left
~99.98% of the minted supply unsold. It also, unintentionally, set the shape of the extraction to "remove one third of the
WETH per iteration", which is a geometric decay that reaches dust in about a dozen transactions.

Nothing in Balancer's core is at fault and there is no patch to make. The generalisable point is about **venue design**:
a pool cannot distinguish a legitimate `swapExactAmountIn` of a freshly-printed governance token from a legitimate
`swapExactAmountIn` of a governance token that changed hands. Only the token issuer can. In the whole path — token, minter,
voting app, pool — the pool was the one component that behaved defensively.

================================================================================
§6  Scorecard

**What worked:** Balancer's ratio limit (bounded each step), and the fact that the mint had to be sold to be worth anything —
which capped the loss at the pool's WETH depth rather than at 10 billion tokens' nominal value. Nothing on the DAO side
worked, because nothing on the DAO side was watching: the entire life of the attack was one transaction, so there was no
window in which to react.

**What failed:** the configuration, on all three axes at once — no timelock, an uncapped mint, and a supply small enough
that "majority" is a rounding error. Any one of the three alone would have reduced the damage; the three together made the
theft a single atomic trade with no counterparty to stop it.

**The takeaway worth carrying:** this is the cheapest governance takeover in the corpus — 8,192.000001 tokens, bought with
the pool's own liquidity, executed in the same block, and the only thing the attacker had to get right was the fourth
decimal place of the threshold. A 16,384-supply token with an uncapped mint and instant execution is not a governance system
with a flaw; it is an offer.
