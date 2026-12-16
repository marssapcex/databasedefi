# 2026-07 — IndexCoopExchangeIssuanceTOCTOU: Index Coop ExchangeIssuance TOCTOU — Unlocked SetToken Units + Malicious Manager Hook Drain Residual Inventory

**Incident summary:** 1. Index Coop ExchangeIssuance lets anyone call issueSetForExactToken for any controller-registered SetToken. It reads that SetToken's component real units to size swaps, buys components, then calls BasicIssuanceModule.issue — without freezing SetToken state between quote and pull. 2. The attacker creates a malicious SetToken (BHSET) with components matching stale residual balances sitting on ExchangeIssuance (LINK, UNI, AAVE, MKR, WBTC, … from years of Index product activity). 3. Units are seeded tiny. Quoting with 0.05 WETH therefore sizes a large setIssueAmount and only buys a small amount of each component. 4. Inside BasicIssuanceModule.issue, the configured manager pre-issue hook runs before getRequiredComponentUnitsForIssue. The hook uses NAV issue/redeem with a fake SetValuer to inflate positionMultiplier by ~93.66×. 5. transferFrom then pulls the inflated component amounts from ExchangeIssuance (residual inventory + freshly swapped crumbs) into BHSET. The attacker redeems BHSET and keeps the loot. 6. Offline PoC reproduces the drain: EI LINK −436.70, EI UNI −425.11 (output.tx

**Loss: ~\$9.6K USD (SlowMist TI). PoC drains residual EI inventory including ~436.70 LINK and ~425.11 UNI (output.txt:464-465) plus AAVE, MKR, WBTC, WETH, BIT, USDC, ….** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call · vuln/reentrancy/cross-contract**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,644,620 (pre-attack fork) · exploit block 25,644,621 / 2026-07-30 |
| Chain / block | Ethereum mainnet / 25,644,620 (pre-attack fork) · exploit block 25,644,621 / 2026-07-30 |
| Vulnerable contract | ExchangeIssuance — 0xc8C85A3b4d03FB3451e7248Ff94F780c92F884fD |
| Victim / pool | Solidity v0.6.10+commit.00c0fcaf (ExchangeIssuance) |
| Attacker | 0x0736930aE35EAfEfa789f11Edf41d7B799e7c99d |
| Attacker contract | 0x388a3Da33825E1F44Ac71b8FD543523cdF994802 |
| Attack tx | 0x7f45428df558fba1d19ab115effef8ecd1e6e05b491f02202b0815e47b8d658b |
| Loss | ~\$9.6K USD (SlowMist TI). PoC drains residual EI inventory including ~436.70 LINK and ~425.11 UNI (output.txt:464-465) plus AAVE, MKR, WBTC, WETH, BIT, USDC, … |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call · vuln/reentrancy/cross-contract |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-IndexCoopExchangeIssuanceTOCTOU_exp/IndexCoopExchangeIssuanceTOCTOU_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-IndexCoopExchangeIssuanceTOCTOU_exp" (rewrite)

1. Index Coop ExchangeIssuance lets anyone call issueSetForExactToken for any controller-registered SetToken. It reads that SetToken's component real units to size swaps, buys components, then calls BasicIssuanceModule.issue — without freezing SetToken state between quote and pull. 2. The attacker creates a malicious SetToken (BHSET) with components matching stale residual balances sitting on ExchangeIssuance (LINK, UNI, AAVE, MKR, WBTC, … from years of Index product activity). 3. Units are seeded tiny. Quoting with 0.05 WETH therefore sizes a large setIssueAmount and only buys a small amount of each component. 4. Inside BasicIssuanceModule.issue, the configured manager pre-issue hook runs before getRequiredComponentUnitsForIssue. The hook uses NAV issue/redeem with a fake SetValuer to inflate positionMultiplier by ~93.66×. 5. transferFrom then pulls the inflated component amounts from ExchangeIssuance (residual inventory + freshly swapped crumbs) into BHSET. The attacker redeems BHSET and keeps the loot. 6. Offline PoC reproduces the drain: EI LINK −436.70, EI UNI −425.11 (output.tx

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-IndexCoopExchangeIssuanceTOCTOU_exp`: loss ~\$9.6K USD (SlowMist TI). PoC drains residual EI inventory including ~436.70 LINK and ~425.11 UNI (output.txt:464-465) plus AAVE, MKR, WBTC, WETH, BIT, USDC, …; date Ethereum mainnet / 25,644,620 (pre-attack fork) · exploit block 25,644,621 / 2026-07-30.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/missing-validation · vuln/dependency/unsafe-external-call · vuln/reentrancy/cross-contract`.
