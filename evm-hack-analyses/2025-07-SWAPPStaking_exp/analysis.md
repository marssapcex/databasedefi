# 2025-07 — SWAPP Staking (ETH): `deposit(arbitrary tokenAddress)` calls `IERC20(tokenAddress).transferFrom(...)` **without checking the boolean** — a non-reverting cUSDC transferFrom (Compound cTokens return no bool / return false) credits a free staking balance, then `emergencyWithdraw` drains the vault: 1,286,577.59 cUSDC (~$32.2K)

**Incident summary:** `Staking` (`0x245a551ee0F55005e510B239c917fA34b41B3461`, Ethereum, Solidity **v0.7.6**, optimizer 200) exposes `deposit(tokenAddress, amount)`: for any token that is **not** one of the three hard-coded stablecoins (USDC/USDT/DAI) it takes the "else" branch and calls `IERC20(tokenAddress).transferFrom(msg.sender, address(this), amount)` **without checking the returned boolean**, then credits the caller's staking balance. Compound's **cUSDC** (`0x39AA39c021dfbaE8faC545936693aC917d5E7563`) is a non-standard cToken whose `transferFrom` does not return a standard true/false success (or returns no value/false) and does not revert — so the unchecked call "succeeds" while nothing moves: **phantom credit / accounting desync**. The attacker then `emergencyWithdraw`s the staked amount in real cUSDC from the vault's balance (unchecked return value / wrong state update).

Attack (Ethereum mainnet, block **22,957,532**, **2025-07-20** (ts 1752979811), tx `0xa02b159fb438c8f0fb2a8d90bc70d8b2273d06b55920b26f637cab072b7a0e3e`; attacker EOA `0x657a2b6fe37ced2f31fd7513095dbfb126a53601`, contract `0x7f1f536223d6a84ad4897a675f04886ce1c3b7a1`):
1. calls `deposit(cUSDC, amount)` — the unchecked `transferFrom` returns without a false revert, crediting the attacker's balance;
2. `deposit`/`emergencyWithdraw` pays out the vault's own cUSDC;
3. attacker cUSDC 0 → **1,286,577.59 cUSDC** (raw `128,657,759,164,064`, 8 dec) ≈ **$32,196.28**; cost: gas only.

**Loss: ~$32,196.28 (1,286,577.59 cUSDC).** Bug class: **unchecked low-level token `transferFrom` return value + non-reverting Compound cToken transfers → phantom credit**.

| Field | Value |
|---|---|
| Date | 2025-07-20 (block **22,957,532**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Staking` `0x245a551ee0F55005e510B239c917fA34b41B3461` (v0.7.6) |
| Drained asset | cUSDC `0x39AA39c021dfbaE8faC545936693aC917d5E7563` |
| Attacker | EOA `0x657a2b6f…3601` / contract `0x7f1f5362…b7a1` |
| Attack tx | `0xa02b159fb438c8f0fb2a8d90bc70d8b2273d06b55920b26f637cab072b7a0e3e` |
| Loss | **1,286,577.59 cUSDC (~$32,196.28)** |
| Bug class | Unchecked transferFrom on cToken |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-SWAPPStaking_exp/SWAPPStaking_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SWAPPStaking_exp" (rewrite)

`deposit(cUSDC, amount)` unchecked transferFrom → phantom balance → `emergencyWithdraw` drains 1.29M cUSDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-SWAPPStaking_exp` forks Ethereum at block **22,957,532**:

- PoC: vault cUSDC 128,657,759,164,064 → 0; **$32,196.28** drained (tx `0xa02b159f…0e3e`).
- Registry notes: classes `vuln/dependency/unchecked-return-value · vuln/logic/state-update`.
