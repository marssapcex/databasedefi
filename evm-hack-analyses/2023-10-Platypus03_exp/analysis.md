# 2023-10 — Platypus Finance (PoolSAvax): when an asset is under-covered (`r < 1`), `_withdrawFrom` caps the payout at available `cash` **but still burns the full `liabilityToBurn`** — draining cash to 0 while liability also shrinks jumps the coverage ratio to an attacker-chosen value, corrupting the slippage curve: 23,563.75 WAVAX + 20,873.79 sAVAX (~$2.0M)

**Incident summary:** Platypus `PoolSAvax` (proxy `0xe5c84C7630A505B6adF69B5594d0Ff7fEDd5F447`, Solidity 0.8.9) is a single-pool stableswap where each token has an `Asset` tracking **`cash`** and **`liability`**, and swap prices are driven by coverage `r = cash / liability` through a steep slippage curve (`Core._slippage` lines 59-90). The bug is in `_withdraw`/`_withdrawFrom` (PoolSAvax.sol:556-623): when an asset lacks enough `cash` (`enoughCash = false`), the withdrawn `amount` is **capped at `asset.cash()`** with `fee = 0`, but `asset.removeLiability(liabilityToBurn)` still burns the **full** proportional liability. Because `liability` shrinks while `cash` is driven to 0, the coverage ratio jumps from below 1 to an attacker-controlled value; the attacker then re-injects `cash` via a swap, lifting coverage well above 1, and the distorted curve quotes far more sAVAX out for WAVAX in than it should.

Attack (Avalanche C-Chain, fork **36,346,397**, **12 October 2023**, tx `0x4425f757715e23d392cda666bc0492d9e5d5848ff89851a1821eab5ed12bb867` (one of several); attacker EOA `0x0cd4fD0Eecd2c5aD24De7f17Ae35F9DB6Ac51EE7`, contract `0x44e251786a699518D6273eA1e027CEC27b49D3bd`; sAVAX Pool, `LP_AVAX` `0xC73eeD44…79939`, `LP_sAVAX` `0xA2A7EE49…1789`): withdraw-while-insolvent to manipulate coverage, then swap on the corrupted curve → net **23,563.75 WAVAX + 20,873.79 sAVAX ≈ 46,722 AVAX-equivalent (~$2.0M)**.

**Loss: ~$2.0M.** Bug class: **broken AMM invariant — withdrawal allowed while an asset is under-covered, letting `liability` burn faster than `cash`, inflating surviving coverage and corrupting the swap price curve**.

| Field | Value |
|---|---|
| Date | October 12, 2023 (fork **36,346,397**) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | `PoolSAvax` `0xe5c84C7630A505B6adF69B5594d0Ff7fEDd5F447` (v0.8.9) |
| Victim assets | `LP_AVAX` `0xC73eeD44…79939`, `LP_sAVAX` `0xA2A7EE49…1789` |
| Attacker | EOA `0x0cd4fD0E…1EE7` / contract `0x44e25178…D3bd` |
| Attack tx | `0x4425f757715e23d392cda666bc0492d9e5d5848ff89851a1821eab5ed12bb867` |
| Loss | **23,563.75 WAVAX + 20,873.79 sAVAX (~$2.0M)** |
| Bug class | Withdraw-while-insolvent coverage manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Platypus03_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Platypus03_exp" (rewrite)

Under-covered withdraw caps cash payout but burns full liability → coverage jumps → swap corrupted curve → **~46,722 AVAX-equivalent**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-Platypus03_exp` forks Avalanche at block **36,346,397**:

- PoC: **23,563.75 WAVAX + 20,873.79 sAVAX** (tx `0x4425f757…b867`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
