# 2026-04 — unverified_a152: a152 Authorized-Spender Allowance Drain — privileged spender abused to pull any user's approved tokens

**Incident summary:** The victim was an aggregator/spender deployment built on the well-known "AllowanceTarget + SpenderHelper" pattern (identical addresses to 0x Exchange Proxy infra: AllowanceTarget 0x2990…5605). Users of the aggregator grant unlimited approval to AllowanceTarget once, and an "authorized spender" contract is then allowed to call SpenderHelper.spendFromUser(owner, token, amount), which forwards to AllowanceTarget.executeCall(token, transferFrom(...)) to move the user's tokens. The flaw: the authorized-spender gate (0xa152…) had no effective binding between the *caller* of spendFromUser and an actual user-authorized swap. Whoever could act as / route through 0xa152… could pull any token from any owner whose allowance to AllowanceTarget was non-zero, for any amount up to min(balance, allowance). The attacker simply iterated over eight victim accounts and drained them. The PoC reproduces the exact drain path: it vm.pranks as 0xa152… and calls spendFromUser once per victim, collecting 85,744.81 aUSDT (redeemed from Aave V2), 69,140.28 USDT across six owners, and 32.517 stETH (output.txt:1659

**Loss: 228,980.735023 USDT drained and consolidated to the attacker (PoC figure, output.txt:1565); @KeyInfo headline ~229,030.97 USDT.** Bug class: **vuln/access-control/centralization · vuln/access-control/missing-auth · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / block 24,973,581 / ~2022-06 |
| Chain / block | Ethereum mainnet / block 24,973,581 / ~2022-06 |
| Vulnerable contract | "Authorized Spending Contract" 0xa152… — 0xa152751251a72F7D9E8A8998e9EadBefBF10E4f3 (unverified), plus Spender Helper 0xfc40f02A22A78eaB1021A5aDaF5b3dd608da5837 (unverified) |
| Attacker | 0x224C940003dd0b8aA1A20e655ced0363D573fa46 |
| Attacker contract | 0x99464c162b5816384e76f14912a87af9834c65db |
| Attack tx | 0x57709a498f27c7219b634ae20e7d2cbf9ab8dd6aca7b3845fabf93b57760b576 |
| Loss | 228,980.735023 USDT drained and consolidated to the attacker (PoC figure, output.txt:1565); @KeyInfo headline ~229,030.97 USDT |
| Bug class | vuln/access-control/centralization · vuln/access-control/missing-auth · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-unverified_a152_exp/unverified_a152_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-unverified_a152_exp" (rewrite)

The victim was an aggregator/spender deployment built on the well-known "AllowanceTarget + SpenderHelper" pattern (identical addresses to 0x Exchange Proxy infra: AllowanceTarget 0x2990…5605). Users of the aggregator grant unlimited approval to AllowanceTarget once, and an "authorized spender" contract is then allowed to call SpenderHelper.spendFromUser(owner, token, amount), which forwards to AllowanceTarget.executeCall(token, transferFrom(...)) to move the user's tokens. The flaw: the authorized-spender gate (0xa152…) had no effective binding between the *caller* of spendFromUser and an actual user-authorized swap. Whoever could act as / route through 0xa152… could pull any token from any owner whose allowance to AllowanceTarget was non-zero, for any amount up to min(balance, allowance). The attacker simply iterated over eight victim accounts and drained them. The PoC reproduces the exact drain path: it vm.pranks as 0xa152… and calls spendFromUser once per victim, collecting 85,744.81 aUSDT (redeemed from Aave V2), 69,140.28 USDT across six owners, and 32.517 stETH (output.txt:1659

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-unverified_a152_exp`: loss 228,980.735023 USDT drained and consolidated to the attacker (PoC figure, output.txt:1565); @KeyInfo headline ~229,030.97 USDT; date Ethereum mainnet / block 24,973,581 / ~2022-06.
- Registry classes: `vuln/access-control/centralization · vuln/access-control/missing-auth · vuln/logic/missing-validation`.
