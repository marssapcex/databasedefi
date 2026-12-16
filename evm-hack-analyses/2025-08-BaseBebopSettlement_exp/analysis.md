# 2025-08 — Bebop JamSettlement (Base): `settle()` skips signature verification **when `order.taker == msg.sender`** and runs caller-supplied `interactions[]` as arbitrary `to.call(data)` **with no binding to the order** — pass `USDC.transferFrom(victim, attacker, amount)` in interactions to spend approvals: 1,000 USDC + 901.467 uXRP

**Incident summary:** Bebop's `JamSettlement` (`0xbeb0b0623f66bE8cE162EbDfA2ec543A522F4ea6`, Base, `^0.8.27`) executes RFQ trades: a taker signs a `JamOrder`; a solver calls `settle(order, signature, interactions, hooksData, balanceRecipient)`, which validates the taker's signature, pulls sell tokens via `balanceManager.transferTokens(...)`, runs `JamInteraction.runInteractions` (solver-supplied arbitrary low-level calls where `msg.sender == JamSettlement`), then pays `buyAmounts` to `order.receiver`. **Two design facts combine:** (1) **signature is only checked when `order.taker != msg.sender`** — set `order.taker = msg.sender` and pass an empty signature; validation is entirely skipped; (2) **`interactions[]` are arbitrary `(to, value, data)` calls not bound to the order** (only `to != balanceManager`), executed as `to.call{value}(data)` with `msg.sender == JamSettlement`. Submitting empty sell/buy arrays and interactions containing `USDC.transferFrom(victim, attacker, amount)` **spends USDC allowances granted directly to the settlement contract** (missing auth / missing validation / unchecked return value).

Attack (Base, fork block **34,100,255**, **2025-08**, tx `0x9099383a0731fcd40550f6443c935f579085251d34b7c7285603f68b7c12f678`; attacker EOA `0x473993E254be8D46eD85b149335b2Be02b2891f1`, contract `0xbf8e523170875107fD3c36C6Cf3e350DC52a5021`):
1. calls `settle` as its own taker with empty sell/buy token arrays, empty signature, and `interactions[]` = two `transferFrom(victim, attacker, amount)` calls;
2. the settlement executes the interactions from its own address, spending the victims' approvals;
3. attack contract goes 0 → **1,000 USDC + 901.467122762682970176 uXRP** (~$3,875.46).

**Loss: ~$3,875.46 (1,000 USDC + 901.467 uXRP).** Bug class: **settlement executes caller-controlled interactions (`transferFrom` against arbitrary `from`) without binding them to a signed order**.

| Field | Value |
|---|---|
| Date | 2025-08 (fork block **34,100,255**) |
| Chain / block | Base |
| Vulnerable contract | `JamSettlement` `0xbeb0b0623f66bE8cE162EbDfA2ec543A522F4ea6` (^0.8.27) |
| Attacker | EOA `0x473993E2…91f1` / contract `0xbf8e5231…5021` |
| Attack tx | `0x9099383a0731fcd40550f6443c935f579085251d34b7c7285603f68b7c12f678` |
| Loss | **1,000 USDC + 901.467 uXRP (~$3,875.46)** |
| Bug class | Taker=self empty-sig + arbitrary interactions |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-BaseBebopSettlement_exp/BaseBebopSettlement_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BaseBebopSettlement_exp" (rewrite)

`settle(order.taker=self, empty sig, interactions=[USDC.transferFrom(victim, attacker)])` → spends approvals → 1,000 USDC + 901.467 uXRP.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-BaseBebopSettlement_exp` forks Base at block **34,100,255**:

- PoC: **1,000 USDC + 901.467122762682970176 uXRP** (tx `0x9099383a…f678`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/dependency/unchecked-return-value`.
