# 2023-09 — HCT (CoinToken): `burn()` subtracts a **token-space** `_value` from the **reflection-space** `_rOwned` and from `_tTotal` while leaving `_rTotal` untouched — `rate = _rTotal/_tTotal` rises and every other holder (including the Pancake pair) silently deflates; drive the pool's visible HCT balance down then sell: +31.05 WBNB

**Incident summary:** **`CoinToken` (HCT)** (`0x0FDfcfc398Ccc90124a0a41d920d6e2d0bD8CcF5`, Solidity v0.8.3, opt 200) is a SafeMoon-style **reflection token**: each account's balance is a reflected amount `_rOwned[account]` and the visible balance is `_rOwned / rate` where `rate = _rTotal / _tTotal` (lines 634-638, 848-851). Its public **`burn(uint256 _value)`** (669-671) calls an internal `_burn` (683-688) that is mis-implemented for a reflection token: it requires `_value <= _rOwned[_who]` (comparing a token amount to a reflected balance), subtracts `_value` from `_rOwned[_who]`, and subtracts the **same** `_value` from `_tTotal` — while **`_rTotal` is never touched**. Reducing `_tTotal` raises `rate`, and because every other holder's visible balance is `_rOwned / rate`, a larger rate silently **deflates everyone else's balance** — including the AMM pair's.

Attack (BSC, fork at block **31,528,197** (`31,528,198 − 1`), September 2023, tx `0x84bd77f25cc0db493c339a187c920f104a69f89053ab2deabb93c35220e6dfc0`; attacker EOA `0xc892d5576c65e5b0db194c1a28aa758a43bb42a5`, contract `0xd7a2fc756e1053b152f90990129f94c573e006fd`; HCT/WBNB pair `0xdbE783014Cb0662c629439FBBBa47e84f1B6F2eD`; DODO DPPOracle flash 2,200 WBNB):
1. flash-borrows 2,200 WBNB from DODO DPPOracle;
2. manipulates `rate` via `burn()` mixing r-space and t-space, deflating the pair's visible HCT balance;
3. sells into the now-mispriced pool → **+31.050 WBNB (~$8.6K)**.

**Loss: ~$8.6K (31.05 WBNB).** Bug class: **reflection-token accounting flaw — `burn()` mixes r-space and t-space, deflating other holders' balances; AMM price manipulation**.

| Field | Value |
|---|---|
| Date | September 2023 (fork at **31,528,197**) |
| Chain / block | BSC |
| Vulnerable contract | `CoinToken` (HCT) `0x0FDfcfc398Ccc90124a0a41d920d6e2d0bD8CcF5` (v0.8.3, opt 200) |
| Victim pool | HCT/WBNB pair `0xdbE783014Cb0662c629439FBBBa47e84f1B6F2eD` |
| Attacker | EOA `0xc892d557…42a5` / contract `0xd7a2fc75…06fd` |
| Flash-loan source | DODO DPPOracle `0xFeAFe253…d681` (2,200 WBNB) |
| Attack tx | `0x84bd77f25cc0db493c339a187c920f104a69f89053ab2deabb93c35220e6dfc0` |
| Loss | **+31.05 WBNB (~$8.6K)** |
| Bug class | r-space/t-space mix in `burn()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HCT_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HCT_exp" (rewrite)

`burn()` raises `rate` via `_tTotal` decrease → pair's visible balance deflates → sell → **+31.05 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-HCT_exp` forks BSC at block **31,528,197**:

- PoC: DODO 2,200 WBNB flash; **+31.050 WBNB** (tx `0x84bd77f2…dfc0`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/slippage · vuln/oracle/price-manipulation`.
