# 2024-11 — Matez Staking (BSC): `stake(uint256 amnt)` prices the deposit with `estimateAmountOut(..., uint128(amnt), ...)` — a **downcast** — but credits `selfInvest += amnt` with the **full uint256**: pass `amnt = 2^128` → `uint128(amnt) = 0` → `transferFrom(..., 0)` moves **nothing** while `selfInvest`, `directInvest` and 30 levels of `teamInvest` record a colossal stake → claim the achievement reward: 200 USD worth of MATEZ per claim

**Incident summary:** **`MatezStakingProgram`** (`0x326FB70eF9e70f8f4c38CFbfaF39F960A5C252fa`, BSC, Solidity **v0.7.6**, optimizer off) is an MLM/"staking" referral program: `register(sponsor)` (199-210), `stake(amnt)` (224-249) accruing `selfInvest` for the caller, `directInvest` for the sponsor and `teamInvest` across 30 upline levels — the deposit token pulled is computed from a Uni-V3-style TWAP oracle `estimateAmountOut` on the MATEZ/token1 pool `0xC0319e8f278BE2228Fd0baD12EdFEC7B25d16d54` — and `claim(typ, pkgid, amount)` (355-411). The bug: `stake()` computes the amount to pull through a price oracle that takes a **`uint128`**, while crediting the user's accounting with the **full `uint256 amnt`**: `uint256 amntin = estimateAmountOut(address(token1), uint128(amnt), 1);` → `depositToken.transferFrom(msg.sender, address(this), amntin);` → `users[msg.sender].selfInvest += amnt;`. If the user passes `amnt = 2^128 = 340282366920938463463374607431768211456`, then `uint128(amnt) == 0`, so `estimateAmountOut(...) == 0` and `transferFrom(..., 0)` **moves no tokens at all**, yet `selfInvest += 2^128` records a colossal "investment" that cascades into the entire upline via `updateDis` (251-260).

Attack (BSC, block **44,222,632** (forked at **44,222,631**), **Nov 2024**, tx `0x840b0dc64dbb91e8aba524f67189f639a0bc94ee9256c57d79083bb3fd46ec91`; attacker EOA `0xd4f04374385341da7333b82b230cd223143c4d62`, contract `0x0aD02ce1b8EB978FD8dc4abeC5bf92Dfa81Ed705`; TenArmor source):
1. registers, calls `stake(2^128)` — pays **0**, credited **2^128** of `selfInvest`;
2. deploys **25 throwaway `AttackContract`s**, each registering with the attacker as sponsor and calling `stake(2^128)` — again paying 0, each bumping the attacker's `directs`, `gen`, `directInvest`, `teamInvest` past the achievement-reward thresholds;
3. calls `claim(typ = 3, pkgid = 1, 0)` — the "Achievement reward" branch: all five eligibility checks pass on the astronomically inflated counters;
4. the contract pays out `reward[1]` = 200 USD-worth of **MATEZ** (`0x010C0D77055A26D09bb474EF8d81975F55bd8Fc9`) — **1.7530448858 MATEZ** per iteration; total loss ~**$80,000**.

**Loss: ~$80,000.** Bug class: **integer truncation (`uint256 → uint128` downcast) decoupling *paid amount* from *credited amount***.

| Field | Value |
|---|---|
| Date | Nov 2024 (block **44,222,632**) |
| Chain / block | BSC |
| Vulnerable contract | `MatezStakingProgram` `0x326FB70eF9e70f8f4c38CFbfaF39F960A5C252fa` (v0.7.6) |
| Reward / deposit token | MATEZ `0x010C0D77055A26D09bb474EF8d81975F55bd8Fc9` |
| Price oracle pool | `0xC0319e8f278BE2228Fd0baD12EdFEC7B25d16d54` |
| Attacker | EOA `0xd4f04374…4d62` / contract `0x0aD02ce1…d705` |
| Attack tx | `0x840b0dc64dbb91e8aba524f67189f639a0bc94ee9256c57d79083bb3fd46ec91` |
| Loss | **~$80,000** |
| Bug class | `uint128` downcast in `stake()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Matez_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Matez_exp" (rewrite)

`stake(2^128)` pays 0 tokens but credits 2^128 → 25 throwaway referrals inflate counters → `claim` pays reward.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-Matez_exp` forks BSC at block **44,222,631**:

- PoC: 500e18 sample row → 5000e18 inflated; net **+1.7530448858 MATEZ** per claim iteration (tx `0x840b0dc6…ec91`).
- Registry notes: classes `vuln/arithmetic/overflow · vuln/logic/state-update`.
