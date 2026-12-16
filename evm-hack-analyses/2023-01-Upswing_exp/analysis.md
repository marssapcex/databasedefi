# 2023-01 — Upswing (UPS): `transfer(lp, balance)` + `skim` farms `sellPressure` for free, then a 0-amount self-transfer calls `releasePressure()` which `_burn`s the pressure out of the pair and `sync()`s — UPS reserve 2.735e23 → 7.327e21 with WETH untouched (~22 ETH in the live attack)

**Incident summary:** **`UpSwing`** (`0x35a254223960c18B69C0526c46B013D022E93902`, Solidity v0.6.0+commit.26b70077, optimizer disabled, 200 runs) is an ERC20 with a "reflexive" deflation mechanic: every UPS transfer whose recipient is the Uniswap-V2 pair (`UNIv2` = `0x0e823a8569CF12C1e7C216d3B8aef64A7fC5FB34`) bumps the sender's `txCount` and adds a slice to the sender's **`sellPressure`** ledger. The pressure is later redeemed by `releasePressure(addr)`, which **burns `myPressure(addr)` UPS from the pair's balance** (`_burn(UNIv2, amount)`) and calls **`IUNIv2(UNIv2).sync()`** — forcing the pair to accept the reduced UPS balance as its new `reserve0` with **no WETH leaving to compensate** (`k` collapses). `releasePressure` is reachable by anyone, any number of times, with no value at stake, through a **self-transfer of amount 0**: `_transfer` checks `if (sender == recipient && amount == 0)` and calls `releasePressure(sender)`.

Attack (Ethereum mainnet, block **16,433,821** / PoC forks 16,433,820, Jan 2023, tx `0x4b3df6e9c68ae482c71a02832f7f599ff58ff877ec05fed0abd95b31d2d7d912`; attacker EOA `0xceed34f03a3e607cc04c2d0441c7386b190d7cf4`, contract `0x762d2a9f065304d42289f3f13cc8ea23226d3b8c`):
1. **farms `sellPressure` for free**: `transfer(lp, balance)` pushes UPS into the pair, `lp.skim(self)` immediately pulls it back via `skim` — but the recipient of the first leg was `UNIv2`, so the attacker accrues pressure without keeping UPS in the pool; 8 iterations take `sellPressure[self]` from 0 to **~6.69e22**;
2. self-transfers 0 → `releasePressure` fires → `_burn(UNIv2, 6.69e22)` + `sync()` — the pair's UPS reserve drops **2.735e23 → 7.327e21** while WETH is untouched: UPS is now scarce relative to WETH;
3. sells a small UPS amount back into the skewed pool, draining WETH; repays and nets **~0.322 WETH** in the scaled PoC (1 WETH start) — the live mainnet attack with real capital extracted **~22 ETH**.

**Loss: ~22 ETH in the live mainnet attack; PoC nets +0.322242954213069242 WETH on a 1 WETH sample.** Bug class: **token with stateful holder-keyed "sell pressure" accounting that, on a permissionless self-transfer of amount 0, burns the holder's accumulated pressure directly out of the live AMM pair (`_burn(UNIv2, …)` + `pair.sync()`), un-compensated → breaks `x·y = k`**.

| Field | Value |
|---|---|
| Date | Jan 2023 (block **16,433,821**; PoC fork 16,433,820) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `UpSwing` `0x35a254223960c18B69C0526c46B013D022E93902` (v0.6.0, opt off, 200) — `releasePressure()` |
| Victim pool | UPS/WETH pair `0x0e823a8569CF12C1e7C216d3B8aef64A7fC5FB34` |
| Attacker EOA | `0xceed34f03a3e607cc04c2d0441c7386b190d7cf4` |
| Attacker contract | `0x762d2a9f065304d42289f3f13cc8ea23226d3b8c` |
| Attack tx | `0x4b3df6e9c68ae482c71a02832f7f599ff58ff877ec05fed0abd95b31d2d7d912` |
| Loss | **~22 ETH live; PoC +0.322242954213069242 WETH** |
| Bug class | Burn-from-pair + `sync()` via `releasePressure`, triggered by 0-value self-transfer |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Upswing_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Upswing_exp" (rewrite)

UPS tracks per-holder `sellPressure` whenever a transfer's recipient is the pair. `releasePressure(addr)` burns that pressure's worth of UPS from the pair and calls `sync()` with no WETH compensation; anyone can trigger it via a 0-amount self-transfer. Eight `transfer(lp, balance)` + `lp.skim(self)` loops take the attacker's pressure to ~6.69e22; `releasePressure` cuts the pair's UPS reserve from 2.735e23 to 7.327e21 at the unchanged WETH level. Selling back nets **0.322242954213069242 WETH** in the scaled PoC (≈22 ETH live).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-Upswing_exp` forks Ethereum at block **16,433,820**:

- PoC: 8× (`transfer(pair, balance)` + `skim`) → sellPressure 6.69e22 → 0-value self-transfer → `releasePressure` → `_burn(pair, 6.69e22)` + `sync()` → UPS reserve 2.735e23 → 7.327e21 → sell → **+0.322242954213069242 WETH** (tx `0x4b3df6e9…d912`).
- Registry notes: UpSwing v0.6.0 optimizer off 200; classes `vuln/defi/slippage · vuln/logic/state-update`.
