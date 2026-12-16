# 2025-08 — WXC Token (BSC): a transfer **to the LP pair** (sell) burns the seller's net tokens **out of the pair's own balance and calls `pair.sync()`** — WXC shrinks while WBNB stays, creating a "phantom reserve" — 37.55 WBNB drained from the WXC/WBNB pair

**Incident summary:** `WXC` (proxy `0x8087720EeeA59F9F04787065447D52150c09643E` → impl `0x4c100D30d9C511…`, BSC, impl v0.8.x; proxy v0.8.9 optimizer 1 run) is a sell-taxed, "deflationary" BEP-20 whose transfer logic treats a transfer **to the LP pair** (`0xdA5C7eA4458Ee9c5484fA00F2B8c933393BAC965`, token0 = WXC, token1 = WBNB) as a sell — and as part of that path it **burns the seller's net (post-tax) tokens directly out of the pair's balance and then calls `pair.sync()`**. Because the burn destroys token0 (WXC) but no token1 (WBNB) leaves, and `sync()` forces the pair to adopt the *reduced* WXC balance as its new `reserve0`, the pair ends up recording a `reserve0` **smaller than its actual WXC balance by exactly the deposited sale amount** — a "phantom reserve" / broken AMM invariant (incorrect state transition / slippage / flash loan).

Attack (BSC, fork at block **57,177,437** (attack block 57,177,438), **2025-08-11**, tx `0x1397bc7f0d284f8e2e30d0a9edd0db1f3eb0dd284c75e30d226b02bf09ad068f`; attacker EOA `0x476954c752a6ee04b68382c97f7560040eda7309`, contract `0x798465b25b68206370d99f541e11eea43288d297`; Lista DAO Moolah flash `0x8F73b65B4caAf64FBA2aF91cC5D4a2A1318E5D8C` via `onMoolahFlashLoan`):
1. flash-loans from Moolah; buys WXC and sells to trigger the burn-from-pair + `sync()` cycles, shrinking `reserve0` below the actual balance;
2. the drain swap receives **86.704716 WBNB** (step 3);
3. net **+37.554716 WBNB** — the pool's honest WBNB liquidity drained from the WXC/WBNB LPs.

**Loss: 37.55 WBNB net.** Bug class: **broken AMM invariant via an uncompensated, per-sell burn from the pair + `sync()` (token-side reserve manipulation)**.

| Field | Value |
|---|---|
| Date | 2025-08-11 (attack block **57,177,438**) |
| Chain / block | BSC |
| Vulnerable contract | `WXC` proxy `0x8087720EeeA59F9F04787065447D52150c09643E` (impl `0x4c100D30…`) |
| Victim pool | WXC/WBNB pair `0xdA5C7eA4458Ee9c5484fA00F2B8c933393BAC965` |
| Flash source | Moolah `0x8F73b65B4caAf64FBA2aF91cC5D4A2A1318E5D8C` |
| Attacker | EOA `0x476954c7…7309` / contract `0x798465b2…d297` |
| Attack tx | `0x1397bc7f0d284f8e2e30d0a9edd0db1f3eb0dd284c75e30d226b02bf09ad068f` |
| Loss | **+37.554716 WBNB net** |
| Bug class | Burn-from-pair + sync phantom reserve |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-WXC_Token_exp/WXC_Token_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "WXC_Token_exp" (rewrite)

Moolah flash → sells burn WXC from the pair + `sync()` → reserve0 < real balance → drain swap 86.70 WBNB → net +37.55 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-WXC_Token_exp` forks BSC at block **57,177,437**:

- PoC: drain swap 86.704716 WBNB; **+37.554716 WBNB net** (tx `0x1397bc7f…068f`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition · vuln/governance/flash-loan-attack`.
