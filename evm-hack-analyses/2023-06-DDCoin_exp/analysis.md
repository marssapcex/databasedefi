# 2023-06 — DDCoin Marketplace: `sellItem()` both `approve`s the seller for the full amount **and** transfers 99.5% of it — the leftover allowance lets the seller `transferFrom` the escrow for a second copy: ~199.5% out per order; looped 100× over existing buy-orders, +126,409.24 BUSDT (~$300K)

**Incident summary:** **`Marketplace`** (`0xb3a636ac4c271e6CD962caD98Eae9Cf71f5A49c8`, Solidity v0.8.19, optimizer 200 runs) is an OTC order book brokering BUSDT and the DD token (`0x50ab0D88045F540b8B79C8A7Dc25790dB493BBC5`; DD/BUSDT pair `0x976cfB9e0447D86f1e4c835c66062CAe113AF404`). Buyers `listItem(_amount, invite)` deposit BUSDT into escrow. Then **`sellItem()`** pays the seller in two non-exclusive pieces: `usdt.approve(msg.sender, _amount)` (A — a standing allowance for the FULL amount) **and** `usdt.transfer(msg.sender, _amount * (1000−charge)/1000)` (B — 99.5%) (lines 352-353). Step B already pays; step A leaves `allowance(Marketplace → seller) = _amount` unconsumed, so the seller simply calls **`BUSDT.transferFrom(Marketplace, seller, _amount)`** and takes a *second* copy — **~199.5% of the order value** for a few dollars of DD.

Attack (BSC, fork block **28,714,107**, ~1 June 2023, tx `0xd92bf51b9bf464420e1261cfcd8b291ee05d5fbffbfbb316ec95131779f80809`; attacker EOA `0x0a3fee894eb8fcb6f84460d5828d71be50612762`, contract `0x105e9b0266ae0ae670b7fe9af08cf32049f0dd21`): stacks five DODO `flashLoan`s for ~2.55M BUSDT working capital, loops `sellItem` + `transferFrom` over **100 pre-existing buy-orders**, repays the loans, keeps **+126,409.24 BUSDT** — all in one transaction (≈2,549,459.02 total touched, ≈+193.09 net per order).

**Loss: ~$300K reported; this reproduction nets +126,409.24 BUSDT.** Bug class: **broken accounting — contract approves the seller for the full sale amount and then transfers it too, so an external `transferFrom` lets the seller pull the same money twice**.

| Field | Value |
|---|---|
| Date | ~2023-06-01 (fork block **28,714,107**) |
| Chain / block | BSC |
| Vulnerable contract | `Marketplace` `0xb3a636ac4c271e6CD962caD98Eae9Cf71f5A49c8` (v0.8.19) — `sellItem()` |
| Escrow token | BUSDT `0x55d398326f99059fF775485246999027B3197955` |
| DD token / pair | DD `0x50ab0D88…BBC5`; DD/BUSDT pair `0x976cfB9e0447D86f1e4c835c66062CAe113AF404` |
| Attacker | EOA `0x0a3fee89…2762` / contract `0x105e9b02…dd21` |
| Attack tx | `0xd92bf51b9bf464420e1261cfcd8b291ee05d5fbffbfbb316ec95131779f80809` |
| Loss | **+126,409.24 BUSDT (~$300K)** |
| Bug class | `approve` + `transfer` double-pay in `sellItem()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DDCoin_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DDCoin_exp" (rewrite)

`sellItem` approves `_amount` AND transfers 99.5%. Seller then `transferFrom`s the full `_amount` again — 199.5% payout per order. Five DODO flash loans, 100 orders, same tx → **+126,409.24 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-DDCoin_exp` forks BSC at block **28,714,107**:

- PoC: 5 DODO flash loans → 100× `sellItem` + `transferFrom` → **+126,409.24 BUSDT** (tx `0xd92bf51b…0809`).
- Registry notes: v0.8.19 opt 200; classes `vuln/logic/missing-allowance · vuln/logic/state-update · vuln/access-control/missing-auth`.
