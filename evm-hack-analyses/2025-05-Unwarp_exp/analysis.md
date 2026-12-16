# 2025-05 — Unwarp (Base): the proxy exposes **permissionless `unwrapWETH(amount, recipient)`** which withdraws the contract's **own** WETH to any caller-supplied address — flash-transfer WETH in to inflate the balance, unwrap it all to yourself, re-wrap and repay: 3.9813 WETH

**Incident summary:** A verified OpenZeppelin `TransparentUpgradeableProxy` at `0x8bEfC1d90d03011a7d0b35B3a00eC50f8E014802` (Base, proxy v0.8.20) delegatecalls into an unverified logic contract `0xd971fD39D9714d5eb1B54B931790…f131` — a router/helper that holds idle WETH and exposes **`unwrapWETH(uint256 amount, address recipient)`**. It unwraps the **contract's own** WETH (`WETH.balanceOf(this)`) into native ETH and forwards it to an **arbitrary caller-supplied recipient** — no `onlyOwner` / keeper / role check, no validation that the caller is entitled to it. **Missing access control + caller-controlled recipient on a balance-based WETH unwrap** — any WETH in the contract is sweepable by anyone.

Attack (Base, block **30,210,273**, **May 2025**, tx `0xac6f716c57bbb1a4c1e92f0a9531019ea2ecfcaea67794bbd27115d400ae9b41`; attacker EOA `0x5cc162c556092fe1d993b95d1b9e9ce58a11dbc9`, contract `0x0c6a8c285d696d4d9b8dd4079a72a6460a4da05f`; Balancer V2 Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8`, 0 fee):
1. flash-loans **100.8527 WETH** from Balancer Vault;
2. transfers all 100.8527 WETH into the vulnerable contract — its balance becomes 104.8340 WETH (its genuine **3.9813 WETH** + flash);
3. calls `unwrapWETH(104.8340e18, attacker)` — the contract withdraws its entire WETH balance as ETH and sends it to the attacker;
4. re-wraps 100.8527 WETH and repays;
5. profit **3.9813269016365735 ETH (~$9K)** — the contract's own pre-existing WETH.

**Loss: 3.9813 WETH (~$9K).** Bug class: **missing access control + caller-controlled recipient on a balance-based WETH unwrap**.

| Field | Value |
|---|---|
| Date | May 2025 (block **30,210,273**) |
| Chain / block | Base |
| Vulnerable contract | proxy `0x8bEfC1d90d03011a7d0b35B3a00eC50f8E014802` → logic `0xd971fD39…f131` (v0.8.20) |
| Flash source | Balancer V2 Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` |
| Attacker | EOA `0x5cc162c5…dbc9` / contract `0x0c6a8c28…a05f` |
| Attack tx | `0xac6f716c57bbb1a4c1e92f0a9531019ea2ecfcaea67794bbd27115d400ae9b41` |
| Loss | **+3.9813269016365735 WETH (~$9K)** |
| Bug class | Permissionless `unwrapWETH` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-Unwarp_exp/Unwarp_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Unwarp_exp" (rewrite)

Balancer flash 100.85 WETH → send to contract → `unwrapWETH(all, attacker)` → re-wrap, repay → 3.98 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-Unwarp_exp` forks Base at block **30,210,273**:

- PoC: **+3.9813269016365735 WETH** (tx `0xac6f716c…9b41`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check`.
