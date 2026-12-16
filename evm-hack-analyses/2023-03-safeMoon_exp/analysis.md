# 2023-03 — SafeMoon: the token exposes an unprotected `burn(from, amount)` — anyone can burn the SafeSwap pair's own SFM balance, `sync()` the collapsed reserve, and swap for the entire 27,463.85 WBNB side (≈$8.9M)

**Incident summary:** **SafeMoon (SFM)** — proxy `0x42981d0bfbAf196529376EE702F2a9Eb9092fcB5`, implementation `0x8e7877FE58bc2A979692862DF9E84E1BF7EC94Ae` — shipped a public **`burn(address from, uint256 amount)`** with **no access control**, letting any caller destroy SFM held by any address **including the SFM/WBNB SafeSwap pair**. Burning the pair's SFM collapses its token reserve; after `sync()` the pair's WBNB reserve is priced against a dust SFM balance, and the attacker swaps for the whole WBNB side.

Attack (BSC, Mar 2023): the attacker calls `burn(pair, pairBalance)` (or burns the pair's SFM via the public function), calls `pair.sync()` so the pair accepts the new collapsed SFM reserve, then swaps miniscule SFM for the **entire WBNB side of the SFM/WBNB SafeSwap pair — 27,463.848 WBNB (≈ $8.9M at the time)**, as asserted by the PoC.

**Loss: 27,463.848 WBNB (≈$8.9M) — the entire WBNB side of the SFM/WBNB pair.** Bug class: **missing access control on `burn(from, amount)` — a public burn primitive applied to the AMM pair's balance breaks `x·y = k` after `sync()`**.

| Field | Value |
|---|---|
| Date | Mar 2023 |
| Chain / block | BSC |
| Vulnerable contract | SafeMoon proxy `0x42981d0bfbAf196529376EE702F2a9Eb9092fcB5` (impl `0x8e7877FE58bc2A979692862DF9E84E1BF7EC94Ae`) — public `burn(from, amount)` |
| Victim pool | SFM/WBNB SafeSwap pair |
| Loss | **27,463.848 WBNB (≈$8.9M)** |
| Bug class | Missing access control on `burn(from, amount)` → burn pair balance + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *safeMoon_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "safeMoon_exp" (rewrite)

SafeMoon's public `burn(from, amount)` has no access control. Calling it with `from = SFM/WBNB pair` burns the pair's SFM balance; `pair.sync()` commits the reduced reserve; the attacker then swaps the remaining SFM for **27,463.848 WBNB**, the entire WBNB side (≈$8.9M).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-safeMoon_exp` forks BSC (Mar 2023):

- PoC: `burn(pair, balance)` → `sync()` → swap → **27,463.848 WBNB** (≈$8.9M).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
