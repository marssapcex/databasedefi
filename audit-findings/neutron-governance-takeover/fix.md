Neutron — there was no patch, because the mechanism was not the bug

§1 what was actually done, §2 why "restrict governance" is a policy not a fix, §3 what a real fix looks like and what it costs,
§4 what this says about wasmd chains generally, §5 the honest scorecard.

================================================================================
§1  What was actually done

No commit fixes this, and no commit could: the behaviour quoted in src.md §2-§3 is still wasmd's behaviour today. The incident was
closed with four moves, in order of when they happened:

    2026-09-22 07:43   Neutron halted (no blocks)
    2026-09-22 11:18   Cosmos Hub halted at block 33,086,740
    2026-09-23 12:00   Hub restart on Gaia v28.3.0 with a one-time state change moving 1,227,121 ATOM out of the
                       attacker's address into a 4-of-6 validator multisig
    2026-09-25 13:28   Neutron recovery release, which:
                         - restored all eleven contracts to their original code and admins
                         - moved never-bridged assets into a community-controlled recovery multisig
                         - removed the purchased stake
                         - locked both attacker accounts
                         - froze new delegations
                         - **restricted governance to software upgrades and text proposals**
    2026-09-29         post-mortem (Solva): $6.24M withdrawn, $4.01M secured, $2.23M lost

The last bullet is the only measure addressed at the root cause, and it is not a code change — it is a governance filter on what
proposals may contain. It works exactly as long as someone maintains the filter, on a chain whose repository was archived in July.

================================================================================
§2  Why that is a policy, not a fix

"Only software upgrades and text proposals" is a whitelist enforced by the same governance module that was just captured. It has three
properties worth stating plainly:

  - **It is reversible by the same vote that defeated it.** If a future majority wants to re-enable `MsgUpdateAdmin` in proposals, the
    path is a software upgrade — which is explicitly still allowed. The restriction is a convention, not an invariant.
  - **It is invisible to the applications it protects.** Astroport and Drop cannot verify the promise, cannot encode it in their own
    contracts, and cannot tell a new LP "governance is restricted now" in any way that survives the next proposal.
  - **It protects contracts that already exist on this chain, and nobody else.** Every other wasmd chain — and every new Astroport or
    Drop deployment elsewhere — still runs with `CanModifyContract(...) { return true }` above its own admin keys.

================================================================================
§3  What a real fix looks like, in ascending order of cost

**(a) A timelock between passage and execution.** The single highest-value brake. The attacker needed execution within minutes; a
24–72 hour delay after the tally gives validators, the app teams and the LPs time to see that a proposal titled "AI agents" contains
eleven `MsgUpdateAdmin`s. Cosmos gov v1 supports this natively in application wiring, and Neutron did not have it. Cost: governance
latency, which on a chain in maintenance is close to free.

**(b) Decode the payload, not the summary, and make that the quorum rule.** Quorum was met by 84.7% from one 11-minute-old stake. A rule
that counts only stake that existed at proposal submission (as Uniswap's snapshot-at-proposal does for its own Governor) removes the
"buy the electorate at T-11 minutes" move entirely. Cost: it also removes the legitimate "new holder wants a say" case.

**(c) Make admin changes opt-in per contract.** wasmd's authority is per chain, but a contract's admin can be set such that only a
specific multisig may migrate it — the problem is that governance can overwrite *that* admin. A chain-level flag (or a migration of the
authority to a separate "security council" account rather than the gov module) would stop a simple majority from reaching app contracts
directly. Cost: the chain loses its ability to rescue contracts, which is the reason the feature exists.

**(d) Price the vote against what it controls.** The structural problem: $113K of stake governed $9.4M. Raising quorum, lengthening the
vote, or requiring a higher threshold for proposals that touch other contracts' admins does not make the two numbers equal, but it moves
the ratio out of "obviously profitable". A rule as simple as "proposals carrying `MsgUpdateAdmin` require 2× the normal quorum plus a
timelock" would have made this attack cost ~$40K and take four days, which is enough for a keeper to notice.

**(e) Nothing at all, if the chain is dying — say so.** Neutron was in long-term maintenance with its stake being burned by design. In
that state, the honest move is to have frozen governance with the TVL still on the chain, not after. A chain in wind-down is not a safe
place to leave $9.4M of other people's assets and a governance token trading at 0.014% of its high.

================================================================================
§4  The general lesson for wasmd chains

On any chain where the wasm authority is the gov module, **the application admin is a fiction**. The multisig, the timelock, the
"admin is a 4-of-7" — all of it is subordinate to a proposal. That is true on Neutron, on Osmosis, on Juno, on every chain wired like
src.md §1. It is not a vulnerability; it is the trust model, and the trust model says: whoever buys the chain's governance buys every
contract on it.

Which means the correct question for an app team choosing a chain is not "is the chain secure" but **"what does it cost to buy a
majority of this chain's vote, and what does my TVL look like next to that number?"** For Neutron on 22 September the answer was
$113,000 of staked NTRN against $9.4M — a chain whose vote was ~1.2% the price of the assets it could seize. Astroport and Drop could
not have protected themselves by being more careful; they could only have deployed somewhere the ratio was different, or not at all.

================================================================================
§5  The honest scorecard

**Good:** 64% recovered, which is far above this corpus's average for incidents of this size. The IBC rate limiter did exactly what it
was for (1.67M USDC and 14.09 axlWETH never left). The Hub's coordination — halt, then a state change at restart — was fast and it
worked. The attacker's parked 794 ETH is labelled and screenable.

**Bad:** everything about the detection. A proposal rejected at 3% on 24 August, resubmitted twice, passed on the expedited track with
a decisive stake eleven minutes before close, containing eleven admin rewrites dressed as AI research. Nobody — not the validators, not
the apps whose contracts were the payload, not the voters — read the messages. If any single one of them had, the attack costs $20K and
returns nothing.

**Ugly:** the recovery itself. Editing a balance at chain restart, halting a parent chain, a binary that rewrites contracts and locks
accounts — these are the powers everyone in the ecosystem says they do not want, used to save 64% of the money, and they were the only
thing that worked. A later Hub proposal to return the seized ATOM to the attacker drew ~95% NoWithVeto, which is the clearest signal
that the community understood the trade it was making: it preferred an unauditable seizure to letting the price of a vote stay that low.
