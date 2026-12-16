# 2022-11 — Multichain (Anyswap) `anySwapOutUnderlyingWithPermit`: `permit()` on a token that has none is a silent no-op, so a forged all-zero "signature" passes and the router `transferFrom`s 557,754.45 NUM out of an approver

**Incident summary:** **Multichain's `AnyswapV4Router`** `0x765277EebeCA2e31912C9946eAe1021199B39C61` (Solidity v0.8.1, optimizer 200 runs) exposes **`anySwapOutUnderlyingWithPermit()`**, meant to let a user authorize a cross-chain transfer with a single EIP-2612 signature: the router calls `underlying.permit(from, router, amount, …, v, r, s)` to set the allowance, then `transferFrom(from, anyToken, amount)`. The fatal assumption is that **`permit()` actually verifies the signature**. For tokens whose "underlying" is an Anyswap proxy that has **no `permit` function** — like **NUM** (`0x3496B523e5C00a4b4150D6721320CdDb234c3079`, `TokenProxy` impl `ERC677InitializableToken`, v0.4.24) — the call lands on an empty fallback, **does nothing, and succeeds**. The router never checks that `permit` consumed the signature, so a forged, all-zero signature "passes". Worse, **`token` and `from` are fully attacker-controlled parameters** and many users had already granted the router an **infinite allowance** (the normal bridge UX).

Attack (Ethereum mainnet, fork block **16,029,969**, Nov 2022; original analysis tx `0x8a8145ab28b5d2a2e61d74c02c12350731f479b3175893de2014124f998bff32` per BlockSec; PoC harness `0x7FA9…1496`):
1. pass `token = <attacker contract>` (returns NUM as its `underlying()` and stubs `depositVault`/`burn`) and `from = 0x78AC2624a2Cd193E8dEfE9F39A9528e8bd4a368c` (holds `approve(router, ∞)` on NUM);
2. the router calls `NUM.permit(victim, router, 557k, …, 0, 0x3078…, 0x3078…)` → **no-op success**;
3. the router executes `NUM.transferFrom(victim → attackerContract, 557,754.45 NUM)`;
4. the attacker dumps the stolen NUM into the **NUM/USDC UniswapV2 pair** `0x22527f92f43Dc8bEa6387CE40B87EbAa21f51Df3` for **13,822.28 USDC**.

**Loss (this victim): 557,754.45 NUM swapped out → attacker netted 13,822.28 USDC in this single reproduced tx; the live campaign drained ~$3M+ across all affected approvers.** Bug class: **unverified `permit()` on a token that lacks one → arbitrary `transferFrom` of any prior approver's balance**.

| Field | Value |
|---|---|
| Date | Nov 2022 (fork block **16,029,969**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AnyswapV4Router` `0x765277EebeCA2e31912C9946eAe1021199B39C61` (v0.8.1, optimizer 200) |
| Root-cause token | NUM `TokenProxy` `0x3496B523e5C00a4b4150D6721320CdDb234c3079` (impl `ERC677InitializableToken`, no `permit`) |
| Victim (approver) | `0x78AC2624a2Cd193E8dEfE9F39A9528e8bd4a368c` |
| Victim pool | NUM/USDC UniswapV2 pair `0x22527f92f43Dc8bEa6387CE40B87EbAa21f51Df3` |
| Attack tx | `0x8a8145ab28b5d2a2e61d74c02c12350731f479b3175893de2014124f998bff32` (BlockSec) |
| Loss | **557,754.45 NUM swapped** → **13,822.28 USDC** net this tx; campaign ~$3M+ |
| Bug class | Unverified `permit()` on a token that lacks one → arbitrary `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NUM_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **BlockSec** — analysis of `0x8a8145ab…bff32` — <https://phalcon.blocksec.com/tx/eth/0x8a8145ab28b5d2a2e61d74c02c12350731f479b3175893de2014124f998bff32>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "NUM_exp" (rewrite)

Multichain's `AnyswapV4Router.anySwapOutUnderlyingWithPermit()` is supposed to let a user authorize a cross-chain transfer with a single EIP-2612 signature: the router calls `underlying.permit(from, router, amount, …, v, r, s)` to set the allowance, then `transferFrom(from, anyToken, amount)`. The fatal assumption is that **`permit()` actually verifies the signature**. For tokens whose "underlying" is an Anyswap proxy that has **no `permit` function** (like NUM's `ERC677InitializableToken`), the call lands on the token's empty fallback, **does nothing, and succeeds**. The router never checks that `permit` consumed the signature — so a forged, all-zero signature "passes". Worse, **`from` and `token` are fully attacker-controlled**, and many users had already granted the router an **infinite allowance**.

1. Pass `token = <attacker contract>` (returns NUM as its `underlying()` and stubs `depositVault`/`burn`), and `from = victim` who has `approve(router, ∞)` on NUM.
2. The router calls `NUM.permit(victim, router, 557k, …, 0, 0x3078…, 0x3078…)` → **no-op success**.
3. The router then does `NUM.transferFrom(victim → attackerContract, 557,754.45 NUM)`.
4. The attacker dumps the stolen NUM into the NUM/USDC pool for **13,822.28 USDC**.

The "permit" step is pure theater; the theft rides on the victim's standing allowance plus the router's willingness to `transferFrom` arbitrary `from`/`token` pairs.

---

## 2. BlockSec — analysis (rewrite)

BlockSec's transaction explorer annotates the original `0x8a8145ab…bff32` tx (Ethereum) as the Multichain permit-bypass drain: the router's `anySwapOutUnderlyingWithPermit` path with an Anyswap-proxy token lacking `permit`, leading to a `transferFrom` of the victim's NUM.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-NUM_exp` forks Ethereum at block **16,029,969**:

- PoC: `anySwapOutUnderlyingWithPermit` with a fake `token` wrapper and `from = 0x78AC…368c` → no-op `permit` → `transferFrom` **557,754.45 NUM** → dump into `0x2252…1Df3` → **13,822.28 USDC** net in this tx (tx `0x8a8145ab…bff32`).
- Registry notes: router v0.8.1 optimizer 200, token impl v0.4.24; bug class "unverified `permit()` on a token that lacks one → arbitrary `transferFrom` of any prior approver's balance".
