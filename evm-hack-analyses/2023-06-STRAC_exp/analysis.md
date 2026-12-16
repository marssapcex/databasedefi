# 2023-06 — STRAC helper `0x1f90`: public selector `0x4a75084c(recipient, token, amount)` calls `transferFrom` **on the recipient itself** (attacker-controlled no-op) then unconditionally `token.transfer(recipient, amount)` — the helper's 130.97 STRAC walks out for free and is dumped for 12.1629 ETH

**Incident summary:** A helper contract at **`0x1F90BDeB5674833868EE9b36707B929024E7A513`** held a stash of **130.97 STRAC** (`0x9801DA0AA142749295692c7cb3241E4EE2B80Bda`, Solidity v0.8.14, optimizer 200 runs) and exposed a public, **unauthenticated** function (selector `0x4a75084c`). Reconstructed from the trace, it takes `(address recipient, IERC20 token, uint256 amount)`, calls `transferFrom` **on the `recipient` address itself** (attacker-controlled and stubbed to `return true`), then unconditionally **`token.transfer(recipient, amount)`** — real tokens leave. No `onlyOwner`, no allowance check touching a real token; the "pull" leg is a no-op because the attacker *is* the contract being asked to give up tokens.

Attack (BSC, block **29,474,566** (fork at 29,474,565), ~June 2023, tx `0x1147b3c0f3ebdd524c4e58430bb736eba9f7fa522158f5ad81eb3e2394b466d0`; attacker EOA/contract `0xc7823188d459e1744c0e5fd58a0e074e92982ea3`; ETH/STRAC PancakeSwap pair `0x2976bD3774622367CE7A575D28201480e640966F`): calls `0x4a75084c(recipient = attacker, token = STRAC, amount = whole 130.97 balance)`, receives all **130.97 STRAC** for free, dumps it into the ETH/STRAC pool for **12.1629 ETH** (Binance-pegged ETH `0x2170…F8`, ≈$22K at the time).

**Loss: 12.1629 ETH (≈$22K).** Bug class: **missing access control + caller-spoofable `transferFrom` in a permissionless token-mover function**.

| Field | Value |
|---|---|
| Date | ~June 2023 (fork at block **29,474,565**) |
| Chain / block | BSC |
| Vulnerable contract | `0x1F90BDeB5674833868EE9b36707B929024E7A513` — selector `0x4a75084c` |
| Drained asset | STRAC `0x9801DA0AA142749295692c7cb3241E4EE2B80Bda` (v0.8.14, opt 200) — 130.97 |
| Victim pool | ETH/STRAC pair `0x2976bD3774622367CE7A575D28201480e640966F` |
| Attacker | `0xc7823188d459e1744c0e5fd58a0e074e92982ea3` |
| Attack tx | `0x1147b3c0f3ebdd524c4e58430bb736eba9f7fa522158f5ad81eb3e2394b466d0` |
| Loss | **12.1629 ETH (≈$22K)** |
| Bug class | Unauthenticated helper with spoofable `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *STRAC_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "STRAC_exp" (rewrite)

`0x4a75084c` pulls via `recipient.transferFrom(...)` (fake success on attacker) and pushes `token.transfer(recipient, amount)`. Call with attacker/STRAC/130.97 → dump → **12.1629 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-STRAC_exp` forks BSC at block **29,474,565**:

- PoC: `0x4a75084c` → 130.97 STRAC → sell → **+12.162940 ETH** (tx `0x1147b3c0…66d0`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unchecked-return-value · vuln/dependency/unsafe-external-call`.
