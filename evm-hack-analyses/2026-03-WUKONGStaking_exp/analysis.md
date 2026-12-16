# 2026-03 — WUKONGStaking: WUKONG Staking — classical reentrancy in unstake() drains pooled LP

**Incident summary:** StakingUpgradeableV10.unstake() returns the withdrawer's BNB with a raw payable(msg.sender).call{value: bnbReceived}("") before it closes the position (isStaking = false, lpAmount = 0) and has no reentrancy guard. A contract that stakes once and then re-enters unstake() from its receive() still passes hasStaked() and still carries the full lpAmount, so removeLiquidityETH runs again with the same LP amount — pulling LP that belongs to *other* stakers out of the contract and paying it to the attacker as BNB. Repeating ~91 times per transaction, the attacker drained ~57.68 BNB (~$37.7K) of pooled liquidity from a single 2-BNB position. StakingUpgradeableV10.unstake() (verified source, src__StakingUpgradeableV10.sol L269–L312): Note there is no nonReentrant modifier anywhere in the contract, and the state that gates re-entry (isStaking) and the value that sizes the withdrawal (lpAmount) are both mutated only at L307/L310 — *after* the attacker-controlled call at L303. Two independent CEI (checks-effects-interactions) violations combine into a single-function reentrancy: 1. Interaction be

**Loss: ~57.68 BNB (~$37.7K) on the main tx (attacker EOA net gain); a second tx drained ~$18K.** Bug class: **vuln/reentrancy/single-function · vuln/logic/state-update · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BSC · 86047027 · 2026-03-12 02:47 UTC |
| Chain / block | BSC · 86047027 · 2026-03-12 02:47 UTC |
| Vulnerable contract | StakingUpgradeable proxy (EIP-1967) — 0x07d398c888c353565cf549bbee3446791a49f285 |
| Victim / pool | Pancake WBNB/WUKONG LP 0x7219e1a1e14c3f7e52db43a4a2db21d30957e080 — pool held 145,511.14 LP |
| Attacker | 0x13be1ae7c8413cc95f3566e9393c618d29965ac8 |
| Attacker contract | 0xddb8fd9441242b25f401096536d6ef83afa9101f (CREATE in the attack tx; self-destructs) |
| Attack tx | 0x79467533d4d1f332df846dc78c16fe319cd1d3a1a0f01545b4cdd7a2d3a71d22 |
| Loss | ~57.68 BNB (~$37.7K) on the main tx (attacker EOA net gain); a second tx drained ~$18K |
| Bug class | vuln/reentrancy/single-function · vuln/logic/state-update · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-WUKONGStaking_exp/WUKONGStaking_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-WUKONGStaking_exp" (rewrite)

StakingUpgradeableV10.unstake() returns the withdrawer's BNB with a raw payable(msg.sender).call{value: bnbReceived}("") before it closes the position (isStaking = false, lpAmount = 0) and has no reentrancy guard. A contract that stakes once and then re-enters unstake() from its receive() still passes hasStaked() and still carries the full lpAmount, so removeLiquidityETH runs again with the same LP amount — pulling LP that belongs to *other* stakers out of the contract and paying it to the attacker as BNB. Repeating ~91 times per transaction, the attacker drained ~57.68 BNB (~$37.7K) of pooled liquidity from a single 2-BNB position. StakingUpgradeableV10.unstake() (verified source, src__StakingUpgradeableV10.sol L269–L312): Note there is no nonReentrant modifier anywhere in the contract, and the state that gates re-entry (isStaking) and the value that sizes the withdrawal (lpAmount) are both mutated only at L307/L310 — *after* the attacker-controlled call at L303. Two independent CEI (checks-effects-interactions) violations combine into a single-function reentrancy: 1. Interaction be

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-WUKONGStaking_exp`: loss ~57.68 BNB (~$37.7K) on the main tx (attacker EOA net gain); a second tx drained ~$18K; date BSC · 86047027 · 2026-03-12 02:47 UTC.
- Registry classes: `vuln/reentrancy/single-function · vuln/logic/state-update · vuln/logic/missing-check`.
