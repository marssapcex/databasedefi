Neutron — governance was the super-admin, and it cost $20,199 to buy

name  : Neutron (Cosmos SDK + wasmd), Proposal #9 "AIATO: AI Agent Takeover. Phase 1: Agent Admin Registration"
        targets: 8 Astroport contracts, 2 Drop (DropDotMoney) contracts, and the Neutron investor vesting contract — 11 `MsgUpdateAdmin` messages
date  : 2026-09-22. Proposal passed 02:24 UTC; ten contracts migrated and emptied 02:38–03:04 UTC; Neutron halted 07:43 UTC,
        resumed 2026-09-25 13:28 UTC. Cosmos Hub halted 11:18 UTC and restarted 2026-09-23 12:00 UTC
impact: **≈$6.24M withdrawn, ≈$4.01M secured (64%), ≈$2.23M lost** at the prices used in Neutron's own post-mortem (Solva, 29 Sep 2026);
        notional exposure in the ten contracts was **$9.3–9.5M** (GoPlus, SlowMist, Protos), which is the number most coverage quotes.
        The attacker's total outlay was **$20,199 + $1,000 = $21,199 of USDC**.
        At one point the entire staked NTRN securing Neutron governance was worth about **$113,000**
type  : **economic/governance attack — not a code exploit.** No contract bug, no bridge bug, no key compromise, no arithmetic
        error. A passed chain-governance proposal executes its messages with the chain's authority, and in wasmd the chain's
        authority **bypasses the per-contract admin check**: `GovAuthorizationPolicy.CanModifyContract(admin, actor) bool { return true }`.
        So a vote became admin rights over other people's contracts, and admin rights became `MsgMigrateContract` into attacker-written
        code. The chain was not broken into; it was **used as designed**, by whoever held enough NTRN
src   : `neutron-org/neutron` (repo archived 2026-07-14, branch `main`), `app/app.go` — the wasm keeper is constructed with the gov
        module address as its authority (src.md §1)
        `CosmWasm/wasmd`, `x/wasm/keeper/msg_server.go` + `authz_policy.go` — the authority check and the `return true` that
        removes the admin requirement (src.md §2-§3)
        no patch, no commit, no fix to the mechanism: the incident was closed by halting the chain and by a recovery release that
        restricted governance to software upgrades and text proposals (fix.md §1). The `wasmd` behaviour quoted here is unchanged today
        PoC: no attacker tooling published; the proposal, the eleven messages, the code upload, the ten migrations and the drains are
        all on-chain and were reconstructed by Rarma, GoPlus, PublicAML and the Solva post-mortem. poc.md §1-§5 lays out the sequence
        and the arithmetic, §6 marks what is source-quoted, reported, or derived

## Verdict: governance capture, not hacking

Worth saying as plainly as the corpus says it for Papertrade. Nothing here is a vulnerability in a smart contract. Astroport and
Drop had multisigs, and their multisigs were irrelevant — not because the multisigs were weak, but because there was an authority
above them that could rewrite who the admin is, and that authority answered to a token vote. The "exploit" is:

    buy enough NTRN to pass a proposal  →  the proposal's payload is `MsgUpdateAdmin × 11`
    →  chain governance executes them with its own authority  →  the attacker is now the admin of eleven contracts
    →  `MsgMigrateContract` to code the attacker uploaded  →  `withdraw_all` on each

Every step is a documented instruction. The mechanism had been in Cosmos for years and in Neutron since genesis, and Neutron's own
documentation described governance as the chain's ultimate authority. What was mispriced was not security but **the price of a vote**:
$113,000 of staked NTRN stood guard over $9.4M of application deposits, a ratio of roughly 1:83.

## The arithmetic that made it a trade

    NTRN all-time high            $1.97
    NTRN at the time of attack   ~$0.00027          (−99.99%)
    31,620,000 NTRN bought for     $20,199          → ~$0.00064 average, i.e. the buyer moved the price himself
    staked 11 minutes before close, at 02:13:10 UTC
    it supplied 84.7% of the YES vote; two wallets tied to the attacker supplied 98% of it
    final tally: 37.31M YES vs 8.26M NO/veto (≈82% yes), on an expedited 3-day track with a 67% threshold

Neutron had been in a "long-term maintenance" phase since March 2026: Hadron Labs maintaining until 30 June, governance migrated from
Neutron's custom DAO system to the standard Cosmos SDK `x/gov`, and the DAO's delegations progressively withdrawn and burned from July
to September. A chain winding down, with its stake retiring and its token at 0.014% of its high, is the cheapest possible place to buy a
majority of the votes that control other people's money. That is the "dying chain" part of this story, and it is not incidental — it is
the whole opportunity.

## What the attacker did not get

The $9.4M figure is exposure, not proceeds. Neutron halted at 07:43 UTC, five hours after the vote closed. The IBC rate limiter kept
1.67M USDC and 14.09 axlWETH from leaving. Cosmos Hub validators halted their own chain for ~25 hours and, in the first block after
restart, moved **1,227,121 ATOM (~$2.1M) out of the attacker's address without his signature** into a 4-of-6 validator multisig — a
state change, not a transaction. Neutron's recovery release restored all eleven contracts, moved the never-bridged assets into a
community recovery multisig, removed the purchased stake, locked both attacker accounts and froze delegations.

By the Solva post-mortem: **$4.01M secured, $2.23M lost**, with ~$1.8M of ETH parked at an Ethereum address that has not moved since.

## Honest assessment

**This is the cleanest illustration in the corpus of a governance token as a priced call option on everything the chain secures.**
The cost of control tracks the token's market cap; the value controlled tracks the TVL of the applications on it. Those two numbers are
unrelated, and nothing in Cosmos' design forces them to be related. $20K bought $9.4M of reach.

**"Tập trung chính phủ độc tài" is technically accurate, and it is a design decision, not a bug.** wasmd deliberately makes chain
governance the ultimate authority over every contract (`CanModifyContract` returns `true`). The point of the feature is to let a chain
rescue or fix a broken contract without the app team's cooperation. The cost is that an application's own admin keys — and the multisig
ceremonies, the timelocks, the "we hold the admin in a 4-of-7" assurances — are **decorative** on any wasmd chain, because a proposal can
overwrite them. Every app deployed on Neutron, and on every other wasmd chain, ran with that assumption unpriced.

**The third attempt succeeded where the first two failed, and that is the detection story.** Proposal #5 (24 Aug) was rejected 0.32M vs
10.42M. Proposal #7 (12 Sep) was withdrawn on 19 Sep under opposition. #9 was the same payload on the **expedited** track, with the
decisive stake arriving eleven minutes before the tally. Nothing in the governance process was designed to notice a late-arriving
majority; the vote was not even anomalous by turnout standards, because turnout *is* low everywhere.

**The response was extra-constitutional and effective, and both halves matter.** A halted chain, an unsigned balance move at restart,
a recovery binary that rewrites contract code and locks accounts — these are exactly the centralised powers that the same community
spends the rest of the year arguing against. They worked: 64% recovered. They also prove the point being made about governance: whoever
can halt a chain and edit state at restart is the real admin, and in September 2026 that was the validator set and the maintainer, not
the token.
