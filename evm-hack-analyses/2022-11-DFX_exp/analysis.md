# 2022-11 — DFX Finance: `flash()` is the one entry point missing `nonReentrant`, so a flash callback re-enters `deposit()` while the pool's balances are deflated and mints 1.285× LP shares — 170,669.64 USDC from the XIDR/USDC pool

**Incident summary:** **DFX Finance's** V0 stableswap `Curve` pool `0x46161158b1947D9149E066d6d31AF1283b2d377C` (Solidity v0.8.13, optimizer 200 runs; proxy impl `0x17af88bcc6590bbad6ec29e4ba63e132cb572326`) added a Uniswap-V3-style **`flash()`** loan. Every value-bearing entry point (`deposit`, `withdraw`, `originSwap`, `targetSwap`, `transfer`, …) is protected by `nonReentrant` — **except `flash()`**, which carries only `transactable noDelegateCall isNotEmergency`. `flash()` transfers the borrowed tokens out **before** invoking the borrower's `flashCallback`; while the callback runs, the pool's own token balances are temporarily lower by exactly the borrowed amount. The LP-share mint math in `proportionalDeposit` computes `newShells = deposit × totalShells / grossLiquidity`, where `grossLiquidity` is derived from the pool's **live** balances. Calling `deposit()` inside the flash callback — with balances deflated — makes `grossLiquidity` artificially low, so the same 200,000-numeraire deposit mints **far more LP shares** than it should.

On **10 November 2022** (Ethereum mainnet, fork block **15,941,703**, tx `0x6bfd9e286e37061ed279e4f139fbc03c8bd707a2cdd15f7260549052cbba79b7`; attacker EOA `0x14237D2D8A465D8b1F52ad8c0E4F3B0a9bA1A0a8` per public reports): `viewDeposit(200,000e18)` **before** the flash predicts **301,161.10 LP**; the actual `deposit(200,000e18)` inside the flash callback mints **387,134.88 LP** — a **1.285× over-mint** — and after the flash repays and balances are restored the attacker `withdraw()`s the inflated shares for **170,669.64 USDC** out of the XIDR/USDC pool (XIDR `0xebF2096E01455108bAdCbAF86cE30b6e5A72aa52`, USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`).

**Loss (this pool / PoC): ~170,669.64 USDC** drained from the XIDR/USDC pool; the **full incident across multiple DFX pools was ~$4M (SlowMist/PeckShield)**. Bug class: **reentrancy — read-only/cross-function: unguarded `flash()` re-enters `deposit()` while pool balances are deflated, minting inflated LP shares**.

| Field | Value |
|---|---|
| Date | 10 November 2022 (block **15,941,703**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | DFX `Curve` (V0 stableswap pool) `0x46161158b1947D9149E066d6d31AF1283b2d377C` (impl `0x17af88bc…2326`) — unguarded `flash()` |
| Victim pool assets | XIDR/USDC pool: XIDR `0xebF2096E01455108bAdCbAF86cE30b6e5A72aa52`, USDC `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| Attacker | EOA `0x14237D2D8A465D8b1F52ad8c0E4F3B0a9bA1A0a8` (per public reports) |
| Attack tx | `0x6bfd9e286e37061ed279e4f139fbc03c8bd707a2cdd15f7260549052cbba79b7` |
| Loss | **~170,669.64 USDC** (PoC pool) — full incident ~$4M across DFX pools |
| Bug class | Reentrancy — unguarded `flash()` re-enters `deposit()` while balances are deflated |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DFX_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **SlowMist / PeckShield** — DFX Finance incident reports, 10 Nov 2022 — <https://hacked.slowmist.io/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "DFX_exp" (rewrite)

DFX's `Curve` stableswap pool added a Uniswap-V3-style `flash()` loan. Every value-bearing entry point is protected by `nonReentrant` — **except `flash()`**. `flash()` transfers the borrowed tokens out of the pool *before* invoking the borrower's `flashCallback`; while the callback runs the pool's own balances are temporarily lower by exactly the borrowed amount. The LP-share mint math in `proportionalDeposit` computes `newShells = deposit × totalShells / grossLiquidity` where `grossLiquidity` derives from the pool's **live** token balances (`balanceOf`). Because the attacker calls `deposit()` *inside* the flash callback — with balances deflated by the loan — `grossLiquidity` is artificially low, so the same 200,000-numeraire deposit mints **far more LP shares** than it should.

Ground truth: `viewDeposit(200,000e18)` **before** the flash predicts **301,161.10 LP**; the actual `deposit(200,000e18)` executed **inside** the flash callback mints **387,134.88 LP** — a **1.285×** over-mint. After the flash repays and balances are restored, the attacker `withdraw()`s the inflated shares.

---

## 2. SlowMist / PeckShield — DFX incident reports (rewrite)

SlowMist and PeckShield classified the 10 November 2022 DFX Finance incident as a reentrancy affecting multiple DFX pools (XIDR/USDC and others — the full loss was reported at roughly **$4M**), triggered by the unguarded `flash()` function re-entering `deposit()`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-DFX_exp` forks Ethereum at block **15,941,703**:

- PoC: `flash()` the pool, inside the callback `deposit(200,000e18)` → **387,134.88 LP** minted vs 301,161.10 fair (1.285×) → after repayment, `withdraw()` → **170,669.64 USDC** out of the XIDR/USDC pool (tx `0x6bfd9e28…79b7`).
- Registry notes: Solidity v0.8.13 optimizer 200 runs; bug class "reentrancy — read-only/cross-function: unguarded `flash()` re-enters `deposit()` while pool balances are deflated, minting inflated LP shares".
