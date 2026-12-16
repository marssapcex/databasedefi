# 2026-05 — INKFinance: INK Finance Exploit — Flash-Loan-Inflated, Permissionless claimPayroll() Treasury Drain

**Incident summary:** INK Finance is a Polygon "on-chain payroll / DAO treasury" product. Employees are paid out of a shared Treasury vault. The Payroll contract exposes claimPayroll(uint256 employeeId), which — based on the live trace — has two fatal properties: 1. No caller authorization. The function does not check that msg.sender is the employee, the employee's duty owner, or any authorized party. In the attack it was invoked by an arbitrary, freshly-etched contract that just happened to implement a payroll-receiver interface (supportsInterface(0xf3384444) == true), and the payout was sent to that caller, not to the real duty owners (0xb391…1659, 0xb624…9ae8). 2. The payout amount tracks the treasury's *current* token balance, not a fixed salary. When claimPayroll(3) ran, the treasury was made to transferTo(receiver, USDT0, …, amount = 165,162.829883 USDT0, …) — exactly the treasury's entire USDT0 balance at that instant. The attacker combines the two: they take a Balancer flash loan of 24,982.654321 USDT0, send it into the treasury (inflating its balance from 140,180.18 → 165,162.83 USDT0), then call

**Loss: ~$140,180 — 140,180.175562 USDT0 (the treasury's entire balance).** Bug class: **vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/defi/slippage**.

| Field | Value |
|---|---|
| Date | Polygon / 86,711,192 / 2026-05-11 07:24:54 UTC |
| Chain / block | Polygon / 86,711,192 / 2026-05-11 07:24:54 UTC |
| Vulnerable contract | INK Finance Payroll proxy — 0xeF2C77f3B9b8aaa067239bc6B4588Bae26433494 (impl 0xc04813A6683F803c9Cf6c441357A11182b7E1153) |
| Victim / pool | INK Finance Treasury (vault) — 0xa184Af4B1c01815A4B57422A3419E4FB78a96Ee4 (impl 0x72225ccbCB4b6530Bd5322A62aF5d777AFc89890) |
| Attacker | 0x90b147592191388e955401af43842e19faa87ee2 |
| Attacker contract | 0x74f28b9A35D72504E007C60803eF47f1A44b109e (the on-chain flash-loan receiver was at 0xD7C643517F98F58D3F9BA91De05d4f62620cFd10) |
| Attack tx | 0xb469a24ec737be16fe41367a7b5b315c7f03b4e0ff3af50b3a2db03b3066b982 |
| Loss | ~$140,180 — 140,180.175562 USDT0 (the treasury's entire balance) |
| Bug class | vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/defi/slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-INKFinance_exp/INKFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-INKFinance_exp" (rewrite)

INK Finance is a Polygon "on-chain payroll / DAO treasury" product. Employees are paid out of a shared Treasury vault. The Payroll contract exposes claimPayroll(uint256 employeeId), which — based on the live trace — has two fatal properties: 1. No caller authorization. The function does not check that msg.sender is the employee, the employee's duty owner, or any authorized party. In the attack it was invoked by an arbitrary, freshly-etched contract that just happened to implement a payroll-receiver interface (supportsInterface(0xf3384444) == true), and the payout was sent to that caller, not to the real duty owners (0xb391…1659, 0xb624…9ae8). 2. The payout amount tracks the treasury's *current* token balance, not a fixed salary. When claimPayroll(3) ran, the treasury was made to transferTo(receiver, USDT0, …, amount = 165,162.829883 USDT0, …) — exactly the treasury's entire USDT0 balance at that instant. The attacker combines the two: they take a Balancer flash loan of 24,982.654321 USDT0, send it into the treasury (inflating its balance from 140,180.18 → 165,162.83 USDT0), then call

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-INKFinance_exp`: loss ~$140,180 — 140,180.175562 USDT0 (the treasury's entire balance); date Polygon / 86,711,192 / 2026-05-11 07:24:54 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/missing-check · vuln/defi/slippage`.
