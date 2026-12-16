# 2025-06 — Silo Finance (ETH): `openLeveragePosition` trusts caller-supplied `flashloanTarget`, silo and **exchange proxy** verbatim — impersonate the flash lender/collateral silo/swap venue, re-enter `onFlashLoan`, and have the helper call `WETH_Silo.borrow(224 ether, attacker, borrower)` with the borrower's prior allowance: 224 WETH

**Incident summary:** Silo Finance is an isolated-market money market (paired silos; here collateral weWEETH silo `0xDb81E17B5CE19e9B2F64B378F98d88E4Ca6726E7`, borrow WETH silo `0x160287E2D3fdCDE9E91317982fc1Cc01C1f94085`). Its leverage helper (`0xCbEe4617…829DF9`) ships a public **`openLeveragePosition`** taking three user-supplied blobs — `FlashArgs` (`flashloanTarget`, amount…), collateral silo/token, and an exchange proxy/swap route — **and trusts every one of those addresses verbatim**: it never checks that `flashloanTarget` is a registered flash lender, that `exchangeProxy` is an allow-listed DEX router, or that the silos belong to the market (missing input validation / unsafe external call / missing auth).

Attack (Ethereum mainnet, **2025-06**, exploit tx in the registry entry; attacker contract `SiloFinanceAttack`):
1. deploys a single contract that **impersonates the flash lender, the collateral Silo, the collateral token, and the swap exchange at the same time**;
2. calls `openLeveragePosition` with `flashArgs.flashloanTarget = attacker` and `amount = 0`; the helper calls `flashLoan(receiver=helper, …)` on the attacker;
3. the attacker fake-lender re-enters the helper's `onFlashLoan` with an attacker-chosen payload so the helper ends up calling **`WETH_Silo.borrow(224 ether, attacker, collateralBorrower)`**;
4. the WETH Silo honours the borrow because the helper holds a prior allowance from the collateral borrower (`0x60BA…4860`, ShareDebtToken mint observed);
5. the helper continues its "happy path" calling the attacker's fake `deposit(1, …)` and fake `borrow(0, …)`;
6. attacker EOA 0 → **224 WETH** (`224_000_000_000_000_000_000` wei).

**Loss: 224 WETH.** Bug class: **untrusted swap/silo targets in `openLeveragePosition` let an attacker re-route a "swap" into `Silo.borrow`**.

| Field | Value |
|---|---|
| Date | 2025-06 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Silo leverage helper `0xCbEe4617…829DF9` |
| Borrow silo | WETH Silo `0x160287E2D3fdCDE9E91317982fc1Cc01C1f94085` |
| Collateral silo | weWEETH Silo `0xDb81E17B5CE19e9B2F64B378F98d88E4Ca6726E7` |
| Attacker | contract `SiloFinanceAttack` (impersonates lender/silo/venue) |
| Attack tx | registry PoC (Fork test `test/SiloFinance_exp.t.sol`) |
| Loss | **224 WETH** |
| Bug class | Untrusted flashloan/exchange targets |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-SiloFinance_exp/SiloFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SiloFinance_exp" (rewrite)

Fake flash lender re-enters `onFlashLoan` → helper calls `WETH_Silo.borrow(224 ether, attacker, borrower)` under prior allowance → 224 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-SiloFinance_exp` forks Ethereum:

- PoC: EOA 0 → **224 WETH** (`224_000_000_000_000_000_000` wei) (`output.txt:1758`).
- Registry notes: classes `vuln/input-validation/missing · vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
