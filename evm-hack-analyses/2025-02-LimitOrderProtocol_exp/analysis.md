# 2025-02 — OpenOcean Limit Order Protocol (Base): the public helper **`transferTokens(token, from, to, amount)`** has **no access-control modifier** — any caller can spend any ERC-20 allowance a maker granted to the protocol — target a victim's 1e27 BRAINS approval and pull the whole balance: 2,800,000 BRAINS

**Incident summary:** OpenOcean's Base deployment of the **Limit Order Protocol v2** is a `TransparentUpgradeableProxy` (`0xb5486f71…`) → implementation **`LimitOrderProtocol`** `0xCe8D7Cd4DdB3Fd50bAae0Cc59DBfd786a7f0e44e` (Solidity `v0.8.10`, optimizer 200). Makers sign EIP-712 orders and grant the protocol an allowance; `swap()` and `batchSwap()` are `onlyOperator` (operators via `updateOperator`). But the internal pull helper **`transferTokens(token, from, to, amount)`** is **public with no access-control modifier** (missing modifier / missing auth / missing validation), so any caller can spend any allowance a maker granted to the protocol. The helper was meant to be an internal primitive used by `swap()`/`batchSwap()` to pull the maker's `path[0]` asset into the protocol.

Attack (Base, block **26,231,299**, **Feb 2025**, tx `0xf16c30f57d6f47d68fe8ee6ed1986ed9c0d837b00750daef9c742c395b55d564`; attacker EOA `0xc2B2197ca4B2eE3b4EB61Fc59E6D592d04a2e26A`, contract `0xfeCC81Ad11E2362CDb6C3df16FF49682fF229dE7`):
1. observes victim `0xcaF77…6579` had `approve(LimitOrderProxy, 1e27)` and a BRAINS balance of exactly **2,800,000 BRAINS** (`2.8e24` wei);
2. calls `transferTokens(BRAINS, victim, attacker, 2.8e24)` — the proxy `transferFrom`s the victim's full balance;
3. net **2,800,000 BRAINS**.

**Loss: 2,800,000 BRAINS.** Bug class: **the public `transferTokens(token, from, to, amount)` helper carries no access-control modifier, so any caller can spend any ERC-20 allowance that a maker has granted to the protocol**.

| Field | Value |
|---|---|
| Date | Feb 2025 (block **26,231,299**) |
| Chain / block | Base |
| Vulnerable contract | `LimitOrderProtocol` impl `0xCe8D7Cd4DdB3Fd50bAae0Cc59DBfd786a7f0e44e` (proxy `0xb5486f71…`) |
| Victim | `0xcaF77…6579` (2,800,000 BRAINS, 1e27 approval) |
| Attacker | EOA `0xc2B2197c…e26A` / contract `0xfeCC81Ad…9dE7` |
| Attack tx | `0xf16c30f57d6f47d68fe8ee6ed1986ed9c0d837b00750daef9c742c395b55d564` |
| Loss | **2,800,000 BRAINS** |
| Bug class | Unprotected `transferTokens` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-LimitOrderProtocol_exp/LimitOrderProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "LimitOrderProtocol_exp" (rewrite)

Call `transferTokens(BRAINS, victim, attacker, 2.8e24)` with no auth → proxy pulls victim's approval.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-LimitOrderProtocol_exp` forks Base at block **26,231,299**:

- PoC: victim 1e27 approval; **2,800,000 BRAINS** drained (tx `0xf16c30f5…d564`).
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/access-control/missing-auth · vuln/logic/missing-validation`.
