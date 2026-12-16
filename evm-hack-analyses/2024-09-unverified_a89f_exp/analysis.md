# 2024-09 — Unverified MEV router `0xb309…28Cb` (ETH): its **fallback handler** implements `uniswapV3SwapCallback` by reading `token0()`/`token1()` **from `msg.sender`** and transferring the positive delta back — no factory/CREATE2 pool check: deploy a contract whose `token0()` returns WETH, call the callback with `amount0Delta = +0.36e18`, the router pays: 0.36 WETH

**Incident summary:** `0xb3094734FE249A7b0110dC12D66F6C404aDA28Cb` (Ethereum mainnet, **unverified**, ~20 KB hand-rolled assembly-style dispatch) is an MEV/arbitrage router performing Uniswap-V3 flash swaps (selectors include `withdrawTo`, `withdrawERCTo`, `onMorphoFlashLoan`, `threeEyedMan()` branding). It implements the V3 callback in its **fallback handler**: it reads `token0()`/`token1()` **from `msg.sender`** (the supposed pool) and `transfer`s the positive delta of that token back to `msg.sender`. **The fatal omission: the callback never verifies that `msg.sender` is an actual Uniswap V3 pool** (no factory/`computeAddress`/PoolKey check, no `require(msg.sender == authorizedPool)`). It trusts that whoever calls the callback "must be" a pool that just paid out, and dutifully pays the "input" leg.

Attack (Ethereum mainnet, fork at **20,683,452**, attack at **20,683,453**, **Sept 4, 2024**, tx `0x83c71a83656b0fecfa860e76a9becf738930b3f1b2510c7d0339ab585090a82d`; similar tx `0xf93db4cdee0ed2af06067a9c953ebc62dd17f70be37961636c42d698cc23e932`; attacker EOA `0xfe51ffcd2af4748d77130646988F966733583dc1`, contract `0xA826daCf14a462bca2A6e4de4c27F20ED7B43B1D`):
1. deploys a contract that *pretends to be a pool* — `token0()` returns **WETH**;
2. calls the router's `uniswapV3SwapCallback` (via fallback) directly with `amount0Delta = +0.36e18` ("you owe me this much token0");
3. the router calls `attacker.token0()` → WETH, then `WETH.transfer(msg.sender, 0.36e18)` — handing the attacker the router's **entire WETH balance**: **0.36 WETH** (~$0.9K; campaign across two txs reported ~$1.5K). No real swap, no pool involved.

**Loss: 0.36 WETH (~$0.9K).** Bug class: **missing access control on an AMM flash-swap callback (un-authenticated `uniswapV3SwapCallback`)**.

| Field | Value |
|---|---|
| Date | Sept 4, 2024 (block **20,683,453**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | MEV router `0xb3094734FE249A7b0110dC12D66F6C404aDA28Cb` (unverified) |
| Victim | The router itself (held 0.36 WETH) |
| Attacker | EOA `0xfe51ffcd…3dc1` / contract `0xA826daCf…3B1D` |
| Attack tx | `0x83c71a83656b0fecfa860e76a9becf738930b3f1b2510c7d0339ab585090a82d` |
| Loss | **0.36 WETH (~$0.9K)** |
| Bug class | Unauthenticated V3 callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *unverified_a89f_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "unverified_a89f_exp" (rewrite)

Fake pool with `token0()=WETH` → direct callback → router transfers 0.36 WETH to caller.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-unverified_a89f_exp` forks Ethereum at block **20,683,452**:

- PoC: **0.36 WETH** drained (tx `0x83c71a83…a82d`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
