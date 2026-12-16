# 2023-02 — Dexible: `selfSwap()` is open to anyone and `SwapHandler.fill` calls caller-supplied `rr.router.call(rr.routerData)` with no allowlist — pointing `router` at the TRU token itself runs `transferFrom(victim, attacker, …)` under Dexible's standing approval: 1,796,093.75 TRU (~$1.5M across 8 victims)

**Incident summary:** **`Dexible`** proxy `0xDE62E1b0edAa55aAc5ffBE21984D321706418024` (logic impl `0x33e690aEa97E4Ef25F0d140F1bf044d663091DAf`, Solidity v0.8.17, optimizer 100 runs) is an off-chain-relayed DEX aggregator: a trader signs an order, a **permissioned relayer** submits it via `swap()` (`onlyRelay`). But `SwapHandler.fill` loops over `RouterRequest` hops and does

```solidity
safeApprove(rr.spender, rr.routeAmount.amount);
(bool s, ) = rr.router.call(rr.routerData);   // arbitrary target, arbitrary calldata
```

with **zero validation** on `rr.router` or `rr.routerData` — the NatSpec's "Only approved router addresses will execute successfully" is aspirational; no modifier enforces it. And **`selfSwap` is `external notPaused` with no relayer/allowlist gate** — anyone can call it directly, unlike `swap()`. Dexible holds each trader's `approve(Dexible, …)`, so the attacker submits a `selfSwap` whose single route points `router` at the **TRU token itself** (`0x4C19596f…`) with `routerData = transferFrom(victim, attacker, amount)`.

Attack (Ethereum mainnet, block **16,646,022**, 17 Feb 2023, tx `0x138daa4cbeaa3db42eefcec26e234fc2c89a4aa17d6b1870fc460b2856fd11a6`; attacker EOA `0x4C19596f5aAfF459fA38B0f7eD92F11AE6543784`, PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`): the PoC drains **1,796,093.75 TRU** from one victim (`0x58f5F0684C381fCFC203D77B2BbA468eBb29B098`); the on-chain attack swept approvals across **8 victims** (≈ $1.5M of TRU at the time).

**Loss: ~$1.5M — 1,796,093.75 TRU reproduced from a single victim.** Bug class: **trust boundary — `selfSwap`/`fill` accept a fully caller-controlled `RouterRequest{router, spender, routeAmount, routerData}` and execute it as Dexible; no allowlist, no shape check on `routerData`**.

| Field | Value |
|---|---|
| Date | Feb 17, 2023 (block **16,646,022**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Dexible` proxy `0xDE62E1b0edAa55aAc5ffBE21984D321706418024` (impl `0x33e690ae…1DAf`, v0.8.17, opt 100) — `selfSwap` / `SwapHandler.fill` |
| Victim | TRU holders with `approve(Dexible, …)`; reproduced victim `0x58f5F0684C381fCFC203D77B2BbA468eBb29B098` (8 on-chain) |
| Attacker EOA | `0x4C19596f5aAfF459fA38B0f7eD92F11AE6543784` (also the TRU token address used as `router`) |
| Attacker contract | `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x138daa4cbeaa3db42eefcec26e234fc2c89a4aa17d6b1870fc460b2856fd11a6` |
| Loss | **~$1.5M (1,796,093.75 TRU single-victim PoC; 8 victims on-chain)** |
| Bug class | Arbitrary `router.call(routerData)` in an unauthenticated `selfSwap` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Dexible_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Dexible_exp" (rewrite)

`SwapHandler.fill` approves `rr.spender` and then calls `rr.router.call(rr.routerData)` — both caller-supplied, no allowlist despite the NatSpec claim. `selfSwap` is `external notPaused` with no relayer gate. The attacker set `router = TRU`, `routerData = transferFrom(victim, attacker, amount)` — Dexible's own approval moved **1,796,093.75 TRU** from one victim (~$1.5M across 8 on-chain).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-Dexible_exp` forks Ethereum at block **16,646,022**:

- PoC: `selfSwap` with `router = TRU`, `routerData = transferFrom(victim, attacker)` → **1,796,093.75 TRU** (tx `0x138daa4c…11a6`).
- Registry notes: v0.8.17 opt 100; classes `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
