# 2025-01 — 98Token `Main` (BSC): the router wrapper `swapTokensForTokens(path, tokenAmount, tokenOutMin, to)` is **`public`**, with caller-controlled path/amount/recipient, spending the **contract's own balance** via a pre-approved `type(uint256).max` PancakeRouter allowance — call it with `to = attacker` on the contract's whole 98# inventory: 27,995.39 USDT

**Incident summary:** **`Main`** (`0xB040D88e61EA79a1289507d56938a6AD9955349C`, BSC, Solidity v0.8.25, optimizer 1 run) is a "car-racing / guild" GameFi app whose reward token is **98#** (`0xc0dDfD66420ccd3a337A17dD5D94eb54ab87523F`). In its constructor it **pre-approves PancakeRouter `0x10ED43C718714eb63d5aA57B78B54704E256024E` for `type(uint256).max`** on USDT and 98# (Main_extracted.sol:120-121) and keeps a huge inventory of 98# (≈97.56 billion at the fork) to pay rewards (`sendToken`, 265-274). Its router wrapper **`swapTokensForTokens(path, tokenAmount, tokenOutMin, to)`** (41-49) is declared **`public`** and takes a **caller-controlled swap path, amount and recipient**, executing `swapExactTokensForTokensSupportingFeeOnTransferTokens` on the **contract's** balance (the router pulls from `msg.sender` = `Main` via its standing max approval). Internally it is only ever called with `to = burnAddr` (184) — but being public and unguarded, anyone can call it directly (missing access control: internal helper exposed as `public`).

Attack (BSC, block **45,462,898** (fork **45,462,897**), **2025-01-04** ~05:50 UTC, tx `0x61da5b502a62d7e9038d73e31ceb3935050430a7f9b7e29b9b3200db3095f91d`, reported by TenArmor):
1. calls `swapTokensForTokens([98#, USDT], Token.balanceOf(swapContract), 0, attacker)` — selling the contract's entire **97,555,900,794.95 98#** with **no slippage floor** (`tokenOutMin = 0`), sending USDT to the attacker;
2. USDT/98# PancakeSwap V2 pair `0xa0ad4B45dc432e950f9e62AAA46995CE40ef4a11` pays out **27,995.39 USDT (~$28K)**.

**Loss: ~$28K (27,995.39 USDT).** Bug class: **missing access control — internal helper exposed as `public`**.

| Field | Value |
|---|---|
| Date | 2025-01-04 (block **45,462,898**) |
| Chain / block | BSC |
| Vulnerable contract | `Main` (98#) `0xB040D88e61EA79a1289507d56938a6AD9955349C` (v0.8.25) |
| Drained asset | 97,555,900,794.95 98# `0xc0dDfD66420ccd3a337A17dD5D94eb54ab87523F` |
| Victim pool | USDT/98# pair `0xa0ad4B45dc432e950f9e62AAA46995CE40ef4a11` |
| Router | PancakeRouter `0x10ED43C7…6024E` |
| Attack tx | `0x61da5b502a62d7e9038d73e31ceb3935050430a7f9b7e29b9b3200db3095f91d` |
| Loss | **27,995.39 USDT** |
| Bug class | Public `swapTokensForTokens` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *98Token_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "98Token_exp" (rewrite)

Call the public wrapper with the contract's full 98# balance and `to=attacker`, amountOutMin=0 → USDT out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-98Token_exp` forks BSC at block **45,462,897**:

- PoC: 97,555,900,794.95 98# swapped → **+27,995.39 USDT** (tx `0x61da5b50…f91d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage`.
