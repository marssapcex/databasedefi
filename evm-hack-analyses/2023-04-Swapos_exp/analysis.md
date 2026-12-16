# 2023-04 — Swapos V2 Pair: `swap()` scales adjusted balances by `10000` each side (LHS 1e8) but the invariant RHS by `1000^2` (1e6) — a 100× too-loose `k` check lets 10 wei of WETH buy ~142,658 SWP, 97.94% of the pool's SWP reserve

**Incident summary:** **`SwaposV2Pair`** (`0x8ce2F9286F50FbE2464BFd881FAb8eFFc8Dc584f`, Solidity **v0.5.16**, optimizer **off**) is a near-verbatim Uniswap-V2-style AMM pair holding SWP (`0x09176F68003c06F190ECdF40890E3324a9589557`, token0) and WETH (`0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2`, token1); reserve0 = **145,658.161145 SWP**, reserve1 = **133.38651226 WETH**. Its `swap()` implements the constant-product check with the **wrong scaling factors**:

```
balance0Adjusted = balance0.mul(10000).sub(amount0In.mul(10));
balance1Adjusted = balance1.mul(10000).sub(amount1In.mul(10));
require(balance0Adjusted.mul(balance1Adjusted) >= reserve0.mul(reserve1).mul(1000**2), 'SwaposV2: K');
```

The adjusted balances are scaled by **10,000** each (LHS by **1e8**), while the invariant RHS is `reserve0 * reserve1 * 1000^2` (scaled **1e6**). In real Uniswap V2 both sides are scaled 1000/1000² (LHS 1e6, RHS 1e6). Swapos' mismatch makes the LHS ~**100× larger**, so the check passes for far larger outputs than `x·y = k` allows: sending **10 wei of WETH** should buy 10,887 wei of SWP under correct math, but under the broken check buys up to ≈**144,201 SWP**.

Attack (Ethereum mainnet, block **17,057,419**, **April 16, 2023**; attacker contract `0x2df07c054138bf29348f35a12a22550230bd1405`, referenced in the PoC header): donate 10 wei WETH, then call `swap` with `amount0Out = 142,658.16 SWP` — draining **142,658.161145 SWP (97.94% of the pair's SWP reserve)** for 10 wei of WETH. Beosin/CertiK reported it as a k-value computation error; on-chain USD impact was not recorded in the trace.

**Loss: 142,658.161145 SWP (97.94% of the pair's SWP reserve) for 10 wei WETH.** Bug class: **broken AMM constant-product invariant — a `k`-value arithmetic error in `swap()` (100×-too-loose fee scaling)**.

| Field | Value |
|---|---|
| Date | April 16, 2023 (block **17,057,419**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SwaposV2Pair` `0x8ce2F9286F50FbE2464BFd881FAb8eFFc8Dc584f` (v0.5.16, opt off) |
| Victim pool | SWP/WETH pair (reserve0 145,658.16 SWP / reserve1 133.39 WETH) |
| Attacker contract | `0x2df07c054138bf29348f35a12a22550230bd1405` |
| Loss | **142,658.16 SWP (97.94%)** |
| Bug class | Broken `k` invariant in `swap()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Swapos_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Swapos_exp" (rewrite)

`swap()` compares `(bal0·10000 − in0·10)(bal1·10000 − in1·10)` against `res0·res1·1000²`, a 100× scale mismatch. 10 wei WETH in → `swap` out **142,658.16 SWP**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Swapos_exp` forks Ethereum at block **17,057,419**:

- PoC: 10 wei WETH donated → `swap(142,658.16 SWP)` → **97.94% of reserve0**.
- Registry notes: Pair v0.5.16 optimizer off; classes `vuln/arithmetic/precision-loss · vuln/arithmetic/decimal-mismatch`.
