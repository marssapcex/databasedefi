# 2022-12 — BGLD (BlackGold): `BlackGoldMigration.migrate()` debits `(balance * 10 / 11) - 1` v1 but credits the full `balance` (plus 10%) in v2 — repeated calls mint unbacked newBGLD, cashed via `skim`/`sync` on the BGLD/DEBT/WBNB pools for ~18,063 USDT + 8.8 WBNB

**Incident summary:** **`BlackGoldMigration`** (proxy `0xE445654F3797c5Ee36406dBe88FBAA0DfbdDB2Bb`, impl `0x67d7249D581169516E49a88eEC11370234100fb7`, Solidity v0.8.17, optimizer off, 200 runs) lets a user convert **old BGLD** (v1, `0xC2319E87280c64e2557a51Cb324713Dd8d1410a3`, 8 decimals, **fee-on-transfer**) into **new BGLD** (v2, `0x169f715CaE1F94C203366a6890053E817C767B7C`, 8 decimals) **1:1 plus a 10% bonus**. To "take fees into account", the contract pulls only **`(balance * 10 / 11) - 1`** v1 from the user via `transferFrom`, then credits the **full `balance`** in v2 — plus the 10% bonus. That arithmetic is wrong: the v2 credit is computed off the user's *pre-fee ledger balance* while the v1 debit is the *post-fee-adjusted* amount that actually arrives. There is no reconciliation step, so the user keeps the residual v1 and gets the *full* v2 payout anyway — and because `migrate()` can be called repeatedly, the same v1 balance is recycled: each call surrenders ~10/11 of the current v1 holding and returns the **entire** holding (plus 10%) in v2.

Attack (BSC, block **23,844,529**, 12 December 2022, tx `0xea108fe94bfc9a71bb3e4dee4a1b0fd47572e6ad6aba8b2155ac44861be628ae`; attacker EOA `0x3936adabe6e6c2d5a17c45B612A56Dc9eaCC3312` per BlockSec; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`):
1. flash-borrows **125 WBNB** from DODO (repaid in full in the same tx);
2. **loops `migrate()`** to manufacture free v2 BGLD out of a recycled v1 balance (each round credits the whole pre-fee balance +10%);
3. weaponises the free v2 with **reserve manipulation on three fee-on-transfer pools** — `WBNB/oldBGLD` `0x7526cC9121Ba716CeC288AF155D110587e55Df8b`, `oldBGLD/DEBT` `0x429339fa7A2f2979657B25ed49D64d4b98a2050d`, `newBGLD/DEBT` `0x559D0deAcAD259d970f65bE611f93fCCD1C44261` (DEBT `0xC632F90affeC7121120275610BF17Df9963F181c`, 8 dec): dump tokens into a pool to skew `k`, `skim`/`sync` the inflated reserves, swap back at the engineered price;
4. ends with **~18,063.36 USDT + 8.80 WBNB** of dust left over after repaying the 125 WBNB flash loan.

**Loss: ~18,063.36 USDT + 8.80 WBNB.** Bug class: **migration accounting mismatch (debited-amount ≠ credited-amount) → unbacked newBGLD minting, combined with PancakeSwap `skim`/`sync` reserve manipulation on fee-on-transfer tokens**.

| Field | Value |
|---|---|
| Date | Dec 12, 2022 (block **23,844,529**) |
| Chain / block | BSC |
| Vulnerable contract | `BlackGoldMigration` proxy `0xE445654F3797c5Ee36406dBe88FBAA0DfbdDB2Bb` (impl `0x67d7249D…0fb7`, v0.8.17, opt off) — `migrate()` |
| Victim pools | `WBNB/oldBGLD` `0x7526cC91…5Df8b`, `oldBGLD/DEBT` `0x429339fa…050d`, `newBGLD/DEBT` `0x559D0deA…4261` |
| Tokens | oldBGLD `0xC2319E87280c64e2557a51Cb324713Dd8d1410a3`, newBGLD `0x169f715CaE1F94C203366a6890053E817C767B7C`, DEBT `0xC632F90affeC7121120275610BF17Df9963F181c` (all 8 dec) |
| Attacker EOA | `0x3936adabe6e6c2d5a17c45B612A56Dc9eaCC3312` (per BlockSec) |
| Attacker contract | `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (PoC) |
| Flash-loan source | DODO — 125 WBNB |
| Attack tx | `0xea108fe94bfc9a71bb3e4dee4a1b0fd47572e6ad6aba8b2155ac44861be628ae` |
| Loss | **~18,063.36 USDT + 8.80 WBNB** |
| Bug class | Migration accounting mismatch → unbacked mint; `skim`/`sync` reserve manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BGLD_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **BlockSec** — BGLD incident analysis (attacker EOA) — <https://twitter.com/BlockSecTeam>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BGLD_exp" (rewrite)

`BlackGoldMigration.migrate()` converts old BGLD (v1) into new BGLD (v2) 1:1 **plus a 10% bonus**. v1 is fee-on-transfer (~10% burned/redirected on transfer). The contract pulls only **`(balance * 10 / 11) - 1`** v1 via `transferFrom`, then credits the **full `balance`** in v2 plus 10%. The v2 credit uses the pre-fee ledger balance while the v1 debit is post-fee-adjusted — no reconciliation. Users keep residual v1 and get full v2 anyway; `migrate()` is repeatable, recycling the same v1 balance each call.

The attacker pairs this with flash-loaned (125 WBNB) reserve manipulation on the fee-on-transfer BGLD/DEBT/WBNB pools: dump → `skim`/`sync` skewed reserves → swap back at the engineered price, looping free v2 through `migrate()` → **~18,063 USDT + ~8.8 WBNB**.

---

## 2. BlockSec — BGLD incident analysis (rewrite)

BlockSec identified the attacker EOA `0x3936adaBe6e6C2D5a17c45B612A56Dc9eaCC3312` for the Dec 12 migration-accounting exploit.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-BGLD_exp` forks BSC at block **23,844,529**:

- PoC: DODO 125 WBNB flash loan → loop `migrate()` (10/11 debit vs full credit +10%) → pool `skim`/`sync` skew → **18,063.36 USDT + 8.80 WBNB** (tx `0xea108fe9…28ae`).
- Registry notes: migration impl Solidity v0.8.17 optimizer off; PoC compiled 0.8.34; bug class "migration accounting mismatch (debited-amount ≠ credited-amount) → unbacked newBGLD minting".
