# 2026-04 — JuiceboxREVLoans: Juicebox REVLoans Exploit — Trust-on-First-Use of a Caller-Supplied Loan Source Inflates Borrowable Surplus

**Incident summary:** 1. REVLoans.borrowFrom() (src_REVLoans.sol:483-560) lets *anyone* open a loan against a revnet, passing a REVLoanSource{token, terminal} struct of their own choosing. The contract never checks that source.terminal is a real, directory-registered Juicebox terminal — it simply calls into it. 2. On the first use of a given (revnetId, terminal, token) triple, _addTo() (:779-851) registers that source (isLoanSourceOf = true, pushes it into _loanSourcesOf[revnetId]) and adds the loan to totalBorrowedFrom[revnetId][terminal][token] — *before and independent of* any real asset transfer. 3. The attacker deploys a FakeLoanSourceTerminal that lies on three method calls: accountingContextForTokenOf reports 36 decimals (vs the native token's 18), useAllowanceOf simply returns whatever amount it was asked to pay out (no real transfer), and transfer/pay are no-ops returning true/0. 4. Step A (register the fake source): the attacker calls borrowFrom with source = {token: fake, terminal: fake}. _borrowAmountFrom asks the fake terminal for its accounting context (36 decimals) and computes a borrowable

**Loss: ~21.76 ETH — 21.764969886576733610 ETH drained from Juicebox revnet #3's treasury via JBMultiTerminal (attack tx).** Bug class: **vuln/logic/missing-validation · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 24,917,718 / April 2026 |
| Chain / block | Ethereum mainnet / fork block 24,917,718 / April 2026 |
| Vulnerable contract | REVLoans — 0x1880D832aa283d05b8eAB68877717E25FbD550Bb |
| Victim / pool | Juicebox revnet #3 treasury, held in JBMultiTerminal 0x2dB6d704058E552DeFE415753465df8dF0361846 |
| Attacker | 0x23245F620d1e910ad76e6B6De4f8284A53C9Ad2d |
| Attacker contract | Direct EOA call + an attacker-deployed fake loan source (FakeLoanSourceTerminal, on-chain 0x5615…b72f in the PoC) |
| Attack tx | 0x9adbd62355eb72b4ff6c58716a503133672ed9317ab930a4c6aa31c7a1a8f938 |
| Loss | ~21.76 ETH — 21.764969886576733610 ETH drained from Juicebox revnet #3's treasury via JBMultiTerminal (attack tx) |
| Bug class | vuln/logic/missing-validation · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-JuiceboxREVLoans_exp/JuiceboxREVLoans_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-JuiceboxREVLoans_exp" (rewrite)

1. REVLoans.borrowFrom() (src_REVLoans.sol:483-560) lets *anyone* open a loan against a revnet, passing a REVLoanSource{token, terminal} struct of their own choosing. The contract never checks that source.terminal is a real, directory-registered Juicebox terminal — it simply calls into it. 2. On the first use of a given (revnetId, terminal, token) triple, _addTo() (:779-851) registers that source (isLoanSourceOf = true, pushes it into _loanSourcesOf[revnetId]) and adds the loan to totalBorrowedFrom[revnetId][terminal][token] — *before and independent of* any real asset transfer. 3. The attacker deploys a FakeLoanSourceTerminal that lies on three method calls: accountingContextForTokenOf reports 36 decimals (vs the native token's 18), useAllowanceOf simply returns whatever amount it was asked to pay out (no real transfer), and transfer/pay are no-ops returning true/0. 4. Step A (register the fake source): the attacker calls borrowFrom with source = {token: fake, terminal: fake}. _borrowAmountFrom asks the fake terminal for its accounting context (36 decimals) and computes a borrowable

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-JuiceboxREVLoans_exp`: loss ~21.76 ETH — 21.764969886576733610 ETH drained from Juicebox revnet #3's treasury via JBMultiTerminal (attack tx); date Ethereum mainnet / fork block 24,917,718 / April 2026.
- Registry classes: `vuln/logic/missing-validation · vuln/access-control/missing-auth`.
