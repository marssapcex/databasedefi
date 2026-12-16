# 2026-09 — YamFinance: Yam Finance — hardcoded GovernorAlpha quorum on a dormant DAO, then masterFallback drains the expired UMA farms

**Incident summary:** 1. Yam's GovernorAlpha is the Compound fork: state() marks a proposal Succeeded when forVotes > againstVotes and forVotes >= quorumVotes(). There is no extra "for" threshold and no requirement that anyone else vote. 2. At fork block 25,884,984 the attacker already holds 504,427.049076663433225108 YAM (bought with their own funds the block before; not a flash loan) and delegates == address(0). After delegate(self), getCurrentVotes is 201,664.0626 × 10^24, above both proposalThreshold (50,000 × 10^24) and quorumVotes (200,000 × 10^24). 3. Proposal #45 is a single call, empty description: Timelock.setPendingAdmin(attacker). The attacker casts the only vote. After the voting period, state == Succeeded (enum 4) with zero against-votes (output.txt:512). 4. They wait out the 5-day delay, acceptAdmin, then queue setDelay(12 hours) (the Timelock MINIMUM_DELAY), take gov of both UMA farming contracts, call _settleExpired() so the expired uGAS EMP releases WETH into the farm, and masterFallback WETH.transfer / UMA.transfer to themselves. 5. Trace totals: 48.085375043290366770 WETH and 763.10126

**Loss: 48.085375043290366770 WETH and 763.101265318097645247 UMA to the attacker. MAR 23.499119440368500920 WETH + the UMA; FEB 24.586255602921865850 WETH..** Bug class: **vuln/governance/quorum-manipulation · vuln/governance/admin-takeover · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/arbitrary-external-call**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork 25,884,984 (YAM already bought, not yet delegated) / proposal ~2026-09-02, drain confirmed 2026-09-14 |
| Chain / block | Ethereum (chainId 1) / fork 25,884,984 (YAM already bought, not yet delegated) / proposal ~2026-09-02, drain confirmed 2026-09-14 |
| Vulnerable contract | YamGovernorAlpha 0x2DA253835967D6E721C6c077157F9c9742934aeA |
| Attacker | 0x26881Eac…f982 |
| Loss | 48.085375043290366770 WETH and 763.101265318097645247 UMA to the attacker. MAR 23.499119440368500920 WETH + the UMA; FEB 24.586255602921865850 WETH. |
| Bug class | vuln/governance/quorum-manipulation · vuln/governance/admin-takeover · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/arbitrary-external-call |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-YamFinance_exp/YamFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-YamFinance_exp" (rewrite)

1. Yam's GovernorAlpha is the Compound fork: state() marks a proposal Succeeded when forVotes > againstVotes and forVotes >= quorumVotes(). There is no extra "for" threshold and no requirement that anyone else vote. 2. At fork block 25,884,984 the attacker already holds 504,427.049076663433225108 YAM (bought with their own funds the block before; not a flash loan) and delegates == address(0). After delegate(self), getCurrentVotes is 201,664.0626 × 10^24, above both proposalThreshold (50,000 × 10^24) and quorumVotes (200,000 × 10^24). 3. Proposal #45 is a single call, empty description: Timelock.setPendingAdmin(attacker). The attacker casts the only vote. After the voting period, state == Succeeded (enum 4) with zero against-votes (output.txt:512). 4. They wait out the 5-day delay, acceptAdmin, then queue setDelay(12 hours) (the Timelock MINIMUM_DELAY), take gov of both UMA farming contracts, call _settleExpired() so the expired uGAS EMP releases WETH into the farm, and masterFallback WETH.transfer / UMA.transfer to themselves. 5. Trace totals: 48.085375043290366770 WETH and 763.10126

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-YamFinance_exp`: loss 48.085375043290366770 WETH and 763.101265318097645247 UMA to the attacker. MAR 23.499119440368500920 WETH + the UMA; FEB 24.586255602921865850 WETH.; date Ethereum (chainId 1) / fork 25,884,984 (YAM already bought, not yet delegated) / proposal ~2026-09-02, drain confirmed 2026-09-14.
- Registry classes: `vuln/governance/quorum-manipulation · vuln/governance/admin-takeover · vuln/access-control/live-admin-power-on-dormant-protocol · vuln/logic/arbitrary-external-call`.
