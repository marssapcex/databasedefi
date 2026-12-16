# 2024-01 — LQDX `LiquidXv2Zap`: `deposit(address account, …)` pulls funds via `safeTransferFrom(account, this, amount[0])` and **never checks `account == msg.sender`** — anyone can spend any address's outstanding Zap approval with an attacker-chosen amount: force-spend a victim's 10 WETH approval in the PoC; live incident swept all outstanding approvals

**Incident summary:** **`LiquidXv2Zap`** (`0x364f17A23AE4350319b7491224d10dF5796190bC`, Solidity v0.8.19, opt 200) is a "zap-in" helper for the LiquidX V2 DEX: a user approves the Zap, calls `deposit`, and it pulls the token, swaps roughly half into the paired token via `_depositSwap` (lines 513-545), adds liquidity (line 425), refunds leftover reserve and hands over the LP (427-432). But `deposit(address account, address token, …)` pulls funds **from that `account`** — `IERC20(token).safeTransferFrom(account, address(this), amount[0])` (contracts_LiquidXv2Zap.sol:397-440) — with **no check that `account == msg.sender`** and a fully attacker-controlled `amount[0]`.

Attack (Ethereum mainnet, fork at **19,165,893**, ~Jan 2024; SlowMist alert `x.com/SlowMist_Team/status/1744972012865671452`; LQDX `0x872952d3c1Caf944852c5ADDa65633F1Ef218A26`; WETH/LQDX pair `0x1884C3D0ac1A3ACF0698b2a19866cee4cE27c31A`):
1. any third party calls `deposit(victim, WETH, …)` with `amount[0]` = the victim's outstanding allowance;
2. the Zap transfers the victim's tokens, swaps and zaps them into LP — the LP goes back to the victim, but the victim never authorized the tx or timing, and the forced swap exposes them to sandwich/MEV;
3. the PoC drains a victim's **10 WETH** approval; live incident swept all outstanding approvals — **class: approval drain**.

**Loss: all approved balances at risk (10 WETH in PoC).** Bug class: **missing `account == msg.sender` check → arbitrary spending of third-party ERC-20 approvals (broken access control on a "deposit-for" function)**.

| Field | Value |
|---|---|
| Date | ~Jan 2024 (fork at **19,165,893**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `LiquidXv2Zap` `0x364f17A23AE4350319b7491224d10dF5796190bC` (v0.8.19, opt 200) |
| Victim pool | WETH/LQDX pair `0x1884C3D0ac1A3ACF0698b2a19866cee4cE27c31A` |
| Token | LQDX `0x872952d3c1Caf944852c5ADDa65633F1Ef218A26` |
| Attacker | any address (no authorization) |
| Disclosure | SlowMist alert (Twitter) |
| Loss | **approval-drain; 10 WETH PoC** |
| Bug class | Missing `account == msg.sender` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LQDX_alert_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (SlowMist alert)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LQDX_alert_exp" (rewrite)

`deposit(victim, …)` → `safeTransferFrom(victim, …)` with no caller check → spend approvals.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-LQDX_alert_exp` forks Ethereum at block **19,165,893**:

- PoC: drains a victim's 10 WETH approval; any address works.
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
