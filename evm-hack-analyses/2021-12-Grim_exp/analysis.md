# 2021-12 — Grim Finance: `depositFor()` trusts a caller-supplied token, whose `safeTransferFrom` re-enters five times and mints vault shares 5× for one deposit

**Incident summary:** Grim Finance is a **Beefy-Finance-style** auto-compounding vault protocol on **Fantom**. Its `GrimBoostVault` (e.g. `0x660184CE8AF80e0B1e5A1172A16168b15f4136bF`) exposes a **`depositFor(uint256 amount, address token, address user)`** function that lets the caller **choose which token to deposit** and calls `token.safeTransferFrom(...)` on it, then measures how much the vault's `want` (e.g. the SpiritSwap BTC/WFTM LP, `0x279b2c89…D3bA`) balance increased and **mints vault shares `GB-XXX-YYY`** correspondingly. The function had **no reentrancy guard and did not validate the `token` argument**. On **18 December 2021** an attacker flash-borrowed WFTM and BTC (via the **BeethovenX** vault `0x20dd72Ed959b6147912C2e529F0a0C651c33c9ce`), added liquidity to **SpiritSwap** to obtain SPIRIT-LP tokens, then called **`depositFor()` with `token == ATTACKER`** — their own malicious contract. Inside the outer call, the vault snapshotted `_pool = want.balanceOf(vault)`, then called `maliciousToken.safeTransferFrom()`, which **re-entered `depositFor()`** — repeatedly (the team described **5 reentrancy loops**). On the **last (innermost)** re-entry the attacker passed `token == SPIRIT-LP`, so the real LP tokens were transferred into the vault, increasing `_amount`. As the 5 nested calls **unwound**, each frame saw the same non-zero `_amount` — the same balance increase — and **minted the corresponding shares**, so the attacker received the same share count **5×**. They then withdrew the inflated GB-token shares for far more SPIRIT-LP than deposited, removed liquidity on SpiritSwap for WFTM and BTC, repaid the flash loan, and kept the rest. SlowMist and the team put losses at **over $30M** across Grim's vaults; the registry's single-transaction replay at Fantom block **25,345,002** extracts **362,770.6 WFTM + 11.78 anyBTC** (~$1.3–1.4M). The vulnerable `depositFor` was removed, vaults were paused and a kill-switch (`sentinel`) contract was deployed; the team admitted both it and **Solidity Finance** (its auditor) missed the external-call threat. The same vector was used against **Charge DeFi** hours earlier.

