# 2025-04 — R0AR Staking (ETH): a **backdoored `user.amount` (~1.7e58) preset for one address** + a self-capping `EmergencyWithdraw()` that pays out **the entire contract balance** when the computed reward exceeds it: 100,000,000.0999 1R0R + 26.777 LP → ~493.7 ETH

**Incident summary:** **`R0ARStaking`** (`0xbd2cd71630f2da85399565f6f2b49c9d4ce0e77f`, Ethereum, Solidity v0.6.12, optimizer disabled; MasterChef-style single pool) stakes the **R0AR/WETH Uni V2 LP** (`0x13028E6b95520ad16898396667d1e52cB5E550Ac`) and rewards **1R0R** (`0xb0415D55f2C87b7f99285848bd341C367FeAc1ea`). `UserInfo { Deposit[] deposits; uint256 amount; }` (:976-979) is the canonical stake; `deposit()` (:1033) pulls LP then `user.amount = user.amount.add(_amount)` — a legitimate `user.amount` can only grow by real deposits. Rewards use `rewardPercents = [35, 150, 300, 600, 1000]` (:1010). It exposes `withdraw()`, `harvest()` and **`EmergencyWithdraw()`**, whose reward carries a cap: `if (r0arTokenBalance < rewardAmount) { rewardAmount = r0arTokenBalance; } r0arToken.safeTransfer(msg.sender, rewardAmount);`. That convenience becomes catastrophic because the contract was deployed with a **backdoor**: one attacker-controlled address had its `userInfo[0][attacker].amount` preset to ≈**1.7e58**. In `EmergencyWithdraw()` the reward is `rewardAmount = user.amount / (365 days * 1000) * rewardPercents[0] * (block.timestamp − lastRewardTime)` — ≈2.44e53 1R0R — so the cap fires and the attacker is paid **all 100,000,000.0999 1R0R** the contract holds, plus the staked LPs.

Attack (Ethereum mainnet, block **22,278,565**, **2025-04-16 06:03:23 UTC**, tx `0xab2097bb3ce666493d0f76179f7206926adc8cec4ba16e88aed30c202d70c661`; attacker EOA `0x8149f77504007450711023cf0eC11BDd6348401F`):
1. calls `EmergencyWithdraw()` from the backdoored address — the inflated `user.amount` overflows the cap and pays the whole contract balance: **100,000,000.0999 1R0R + 26.777 R0AR/WETH LP**;
2. liquidates to ETH: **≈ +493.7 ETH (~$777K)**.

**Loss: ~$777K (~493.7 ETH).** Bug class: **insider backdoor (preset staking balance) composed with a self-capping withdrawal that pays out the whole contract balance**.

| Field | Value |
|---|---|
| Date | 2025-04-16 (block **22,278,565**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `R0ARStaking` `0xbd2cd71630f2da85399565f6f2b49c9d4ce0e77f` (v0.6.12) |
| Token drained | 1R0R `0xb0415D55f2C87b7f99285848bd341C367FeAc1ea` |
| LP drained | R0AR/WETH pair `0x13028E6b95520ad16898396667d1e52cB5E550Ac` |
| Attacker | EOA `0x8149f775…401F` |
| Attack tx | `0xab2097bb3ce666493d0f76179f7206926adc8cec4ba16e88aed30c202d70c661` |
| Loss | **≈ +493.71 ETH (~$777K)** |
| Bug class | Preset `user.amount` backdoor + balance cap |

## Sources (analysis articles)

1. **Registry write-up** — `2025-04-Roar_exp/Roar_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Roar_exp" (rewrite)

Backdoored `user.amount` ≈1.7e58 → `EmergencyWithdraw()` reward overflows cap → pays all 1R0R + LP → 493.7 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-04-Roar_exp` forks Ethereum at block **22,278,565**:

- PoC: 100,000,000.0999 1R0R + 26.777 LP; **≈ +493.71 ETH** (tx `0xab2097bb…c661`).
- Registry notes: classes `vuln/access-control/centralization · vuln/logic/reward-calculation`.
