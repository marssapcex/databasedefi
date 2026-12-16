# 2022-11 — Polynomial Protocol `PolynomialZap`: `swapTarget.call{value: msgValue}(swapData)` is fully attacker-controlled, so the Zap `transferFrom`s the USDC its users had approved — 209.17 USDC across five wallets

**Incident summary:** **`PolynomialZap.swapAndDeposit()`** (Optimism; two deployments, `0xDEEB242E045e5827Edf526399bd13E7fFEba4281` and `0xB162f01C5BDA7a68292410aaA059E7Ce28D77c82`, Solidity v0.8.9, optimizer 10,000 runs) is a "zap" helper meant to take a user's token, route it through an arbitrary DEX aggregator, and deposit the proceeds into a Polynomial vault. To do the swap it makes a **fully attacker-controlled low-level call**: `(bool success, ) = swapTarget.call{value: msgValue}(swapData);` — both `swapTarget` and `swapData` are caller-supplied with **zero validation**. The Zap therefore acts as a **confused deputy**: it executes *any* call the attacker wants, using the Zap contract's own identity as `msg.sender`. Because users had previously `approve()`d the Zap to spend their USDC (the prerequisite for zapping), the attacker sets `swapTarget = USDC` (Optimism USDC `0x7F5c764cBc14f9669B88837ca1490cCa17c31607`) and `swapData = transferFrom(victim, attacker, allowance)` — the Zap dutifully calls `USDC.transferFrom(victim → attacker)`; the allowance was granted **to the Zap**, so it succeeds. The ETH-token branch (`token == ETH`) lets the attacker skip paying anything in: with `amount == 0` there is no inbound transfer and `msgValue == 0`, so the dangerous call is reached with no capital at risk.

Registry: Optimism, fork block **39,343,642** (PoC), Nov–Dec 2022; tx `0x9f34ae044cbbf3f1603769dcd90163add48348dde7e1dda41817991935ebfa2f`; attacker EOA `0xcf8396010fb7e651f85a439dd7ebc0c8ab56b3f3`, contract `0xf682e302f16c9509ffa133029ccf6de55f4e29a8`. **Loss: ~$1.4K — 209.167120 USDC swept from 5 users who had approved the Zap.** Bug class: **arbitrary external call (`swapTarget`/`swapData` injection) → unauthorized `transferFrom` of pre-approved allowances**.

| Field | Value |
|---|---|
| Date | Nov–Dec 2022 (PoC fork block **39,343,642**) |
| Chain / block | Optimism |
| Vulnerable contract | `PolynomialZap` `0xDEEB242E045e5827Edf526399bd13E7fFEba4281` and `0xB162f01C5BDA7a68292410aaA059E7Ce28D77c82` (v0.8.9, optimizer 10,000) |
| Victims | 5 EOAs that had granted USDC allowance to the Zap |
| Stolen token | USDC on Optimism `0x7F5c764cBc14f9669B88837ca1490cCa17c31607` |
| Attacker | EOA `0xcf8396010fb7e651f85a439dd7ebc0c8ab56b3f3`; contract `0xf682e302f16c9509ffa133029ccf6de55f4e29a8` |
| Attack tx | `0x9f34ae044cbbf3f1603769dcd90163add48348dde7e1dda41817991935ebfa2f` |
| Loss | **~$1.4K — 209.167120 USDC** (5 users) |
| Bug class | Arbitrary external call (`swapTarget`/`swapData` injection) → unauthorized `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Polynomial_exp* reproduction, 2022-11/12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Polynomial_exp" (rewrite)

`PolynomialZap.swapAndDeposit()` makes a **fully attacker-controlled low-level call** — `swapTarget.call{value: msgValue}(swapData)` — where both `swapTarget` and `swapData` are caller-supplied with zero validation. The Zap acts as a confused deputy, executing any call with its own `msg.sender` identity. Users had approved the Zap to spend their USDC, so the attacker sets `swapTarget = USDC` and `swapData = transferFrom(victim, attacker, allowance)` and the Zap calls `USDC.transferFrom(victim → attacker)`. Repeating over every user with an outstanding allowance drained **209.17 USDC** across five victims in a single transaction. The ETH branch (`token == ETH`, `amount == 0`) lets the attacker reach the dangerous call with no capital at risk.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-Polynomial_exp` forks Optimism at block **39,343,642**:

- PoC: `swapAndDeposit` with `swapTarget = USDC` and `transferFrom(victim, attacker, allowance)` for 5 approved wallets → **209.167120 USDC** (tx `0x9f34ae04…a2f`).
- Registry notes: Solidity v0.8.9 optimizer 10,000 runs; bug class "arbitrary external call (`swapTarget`/`swapData` injection) → unauthorized `transferFrom` of pre-approved allowances".
