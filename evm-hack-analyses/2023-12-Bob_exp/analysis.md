# 2023-12 — BOBO_BOY (BOB): `_transfer` splits its fee logic into two independent `if` blocks (`isMarket(from)` and `isMarket(to)`, **not** else-if) that both debit from the **same stale `fromBalance` snapshot** — when both endpoints are the pair (as inside `cakeLP.skim()`), the recipient is credited **twice** and the pair's BOB balance drifts above its reserve: 9 iterations skim +3.008 WBNB

**Incident summary:** **`BOBO_BOY` (BOB)** (`0x700eE24c350739e323Dcf6A50Ae3E7A3329C86aE`, Solidity v0.8.19, optimizer off) is a fee-on-transfer token whose `_transfer` (BOBO_BOY.sol:470-503) splits its fee logic into **two independent `if` blocks** — one for `isMarket(from)` (a "buy"), one for `isMarket(to)` (a "sell"): they are **not mutually exclusive**, and **both recompute the debit from the same stale `fromBalance` snapshot**: `uint256 fromBalance = _balances[from];` then in each branch `_balances[from] = fromBalance - amount; _balances[to] += amount - fee;`. When **both** endpoints are "market" addresses — i.e. the PancakeSwap **pair transferring to itself**, which is exactly what `cakeLP.skim()` does internally — the recipient is credited **twice** while the debit uses the stale snapshot, so the pair's *real* BOB `balanceOf` drifts far above `reserve0` and can be skimmed.

Attack (BSC, block **34,428,628** (forked at 34,428,627), **2023-12-17**, tx `0xfb14292a531411f852993e5a3ba4e7eb63ed548220267b9b3f4aacc5572d3a58`; attacker EOA `0xcb733f075ae67a83a9c5f38a0864596e338a0106`, contract `0x0fe1983b8972630c866fe77ad873a66ec598b685`; DODO DPP `0x81917eb96b397dFb1C6000d28A5bc08c0f05fC1d` flash of 100 WBNB, fee 0; BOB/WBNB pair `0x7CafdAaa0ba0F471c800DBaca94bDB943311939d`; helper `0xfa09693B…cC4C`):
1. flash-borrows 100 WBNB;
2. repeats `skim`-style self-transfers on the pair — each cycle double-credits the pair with BOB while the balance tracks the stale snapshot;
3. over **9 loop iterations** skims the surplus and sells into the pool → **+3.008217 WBNB** retained (PoC header "~3 BNB").

**Loss: ~3.008 BNB.** Bug class: **broken token transfer accounting → AMM reserve/balance desync (custom fee logic)**.

| Field | Value |
|---|---|
| Date | 2023-12-17 (block **34,428,628**) |
| Chain / block | BSC |
| Vulnerable contract | `BOBO_BOY` `0x700eE24c350739e323Dcf6A50Ae3E7A3329C86aE` (v0.8.19, opt off) |
| Victim pool | BOB/WBNB pair `0x7CafdAaa0ba0F471c800DBaca94bDB943311939d` |
| Flash-loan source | DODO DPP `0x81917eb9…fC1d` (100 WBNB) |
| Attacker | EOA `0xcb733f07…0106` / contract `0x0fe1983b…b685` |
| Attack tx | `0xfb14292a531411f852993e5a3ba4e7eb63ed548220267b9b3f4aacc5572d3a58` |
| Loss | **+3.008217 WBNB** |
| Bug class | Double-credit stale-snapshot `_transfer` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bob_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bob_exp" (rewrite)

Pair-to-itself `skim` → both fee branches fire on stale snapshot → double credit → **+3.008217 WBNB** over 9 loops.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-Bob_exp` forks BSC at block **34,428,628**:

- PoC: +3.008217 WBNB; final WBNB **3.008216838352024283** (tx `0xfb14292a…3a58`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/fee-manipulation`.
