# 2025-06 — TSAggregatorGeneric (BSC): `swapIn()` makes an **arbitrary `swapRouter.call(data)` with fully caller-controlled target and calldata**, guarded only by `swapRouter != tokenTransferProxy` — set `swapRouter = USDT` and `data = transferFrom(victim, attackerHelper, 1_300e18)` to spend any user's unlimited approval: 1,300 USDT

**Incident summary:** `TSAggregatorGeneric` (`0xb6FA6f1dCd686f4A573fD243a6fABb4Ba36ba98C`, BSC, `v0.8.10`, optimizer 10,000 runs; also TSAggregatorTokenTransferProxy) is a THORChain "Trade Station" Saver-style EVM swap aggregator: user calls `swapIn(router, vault, memo, token, amount, swapRouter, data, deadline)`; the `tokenTransferProxy` pulls `amount` of `token` from the caller, the aggregator approves `swapRouter`, does `swapRouter.call(data)` (intended 1inch/DEX swap to BNB), skims a fee and forwards BNB to the THORChain `vault`. **The flaw: `swapRouter` (call target) and `data` (payload) are completely unconstrained** — the only guard is `swapRouter != tokenTransferProxy`, which an attacker easily avoids. Incorrect order of operations / missing validation / unsafe external call.

Attack (BSC, block **51,426,887**, **2025-06**, tx `0x077ea419bd5f0a20dc8f3da1281fbc96d6893201ebfd237742d01ae00a78e610`; attacker EOA `0xd76Bfdbfe0F47D63C99Ea47f05262E0D43097E5a`, contract `0x7e0BDfaE4ECC3d84A4107625b7B7C227F598ef56`):
1. calls `swapIn(...)` with `swapRouter = USDT` and `data = transferFrom(Victim, AttackerHelper, 1_300e18)`;
2. `swapRouter.call(data)` executes USDT's `transferFrom` **from the aggregator's context**, spending the victim's unlimited approval granted to the aggregator;
3. **1,300.00 USDT** (BEP-20) moved to the attacker helper — a single public tx, no flash loan, oracle, or role; exploitable against **every** user who ever approved the aggregator.

**Loss: 1,300 USDT.** Bug class: **`swapIn()` performs an arbitrary low-level `swapRouter.call(data)` with fully caller-controlled `swapRouter` and `data`**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **51,426,887**) |
| Chain / block | BSC |
| Vulnerable contract | `TSAggregatorGeneric` `0xb6FA6f1dCd686f4A573fD243a6fABb4Ba36ba98C` (v0.8.10) |
| Attacker | EOA `0xd76Bfdbf…7E5a` / contract `0x7e0BDfaE…ef56` |
| Attack tx | `0x077ea419bd5f0a20dc8f3da1281fbc96d6893201ebfd237742d01ae00a78e610` |
| Loss | **1,300 USDT** |
| Bug class | Arbitrary swapRouter call |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-TSAggregatorGeneric_exp/TSAggregatorGeneric_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "TSAggregatorGeneric_exp" (rewrite)

`swapIn` with `swapRouter = USDT`, `data = transferFrom(victim, attacker, 1300e18)` → spends approvals → 1,300 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-TSAggregatorGeneric_exp` forks BSC at block **51,426,887**:

- PoC: **1,300.00 USDT** (`1,300e18`) (tx `0x077ea419…e610`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/access-control/missing-validation · vuln/dependency/unsafe-external-call`.
