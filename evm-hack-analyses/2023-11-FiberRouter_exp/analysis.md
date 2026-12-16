# 2023-11 — FiberRouter: `swapAndCrossOneInch()` makes a raw low-level call `address(swapRouter).call(_calldata)` with **both caller-supplied** — set swapRouter = USDC and calldata = `transferFrom(victim, attacker, balance)`, and the router every user approved performs the theft: 59.01 USDC from one victim (all prior approvers at risk)

**Incident summary:** **`FiberRouter`** (`0x4826e896E39DC96A8504588D21e9D44750435e2D`, Solidity v0.8.2, opt 1) is the BSC entry point of the Multichain.org/Ferrum "Fiber" bridge; users call a `swap*` family that optionally swaps into a foundry token (USDC) and hands it to `FundManager` (`0x6697fA48f7335F4D59655aA4910F517ec4109987`). The "OneInch" variants accept an opaque aggregator calldata blob: `swapAndCrossOneInch(...)` (lines 2338-2377) executes `(bool success, ) = address(swapRouter).call(_calldata)` (line 2721) — and **neither `swapRouter` nor `_calldata` is validated**. The call executes from the router's context, and the router holds standing approvals.

Attack (BSC, block **33,874,498**, ~**27 November 2023**, tx `0x7260ad0e4769ae68f0a680356c63140353c18d7be1b86a8c4e99a0fc3b6842c1`; PoC contract `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; victim `0x4da35bf35504D77e5C5E9Db6a35B76eB4479306a`; USDC `0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`; @MetaSec_xyz reference):
1. sets `swapRouter` = the USDC token contract and `_calldata` = `transferFrom(victim, attacker, victimBalance)`;
2. the router pulls the victim's entire **59.01 USDC** balance to the attacker (the victim had granted ~unlimited approval);
3. the bug is generic: **any token, from any account that ever approved FiberRouter, up to that approval (or balance), could be stolen by anyone**.

**Loss: ~59.01 USDC this tx (approval-drain class).** Bug class: **arbitrary external call with attacker-controlled `target` + `calldata` (unvalidated low-level call) abusing the router's standing approvals**.

| Field | Value |
|---|---|
| Date | ~Nov 27, 2023 (block **33,874,498**) |
| Chain / block | BSC |
| Vulnerable contract | `FiberRouter` `0x4826e896E39DC96A8504588D21e9D44750435e2D` (v0.8.2, opt 1) |
| Helper | `FundManager` `0x6697fA48f7335F4D59655aA4910F517ec4109987` |
| Victim / token | `0x4da35bf3…306a`; USDC `0x8AC76a51…580d` |
| Attack tx | `0x7260ad0e4769ae68f0a680356c63140353c18d7be1b86a8c4e99a0fc3b6842c1` |
| Loss | **≈ +59.01 USDC** |
| Bug class | Arbitrary `call` in `swapAndCrossOneInch` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FiberRouter_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (@MetaSec_xyz)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FiberRouter_exp" (rewrite)

`swapRouter = USDC`, `_calldata = transferFrom(victim, attacker, bal)` → router pulls 59.01 USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-FiberRouter_exp` forks BSC at block **33,874,498**:

- PoC: **+59.01 USDC** from one victim (tx `0x7260ad0e…42c1`).
- Registry notes: classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
