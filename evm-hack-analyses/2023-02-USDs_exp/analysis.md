# 2023-02 — Sperax USDs: `_isNonRebasingAccount` keys on `Address.isContract()` — 11 USDs minted to a fresh EOA store credits at the appreciated rate, then code is deployed at that address and `_ensureNonRebasingMigration` pins `nonRebasingCreditsPerToken = 1`, stretching `balanceOf` to ~9.8e9 USDs (×890,714,019.69)

**Incident summary:** **USDs** (logic `0x97A7E6Cf949114Fe4711018485D757b9c4962307` behind proxy `0xD74f5255D557944cf7Dd0E45FF521520002D5748`; Solidity v0.8.19, optimizer 200 runs) is Sperax's **rebasing** ERC20 on Arbitrum: it stores per-account **credits** in `_creditBalances` and derives balances through `rebasingCreditsPerToken` (or 1:1 if the account is **non-rebasing**). Whether an account is non-rebasing is decided per-transfer in `_isNonRebasingAccount`, which calls OpenZeppelin's `Address.isContract(account)` (`extcodesize`). At the fork block USDs had undergone a **negative rebase** (`rebasingCreditsPerToken ≈ 8.907e26`, below the initial `1e27`) — so one USDs of face value is worth *more than one* credit.

Attack (Arbitrum, block **57,803,529**, Feb 2023, tx `0xfaf84cabc3e1b0cf1ff1738dace1b2810f42d98baeea17b146ae032f0bdf82d5`; authorised minter/vault `0xF783DD830A4650D2A8594423F123250652340E3f`):
1. the vault **mints 11 USDs to a fresh EOA with no code** — treated as **rebasing**, it stores `credits = 11e18 * rcpt / 1e27 = 9,797,854,…828,646` (more credits than face value, because of the appreciated rate);
2. transfers those 11 USDs to a second still-empty address (`DeaDBeef`-style, `ATTACKER_CONTRACT`) — also treated as rebasing, it receives the same credits; `balanceOf` correctly still shows 11 USDs;
3. the attacker **deploys code at that address** (in the PoC `vm.etch`; a Gnosis Safe in the live attack) — `Address.isContract(addr)` now returns `true`;
4. on the next transfer out, `_isNonRebasingAccount` flips the account to **non-rebasing** via `_ensureNonRebasingMigration`, which pins `nonRebasingCreditsPerToken[addr] = 1` and leaves the credit balance untouched — from then on `balanceOf` reads the raw credit integer: **9,797,854,216,567,803,995,021,828,645 units (~9.8e9 USDs, ×890,714,019.69 inflation vs the true 11 USDs)**.

**Loss: USDs supply inflation — PoC inflates an 11-USDs balance to ~9.8e9 USDs; the live Feb-2023 incident inflated the USDs money supply.** Bug class: **rebase-accounting inconsistency keyed on `extcodesize` (`isContract`) — the credit↔token exchange rate applied to a holder depends on whether the holder is a contract, and that status can be flipped after the fact by deploying code**.

| Field | Value |
|---|---|
| Date | Feb 2023 (block **57,803,529**) |
| Chain / block | Arbitrum |
| Vulnerable contract | USDs logic `0x97A7E6Cf949114Fe4711018485D757b9c4962307` (proxy `0xD74f5255D557944cf7Dd0E45FF521520002D5748`; v0.8.19, opt 200) — `_isNonRebasingAccount` |
| Authorised minter | `0xF783DD830A4650D2A8594423F123250652340E3f` |
| Attack tx | `0xfaf84cabc3e1b0cf1ff1738dace1b2810f42d98baeea17b146ae032f0bdf82d5` |
| Loss | **USDs supply inflation (~9.8e9 USDs from 11)** |
| Bug class | `isContract`-keyed rebase/non-rebasing flip → credit inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *USDs_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "USDs_exp" (rewrite)

USDs credits are rebasing unless `nonRebasingCreditsPerToken[account] != 0`; `_isNonRebasingAccount` uses `Address.isContract()`. After a negative rebase (`rcpt ≈ 8.907e26`), 11 USDs minted to an EOA store `11e18 * rcpt / 1e27` credits. Transferring them to a code-less address and then deploying code there causes `_ensureNonRebasingMigration` to pin `nonRebasingCreditsPerToken = 1`, so `balanceOf` returns the full credit integer: **9,797,854,216,567,803,995,021,828,645 (~9.8e9 USDs, ×890,714,019.69)**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-USDs_exp` forks Arbitrum at block **57,803,529**:

- PoC: mint 11 USDs to EOA → transfer to code-less address → deploy code → `_ensureNonRebasingMigration` (rate = 1) → `balanceOf` = 9.797854e27 (tx `0xfaf84cab…82d5`).
- Registry notes: USDs v0.8.19 opt 200; classes `vuln/logic/incorrect-state-transition · vuln/logic/state-update`.
