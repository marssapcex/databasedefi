# 2023-06 — Bunny Protocol (BUNN): reflection `deliver(990e9)` shrinks `_rTotal` so the pair's computed `balanceOf` jumps with no transfer — PancakePair's swap measures input as `balanceOf(pair) − reserve`, so zero-deposit `swap(44 WBNB out, 1e12 BUNN out)` passes the `k` check: 52 WBNB drained

**Incident summary:** **`BunnyProtocol`** (`0xc54AAecF5fA1b6c007d019a9d14dFb4a77CC3039`, Solidity v0.6.12, optimizer off) is an RFI/SafeMoon reflection token: `balanceOf(account) = _rOwned[account] / rate`, `rate = _rTotal / _tTotal` (`_tTotal = 10000000000000`, 0 decimals; `_rTotal = MAX − (MAX % _tTotal)`). Its **public `deliver(tAmount)`** (lines 550-557) subtracts the caller's `_rOwned` and the same from global `_rTotal`; since `rate` falls, `balanceOf` **rises for every other holder proportionally**, with no `Transfer` event and no token moving. The PancakeSwap V2 pair (`0xb4B84375Ae9bb94d19F416D3db553827Be349520`) is just another holder — and `PancakePair.swap()` measures the caller's input as `balanceOf(pair) − reserve` *after* the callback, so the reflection inflation is **miscounted as the attacker's BUNN deposit**, satisfying `balance0Adjusted · balance1Adjusted ≥ reserve0 · reserve1 · 1000²` though the attacker deposited **zero**.

Attack (BSC, block **29,304,627**, 22 June 2023, tx `0x24a68d2a4bbb02f398d3601acfd87b09f543d935fc24862c314aaf64c295acdb`; analysis credit: @DecurityHQ):
1. `pair.swap(44 WBNB out, 1e12 BUNN out, attacker, data)` — pulls 44 WBNB + a sliver of BUNN out;
2. inside the mandatory `pancakeCall` callback, calls **`BUNN.deliver(990e9)`**, inflating the pair's BUNN `balanceOf` so the post-callback balance delta covers the "in" amount — the `k` check passes;
3. a second flash-swap completes the drain: **52.000 WBNB** received by the attacker in total.

**Loss: 52 WBNB (~$12–13K).** Bug class: **reflection-token (`balanceOf` not backed by real transfers) breaking the AMM constant-product invariant; spoofed swap input via deflationary supply change**.

| Field | Value |
|---|---|
| Date | June 22, 2023 (fork block **29,304,627**) |
| Chain / block | BSC |
| Vulnerable contract | `BunnyProtocol` `0xc54AAecF5fA1b6c007d019a9d14dFb4a77CC3039` (v0.6.12) |
| Victim pool | BUNN/WBNB pair `0xb4B84375Ae9bb94d19F416D3db553827Be349520` (v0.5.16) |
| Quote token | WBNB `0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c` |
| Attack tx | `0x24a68d2a4bbb02f398d3601acfd87b09f543d935fc24862c314aaf64c295acdb` |
| Loss | **52 WBNB** |
| Bug class | `deliver()` reflection inflation spoofs AMM `k`-check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BUNN_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (analysis: @DecurityHQ)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BUNN_exp" (rewrite)

`deliver()` raises the pair's computed BUNN balance. Two flash-swaps with `deliver(990e9)` in the `pancakeCall` callback satisfy `k` without any deposit; **52 WBNB** drained.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-BUNN_exp` forks BSC at block **29,304,627**:

- PoC: `swap(44 WBNB, 1e12 BUNN)` → callback `deliver(990e9)` → second swap → **52.000 WBNB** (tx `0x24a68d2a…acdb`).
- Registry notes: BUNN v0.6.12 opt off; classes `vuln/oracle/price-manipulation · vuln/reentrancy/single-function · vuln/logic/state-update`.
