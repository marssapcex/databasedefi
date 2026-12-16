# 2026-06 — CookFinanceIssuance: Cook Finance Issuance — Caller-Chosen Weightings Drain CKToken Components via Thin Pancake Pools

**Incident summary:** 1. Cook's IssuanceModuleV2.issueWithSingleToken2 (IssuanceModuleV2.sol:3124-3153) lets anyone mint a CKToken by supplying a single component token and a caller-chosen _weightings[] array. 2. Internally _issueWithSpec (IssuanceModuleV2.sol:3365-3387) does: There is no bound that weightings sum to 1e18, and no TWAP/oracle on the swap path. 3. The attacker seeds thin CAKE/component and vBNB/component Pancake V2 pools with ~0.02 BNB, then calls issueWithSingleToken2 twice with weightings that force the CKToken to trade nearly its entire CAKE (then vBNB) inventory through those pools at manipulated prices. 4. After each issue, the attacker removes the seeded LP (recovering the drained components), swaps everything to BNB, and keeps the surplus. 5. Reproduced profit: 2.8369 BNB ending balance / 2.8169 BNB net over the 0.02 BNB seed (assertGt(..., 2.7 ether)), output.txt. Root cause: untrusted weightings + spot DEX adapter + zero minimum output = permissionless NAV/inventory extraction against any CKToken that holds real component balances. 1. Cap and normalize weightings so they sum to exa

**Loss: ~2.82 BNB net profit to the attacker (2816924852223933205 wei), extracted from a Cook Finance CKToken's component inventory.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | BSC / 106,740,999 / June 2026 |
| Chain / block | BSC / 106,740,999 / June 2026 |
| Vulnerable contract | IssuanceModuleV2 — 0x7Db3CBAf736C049933A3Af28dBeD4A4442aa89d0 |
| Victim / pool | 0xA4e9f6032ee717710D8Fd3dCE0367d283e16f50e |
| Attacker | 0xEe18c4c2E123402731f43d680e75ca2809c30f8b |
| Attacker contract | 0xeFFcB496CaE89E7E92abe17d22386345707CEEe4 |
| Attack tx | 0x51e46828b7aabfa810910b3f8ca535053716e6bcb8b7f94a4ff59757d71a1bca |
| Loss | ~2.82 BNB net profit to the attacker (2816924852223933205 wei), extracted from a Cook Finance CKToken's component inventory |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-CookFinanceIssuance_exp/CookFinanceIssuance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-CookFinanceIssuance_exp" (rewrite)

1. Cook's IssuanceModuleV2.issueWithSingleToken2 (IssuanceModuleV2.sol:3124-3153) lets anyone mint a CKToken by supplying a single component token and a caller-chosen _weightings[] array. 2. Internally _issueWithSpec (IssuanceModuleV2.sol:3365-3387) does: There is no bound that weightings sum to 1e18, and no TWAP/oracle on the swap path. 3. The attacker seeds thin CAKE/component and vBNB/component Pancake V2 pools with ~0.02 BNB, then calls issueWithSingleToken2 twice with weightings that force the CKToken to trade nearly its entire CAKE (then vBNB) inventory through those pools at manipulated prices. 4. After each issue, the attacker removes the seeded LP (recovering the drained components), swaps everything to BNB, and keeps the surplus. 5. Reproduced profit: 2.8369 BNB ending balance / 2.8169 BNB net over the 0.02 BNB seed (assertGt(..., 2.7 ether)), output.txt. Root cause: untrusted weightings + spot DEX adapter + zero minimum output = permissionless NAV/inventory extraction against any CKToken that holds real component balances. 1. Cap and normalize weightings so they sum to exa

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-CookFinanceIssuance_exp`: loss ~2.82 BNB net profit to the attacker (2816924852223933205 wei), extracted from a Cook Finance CKToken's component inventory; date BSC / 106,740,999 / June 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/flash-loan-attack`.