| Field | Value |
|---|---|
| Date | 18 December 2021 (fork block **25,345,002**) |
| Chain / block | Fantom Opera |
| Vulnerable contract | `GrimBoostVault` `0x660184CE8AF80e0B1e5A1172A16168b15f4136bF`; strategy `0x905F8441dF2D7e49c52c4BF480fBdd272188811D` (auto-compounding into MasterChef-style farm `0x928144CD…322c`) |
| Victim pool / want | SpiritSwap BTC/WFTM LP `0x279b2c897737a50405ED2091694F225D83F2D3bA`; tokens anyBTC `0x321162Cd…1b11`, WFTM `0x21be370D…4C83` |
| Flash-loan provider | BeethovenX Vault `0x20dd72Ed959b6147912C2e529F0a0C651c33c9ce` |
| Attacker | Live: `0xdefc385d7038f391eb0063c2f7c238cfb55b206c`; PoC harness `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; example tx `0x19315e5b150d0a83e797203bb9c957ec1fa8a6f404f4f761d970cb29a74a5dd6` |
| Loss | **> $30M** reported across Grim's vaults (GRIM price fell ~80%); registry single-tx: **362,770.6 WFTM + 11.78 anyBTC** (~$1.3–1.4M) |
| Bug class | Reentrancy via attacker-controlled `token` parameter in `depositFor()` → vault-share inflation (CEI violation / untrusted external call) |

## Sources (analysis articles)

1. **SlowMist** — *Analysis of the Grim Finance Hack*, 20 December 2021 — <https://slowmist.medium.com/analysis-of-the-grim-finance-hack-bc440108b069>
2. **Rekt** — *Grim Finance — REKT*, 20 December 2021 — <https://rekt.news/grim-finance-rekt>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "Analysis of the Grim Finance Hack" (rewrite)

On **December 19, 2021**, SlowMist was notified of a **reentrancy attack** on Grim Finance on the **Fantom** blockchain. At the time of writing, over **$30M** in funds had been transferred to `0xdefc385d7038f391eb0063c2f7c238cfb55b206c`.

SlowMist first explains what reentrancy is (citing a RugDoc.io thread): reentrancy is when a program's execution is interrupted mid-operation, re-initiated, and both complete without errors.

**The attack:**
1. The attacker borrowed **WFTM and BTC** tokens via a flash loan and added liquidity to **SpiritSwap** to obtain Spirit-LP certificates.
2. The attacker used the LP certificates as collateral with Grim Finance via **`depositFor()`** in the `GrimBoostVault` contract. `depositFor()` allows **users to specify the token to be deposited** and transfers the user-specified token into the vault via `safeTransferFrom()`. This creates collateral for the user based on the **difference between the contract's pool balance before and after** the transfer (in this case SPIRIT-LP).
3. However, because `depositFor()` **does not check the validity of the token the user specified**, the attacker passed their own **token contract address**. When `GrimBoostVault` called the transferFrom of the malicious contract via `safeTransferFrom`, the **malicious contract re-invoked `depositFor()`**. The contract was able to make **multiple re-entries** and use them to create collateral in SPIRIT-LP certificates — each re-entry preserved the difference between the tokens expected to be received before and after. `depositFor()` then calculated the difference and provided the corresponding collateral.
4. Because the attacker re-entered the `GrimBoostVault` contract many times, they gained access to more collateral, allowing them to **withdraw more SPIRIT-LP liquidity certificates than they had provided**. The hacker then used the SPIRIT-LP certificates to remove liquidity from the pool for WFTM and BTC and repay the flash loan.

**Conclusion.** The attack was caused by `depositFor()` in `GrimBoostVault`: it **failed to check the validity of the token passed in** and had **no reentrancy guard**, so a contract could re-enter `depositFor()` and obtain far more collateral than expected. SlowMist recommends validating user-supplied parameters and controlling reentrancy risk from external calls. Reference transaction: `0x19315e5b150d0a83e797203bb9c957ec1fa8a6f404f4f761d970cb29a74a5dd6`.

---

## 2. Rekt — "Grim Finance — REKT" (rewrite)

**Don't fear the reaper. Grim Finance is rekt.** Entry #18 on Rekt's leaderboard, Grim was a **fork of Beefy Finance** offering auto-compounding LP vaults on Fantom. After the attack, the project's initial announcement referred to it as "advanced" — yet reentrancy vulnerabilities are nothing new; the price of `$GRIM` fell **80%** after the attack. **Charge DeFi** lost 1,849 `$CHARGE` to the same vector just hours before — was this a serial attacker?

**The attack exploited a `depositFor()` function that wasn't protected against reentrancy.** That let the hacker loop extra deposits within the initial call, vastly increasing their share of the vault. As the code screenshot shows, **the user is able to choose the deposit token** — into which the attacker inserted their own contract containing the reentrancy deposit loops.

Workflow (credit **@k3mmio**), from the example transaction `0x19315e5b…5dd6`:
1. Take a flash loan of XXX & YYY tokens (e.g. WBTC-FTM).
2. Add liquidity on SpiritSwap.
3. Mint SPIRIT-LP tokens.
4. Call `depositFor()` in `GrimBoostVault` with `token == ATTACKER`, `user == ATTACKER`.
5. Leverage `token.safeTransferFrom` for reentrancy.
6. Go to (4).
7. In the last step of the reentrancy, call `depositFor()` with `token == SPIRIT-LP`, `user == ATTACKER`.
8. The amount of minted `GB-XXX-YYY` tokens increases in every level of reentrancy.
9. The attacker ends up holding a huge amount of GB tokens.
10. Withdraw GB tokens and get more SPIRIT-LP tokens back.
11. Remove liquidity and get more XXX and YYY tokens.
12. Repay the flash loan.

**Attacker's address:** `0xdefc385d7038f391eb0063c2f7c238cfb55b206c`. The Grim team tracked fund movements across the attacker's accounts and found links to various CEXs. Charge DeFi claims it reached out to projects using the same code to warn of the vulnerability. In a Discord, someone tried to claim responsibility and (if believed) at least some of the $30 million stolen would go to charity.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-12-Grim_exp` replays the deposit/reentrancy share-inflation on a Fantom fork at block **25,345,002**:

- The harness flash-loans via **BeethovenX Vault** `0x20dd72Ed…c9ce`, adds liquidity to the SpiritSwap BTC/WFTM LP `0x279b2c89…D3bA`, calls `depositFor()` with a malicious token to re-enter, and at the innermost frame deposits real SPIRIT-LP; on unwind the vault mints shares 5× against the same balance increase.
- Logged net balances: **+362,770.6 WFTM** and **+11.78 anyBTC** (~$1.3–1.4M at Dec-2021 prices) from this single tx; the broader incident totalled **> $30M** across vaults.
- Registry notes: PoC Solidity 0.8.10, replay on EVM `cancun`; live attacker `0xdefc385d7038f391eb0063c2f7c238cfb55b206c`; the `depositFor()` entry point was subsequently removed from the vault contracts and vaults paused.
