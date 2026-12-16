# 2025-02 — Hegic V8888 (ETH): in `_withdraw` the `require(t.state == TrancheState.Open)` **is commented out** and the tranche's `share` is **never zeroed** — set one 0.0025 WBTC tranche (ID 2) and call `withdrawWithoutHedge(2)` in a loop: each call recomputes `(t.share * totalBalance) / totalShare` with the full original share and pays the same 0.0025 WBTC again: 1.0775 WBTC reproduced (~$104M reported)

**Incident summary:** Hegic V8888 is an on-chain options protocol (Solidity v0.8.6, optimizer 200). LPs deposit the underlying (WBTC for the Put pool) via `provideFrom` (contracts_Pool_HegicPool.sol:324-351) and receive an ERC-721 "tranche" representing their share. **`HegicPUT`** (WBTC ATM Puts Pool) is `0x7094E706E75E13D1E0ea237f71A7C4511e9d270B`; asset WBTC `0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599`. **`withdrawWithoutHedge(trancheID)`** lets a tranche owner redeem; `_withdraw` (394-422) has two fatal omissions: (1) the line that should reject an already-closed tranche — `require(t.state == TrancheState.Open)` — **is commented out** (403); (2) the tranche's recorded `share` is **never zeroed** after withdrawal — `_withdraw` sets `t.state = TrancheState.Closed` and subtracts the share from the global `totalShare` but `t.share` keeps its value forever. Because of (1) the same tranche can be withdrawn repeatedly; because of (2) every repeat recomputes `amount = (t.share * totalBalance) / totalShare` using the **full original share**, and as `totalShare`/`totalBalance` are decremented in lock-step the ratio stays fixed — so each call pays the same **0.0025 WBTC** as the first.

Attack (Ethereum mainnet, blocks **21,912,408** (Tx1) & **21,912,423** (Tx2), **Feb 2025**, txs `0x260d5eb9151c565efda80466de2e7eee9c6bd4973d54ff68c8e045a26f62ea73` and `0x444854ee7e7570f146b64aa8a557ede82f326232e793873f0bbd04275fa7e54c`; attacker EOA `0x4B53608fF0cE42cDF9Cf01D7d024C2c9ea1aA2e8`, caller `0xF51E888616a123875EAf7AFd4417fbc4111750f7` holding tranche ID 2):
1. deposits a single tiny tranche — **0.0025 WBTC**, tranche ID 2;
2. calls `withdrawWithoutHedge(2)` in a loop: Tx1 **100 calls → +0.25 WBTC**; Tx2 **331 calls → +0.8275 WBTC**;
3. PoC extracts **1.0775 WBTC** from a 0.0025 stake; the live attack emptied the Hegic V8888 pools for a reported **~$104M**.

**Loss: ~$104M reported (1.0775 WBTC reproduced).** Bug class: **missing state guard — a "closed" liquidity tranche can be withdrawn an unlimited number of times because the tranche-state check is commented out and the share is never zeroed**.

| Field | Value |
|---|---|
| Date | Feb 2025 (blocks **21,912,408**, **21,912,423**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `HegicPUT` `0x7094E706E75E13D1E0ea237f71A7C4511e9d270B` (v0.8.6) |
| Asset | WBTC `0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599` |
| Attacker | EOA `0x4B53608f…A2e8` / caller `0xF51E8886…50f7` |
| Attack txs | `0x260d5eb9…ea73` (Tx1) · `0x444854ee…e54c` (Tx2) |
| Loss | **1.0775 WBTC reproduced (~$104M reported)** |
| Bug class | Repeated `withdrawWithoutHedge` on closed tranche |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-HegicOptions_exp/HegicOptions_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "HegicOptions_exp" (rewrite)

Tranche 2 → `withdrawWithoutHedge(2)` ×100 then ×331, same 0.0025 WBTC each → 1.0775 WBTC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-HegicOptions_exp` reproduces the Feb 2025 drain:

- PoC: Tx1 100 calls +0.25 WBTC; Tx2 331 calls +0.8275 WBTC; total **1.0775 WBTC**.
- Registry notes: classes `vuln/logic/state-update · vuln/logic/missing-check`.
