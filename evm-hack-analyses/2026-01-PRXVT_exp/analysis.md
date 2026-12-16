# 2026-01 — PRXVT: PRXVT Staking Exploit — Transferable Reward-Receipt Token Resets userRewardPerTokenPaid

**Incident summary:** PRXVTStaking is a Synthetix-style staking contract whose receipt token stPRXVT is a plain, freely-transferable OpenZeppelin ERC20 (the contract is ERC20). Rewards are accounted with the classic per-token checkpoint pattern: earned(account) pays balanceOf(account) × (rewardPerToken() − userRewardPerTokenPaid[account]) (src_PRXVTStaking.sol:151-163). The fatal omission: the contract never overrides _update / transfer / transferFrom to run the updateReward modifier. Every value-changing entry point that the protocol *designed* — stake, withdraw, claimReward — carries updateReward(msg.sender) (:171, :196, :215), but a *raw ERC20 transfer of stPRXVT does not.* So when stPRXVT moves to a brand-new address, the recipient's userRewardPerTokenPaid stays at its default 0, and earned(recipient) immediately returns balanceOf × (rewardPerToken − 0) — i.e. the entire accumulated rewardPerToken applied to shares the recipient never actually staked through. The attacker weaponizes this with a recycling loop: 1. Buy ~400k PRXVT (1 ETH → VIRTUAL → PRXVT through the Universal Router) and stake() it onc

**Loss: ~32.8 ETH (drain of the PRXVT staking reward reserve; reward reserve at the fork block ≈ 2,493,223 PRXVT).** Bug class: **vuln/logic/state-update · vuln/logic/reward-calculation**.

| Field | Value |
|---|---|
| Date | Base / 40,229,653 (PoC forks at 40,229,652) / January 2026 |
| Chain / block | Base / 40,229,653 (PoC forks at 40,229,652) / January 2026 |
| Vulnerable contract | PRXVTStaking (stPRXVT) — 0xDAc30a5e2612206E2756836Ed6764EC5817e6Fff |
| Victim / pool | PRXVT (AgentTokenV2, a Virtuals-Protocol persona token) — 0xC2FF2E5aa9023b1bb688178a4a547212f4614bc0 |
| Attacker | 0x7407f9bdc4140d5e284ea7de32a9de6037842f45 |
| Attacker contract | 0x702980b1ed754c214b79192a4d7c39106f19bce9 |
| Attack tx | 0xf42a8fe556d5e4ab59b0b7675ccbcd1425e7e2a6a8e0c9775fc6cd7c48ff55a1 |
| Loss | ~32.8 ETH (drain of the PRXVT staking reward reserve; reward reserve at the fork block ≈ 2,493,223 PRXVT) |
| Bug class | vuln/logic/state-update · vuln/logic/reward-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-PRXVT_exp/PRXVT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-PRXVT_exp" (rewrite)

PRXVTStaking is a Synthetix-style staking contract whose receipt token stPRXVT is a plain, freely-transferable OpenZeppelin ERC20 (the contract is ERC20). Rewards are accounted with the classic per-token checkpoint pattern: earned(account) pays balanceOf(account) × (rewardPerToken() − userRewardPerTokenPaid[account]) (src_PRXVTStaking.sol:151-163). The fatal omission: the contract never overrides _update / transfer / transferFrom to run the updateReward modifier. Every value-changing entry point that the protocol *designed* — stake, withdraw, claimReward — carries updateReward(msg.sender) (:171, :196, :215), but a *raw ERC20 transfer of stPRXVT does not.* So when stPRXVT moves to a brand-new address, the recipient's userRewardPerTokenPaid stays at its default 0, and earned(recipient) immediately returns balanceOf × (rewardPerToken − 0) — i.e. the entire accumulated rewardPerToken applied to shares the recipient never actually staked through. The attacker weaponizes this with a recycling loop: 1. Buy ~400k PRXVT (1 ETH → VIRTUAL → PRXVT through the Universal Router) and stake() it onc

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-PRXVT_exp`: loss ~32.8 ETH (drain of the PRXVT staking reward reserve; reward reserve at the fork block ≈ 2,493,223 PRXVT); date Base / 40,229,653 (PoC forks at 40,229,652) / January 2026.
- Registry classes: `vuln/logic/state-update · vuln/logic/reward-calculation`.
