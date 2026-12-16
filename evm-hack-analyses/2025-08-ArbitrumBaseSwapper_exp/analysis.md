# 2025-08 — BaseSwapperUniswapV3 (Arbitrum): public `swapTokensForExactTokens()` with **no access control** refunds `IERC20(token1).safeTransfer(recipient, balanceOf(this))` — the contract's *entire* remaining tokenIn balance — to a caller-chosen recipient: drain and sell the deflationary token: ~$1,847

**Incident summary:** `BaseSwapperUniswapV3` (`0xB5EFf2A863c9B42d823919368a467f26A2648559`, Arbitrum, `>=0.8.0 <0.9.0`, part of an "iChain" swapper suite inheriting `Admin`) is an admin-owned wrapper over the Uniswap V3 `ISwapRouter`: `setPath()` (admin-only) registers token paths and pre-approves the router for `max` of each registered token; two swap primitives are public — `swapExactTokensForTokens` (:70-95) via `exactInput`, and **`swapTokensForExactTokens()` (:97-129)** via `exactOutput`. **The flaw: `swapTokensForExactTokens()` is public with no access-control modifier** (unlike `setPath()`'s `_onlyAdmin_`) and, after the router spends only what it needs, refunds the caller's `recipient` **the contract's entire remaining `tokenIn` balance**: `IERC20(token1).safeTransfer(recipient, IERC20(token1).balanceOf(address(this)))` — missing auth / missing modifier / state update / slippage.

Attack (Arbitrum, fork block **366,279,193**, **Aug 2025**, tx `0xd4fad993e3dfd37e406be0d5225986a2605ba509d893dafc0c77e0be29ab535d`; attacker EOA `0x38aE75eAd48102e2431Ac8CEa164ED28637388a3`, contract `0x3b7ef30Aa1ba72800742C3AeA1EfCC7F96aF81e0`):
1. calls public `swapTokensForExactTokens` with `recipient = attackContract`, asking for a trivial **100** units of USDC out and offering the victim token's whole balance as `amountInMaximum`;
2. the exact-output swap spends only what it needs, then the refund line sends the swapper's entire token balance to the attack contract;
3. swaps the drained deflationary token to WETH via the same router and unwraps to ETH;
4. net **~0.048+ ETH (~$1,847.33)**; 472,997,613,026,749,247,557,538 wei drained, swapper balance left at zero.

**Loss: ~$1,847.33.** Bug class: **public swap router wrapper `exactOutput` path refunds the contract's entire remaining `tokenIn` balance to a caller-chosen recipient**.

| Field | Value |
|---|---|
| Date | Aug 2025 (fork block **366,279,193**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `BaseSwapperUniswapV3` `0xB5EFf2A863c9B42d823919368a467f26A2648559` (`>=0.8.0 <0.9.0`) |
| Attacker | EOA `0x38aE75eA…88a3` / contract `0x3b7ef30A…81e0` |
| Attack tx | `0xd4fad993e3dfd37e406be0d5225986a2605ba509d893dafc0c77e0be29ab535d` |
| Loss | **~$1,847.33** |
| Bug class | Public exactOutput full-balance refund |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-ArbitrumBaseSwapper_exp/ArbitrumBaseSwapper_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ArbitrumBaseSwapper_exp" (rewrite)

`swapTokensForExactTokens(recipient=attacker, amount2=100 USDC, amount1=full victimToken bal)` → refund sends all → drain → ~$1,847.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-ArbitrumBaseSwapper_exp` forks Arbitrum at block **366,279,193**:

- PoC: 472,997,613,026,749,247,557,538 wei drained → ~0.048+ ETH, **~$1,847.33** (tx `0xd4fad993…535d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/state-update · vuln/defi/slippage`.
