# 2026-05 — SQTokenStaking: SQ Token Staking Exploit — Hardcoded Owner Backdoor + Self-Minting Staking Rewards

**Incident summary:** Staking is an Ownable-derived staking/MLM contract. Its _checkOwner() was *modified* away from the standard OpenZeppelin implementation to add a second, hardcoded address that always passes the owner check (Staking.sol:95-99): That hardcoded address is exactly the attacker's EOA. Although the contract's nominal owner() was 0x...dEaD (ownership "burned"), the backdoor grants the attacker the full onlyOwner surface forever. The attacker used it to: 1. transferOwnership(self) — purely cosmetic; the backdoor already grants access, but this makes the attacker the canonical owner too. 2. setUintArray(1, [0]) — set stakeDays[0] = 0, removing the lock period so stakes can be redeemed in the same block (Staking.sol:5529-5538). 3. stakeOwner(self, amount, …) × 12 — an onlyOwner function that mints arbitrary stake records crediting the attacker amount of internal "staked value" *for free* (Staking.sol:6194-6208). 4. unstake(1..10) × 10 — redeems those fake records. With a 0-day lock, caclItem returns the staked amount 1:1 (Staking.sol:5805); unstake then buys exactly that many USDT from the SQi

**Loss: ~$346.1K — 346,137.03 USDT drained from the staking contract and its SQi/USDT pool.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/centralization · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | BSC / 2026-05 (forked at the attack tx) |
| Chain / block | BSC / 2026-05 (forked at the attack tx) |
| Vulnerable contract | Staking — 0x404404A845FFF0201f3a4D419B4839fC419c99F7 |
| Victim / pool | SQi/USDT PancakeSwap V2 pair — 0x56b681876B7a6Df313e34aD4Efc74146A75EA51e |
| Attacker | 0xE746c9043Aa0106853c5e4380A9A307Fe385378e ← also the hardcoded backdoor address |
| Attacker contract | 0x0ECADd99B6A2f5b18a9e05c29074471A5970dd0D (EIP-7702 delegate code for the EOA) |
| Attack tx | 0x1bae633eda9b3d98999ea116bc403712eaa07093ec32bd6d559085cc4607f5b8 |
| Loss | ~$346.1K — 346,137.03 USDT drained from the staking contract and its SQi/USDT pool |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/centralization · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SQTokenStaking_exp/SQTokenStaking_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SQTokenStaking_exp" (rewrite)

Staking is an Ownable-derived staking/MLM contract. Its _checkOwner() was *modified* away from the standard OpenZeppelin implementation to add a second, hardcoded address that always passes the owner check (Staking.sol:95-99): That hardcoded address is exactly the attacker's EOA. Although the contract's nominal owner() was 0x...dEaD (ownership "burned"), the backdoor grants the attacker the full onlyOwner surface forever. The attacker used it to: 1. transferOwnership(self) — purely cosmetic; the backdoor already grants access, but this makes the attacker the canonical owner too. 2. setUintArray(1, [0]) — set stakeDays[0] = 0, removing the lock period so stakes can be redeemed in the same block (Staking.sol:5529-5538). 3. stakeOwner(self, amount, …) × 12 — an onlyOwner function that mints arbitrary stake records crediting the attacker amount of internal "staked value" *for free* (Staking.sol:6194-6208). 4. unstake(1..10) × 10 — redeems those fake records. With a 0-day lock, caclItem returns the staked amount 1:1 (Staking.sol:5805); unstake then buys exactly that many USDT from the SQi

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SQTokenStaking_exp`: loss ~$346.1K — 346,137.03 USDT drained from the staking contract and its SQi/USDT pool; date BSC / 2026-05 (forked at the attack tx).
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/centralization · vuln/logic/missing-validation`.
