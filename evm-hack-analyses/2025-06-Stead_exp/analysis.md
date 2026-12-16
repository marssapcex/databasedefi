# 2025-06 — Stead Farm (Arbitrum): an unguarded selector **`0x16fb27ce`** reads the Farm's own STEAD balance and does `transfer(msg.sender, balance)` with **no onlyOwner/onlyOperator check** — one call from a fresh EOA takes the whole Farm: 135,000 STEAD (~$14.5K)

**Incident summary:** Stead's farm/staking contract (proxy `0xf9FF933f51bA180a474634440a406c95DfB27596`, impl `0xca9d57Cd258731A07C56c01…`, Arbitrum One, Solidity v0.8.20, optimizer 1 run, EVM cancun) is funded with STEAD (`0x42F4e5Fcd12D59e879dbcB908c76032a4fb0303b`, 6 decimals, proxy → impl `0x5beD8d4E…`) to pay yield. Its decompiled dispatch table shows farm methods (`stake`, `unstake`, `farm`, `freezeFarm`, `unfreezeFarm`, `calculatePerSecondReward`, `calculateUserLpValue`, …). **One entry point — selector `0x16fb27ce` (not in any signature DB, custom) — on every call:** resolves `SteadToken` from the `Registry` (`getContractAddress("SteadToken")`), reads the Farm's own `balanceOf(address(this))`, and does **`transfer(msg.sender, <entire balance>)` with no `onlyOwner`/`onlyOperator`/per-user check**. Missing access control / missing modifier — no AMM, no oracle, no flash loan.

Attack (Arbitrum One, block **352,509,408**, **June 29, 2025**, tx `0x32dbfce2253002498cd41a2d79e249250f92673bc3de652f3919591ee26e8001`; attacker EOA `0x5fb0b8584b34e56e386941a65dbe455ad43c5a23`, called directly, no contract):
1. a fresh EOA holding zero STEAD calls `0xf9FF…` with selector `0x16fb27ce` + `abi.encode(1, 1, 1)`;
2. the Farm transfers its entire **135,000.000000 STEAD** balance to the caller;
3. net **135,000 STEAD (≈ $14.5K)**.

**Loss: ~$14.5K (135,000 STEAD).** Bug class: **missing access control on a token-transferring function (broken authorization)**.

| Field | Value |
|---|---|
| Date | 2025-06-29 (block **352,509,408**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | Stead Farm proxy `0xf9FF933f51bA180a474634440a406c95DfB27596` (impl `0xca9d57Cd…`, v0.8.20) |
| Drained asset | STEAD `0x42F4e5Fcd12D59e879dbcB908c76032a4fb0303b` (6 dec) |
| Attacker | EOA `0x5fb0b858…5a23` (direct call) |
| Attack tx | `0x32dbfce2253002498cd41a2d79e249250f92673bc3de652f3919591ee26e8001` |
| Loss | **135,000 STEAD (~$14.5K)** |
| Bug class | Unguarded `0x16fb27ce` sweep |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-Stead_exp/Stead_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Stead_exp" (rewrite)

Call `0x16fb27ce` on Farm → `transfer(msg.sender, balanceOf(this))` → 135,000 STEAD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-Stead_exp` forks Arbitrum One at block **352,509,408**:

- PoC: **+135,000.000000 STEAD (~$14.5K)** (tx `0x32dbfce2…e8001`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
