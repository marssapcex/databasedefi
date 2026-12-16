# 2024-07 — Unverified MEV helper `0x452E25…` (ETH): its `uniswapV3SwapCallback` performs **no `msg.sender` pool check** — it decodes `(bool, address token)` from `data`, picks a delta as amount, and calls `token.transfer(msg.sender, amount)`: call it directly with `token = WETH`, `amount = 27.349e18`: 27.349 WETH (~$90.3K)

**Incident summary:** `0x452E253EeB3Bb16e40337D647c01b6c910Aa84B3` (Ethereum mainnet, **unverified**) is almost certainly a private MEV/arbitrage helper that performs Uniswap V3 swaps and therefore implements `uniswapV3SwapCallback(int256 amount0Delta, int256 amount1Delta, bytes data)` (selector `0xfa461e33`). A correct V3 callback must **verify that `msg.sender` is the genuine Uniswap V3 pool** (canonical pattern: recompute the pool from factory + encoded pool key and `require(msg.sender == computedPool)`). **This contract performs no such check**: its callback simply (1) decodes `bytes data` into `(bool, address token)`, (2) picks one of the two `int*Delta` arguments as the amount, and (3) calls `token.transfer(msg.sender, amount)`. Anyone can call it with fully attacker-controlled arguments: `token = WETH`, `amount = 27.349e18` — and the contract dutifully sends its own WETH to the caller. No AMM, no flash loan, no price manipulation — pure missing authorization on a callback only ever supposed to be invoked by a Uniswap pool mid-swap (CWE-862).

Attack (Ethereum mainnet, block **20,223,095**, fork pinned at **20,223,094**, **2024-07-03** 02:47:23 UTC, tx `0x1194e1d6085885ce054a7ff8cd3cd0c3fa308ec87e4ccde8dd0549842fef4f1b`; attacker EOA `0xabee16E74DD268105f166C27a847eDC2b8e7cc4e`, contract `0x27b27842771DF79AF6A69795f6fCA0948C8333c0`):
1. calls `uniswapV3SwapCallback` directly with `token = WETH`, `amount = 27.349e18`;
2. the contract transfers its own WETH to the caller — entire balance **27.349638 WETH** removed in one external call, exactly **27.349 WETH** taken, dust 0.000638501953291492 WETH left.

**Loss: 27.349 WETH (~$90.3K).** Bug class: **missing access control / unauthenticated callback (CWE-862) — trusted-callback impersonation**.

| Field | Value |
|---|---|
| Date | 2024-07-03 (block **20,223,095**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Unverified MEV/arb helper `0x452E253EeB3Bb16e40337D647c01b6c910Aa84B3` |
| Victim / "pool" | The contract itself (WETH held in it) |
| Token stolen | WETH `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Attacker | EOA `0xabee16E7…cc4e` / contract `0x27b27842…33c0` |
| Attack tx | `0x1194e1d6085885ce054a7ff8cd3cd0c3fa308ec87e4ccde8dd0549842fef4f1b` |
| Loss | **27.349 WETH (~$90.3K)** |
| Bug class | Unauthenticated V3 callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *UnverifiedContr_0x452E25_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "UnverifiedContr_0x452E25_exp" (rewrite)

Direct call to `uniswapV3SwapCallback` with `token=WETH, amount=27.349e18` → `transfer(msg.sender)` of own WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-UnverifiedContr_0x452E25_exp` forks Ethereum at block **20,223,094**:

- PoC: **27.349 WETH** drained; dust 0.0006385 WETH left (tx `0x1194e1d6…4f1b`).
- Registry notes: classes `vuln/access-control/missing-auth`.
