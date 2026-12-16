# 2025-03 — SBR Token (ETH): its `transfer` (delegated to a helper) **zeroes the sender's entire balance** when called with amount ~0 — `pair.skim(pair)` invokes it with the pair as sender, wiping the pair's SBR, then send 1 wei, `sync()` (reserve0 = 1 wei vs 8.495 WETH), sell: 8.495 ETH

**Incident summary:** **`SBR`** (`0x460B1AE257118Ed6F63Ed8489657588a326a206D`, Ethereum, unverified; transfer logic delegated to `0xaCa4263fFddA9E60C7260AAbA08c2b8F80D63cB1` via selector `0x569937dd` using stored `msgSend()`/`msgReceive()` context) has a **broken `transfer`**: calling `transfer(x, 0)` (or transferring out ~0) **wipes the *entire* balance of the caller** instead of deducting only the amount; the inner call reverts but `transfer` still returns `true` and the balance slot is set to 0. A Uniswap-V2 pair trusts `balanceOf(pair)`. The attacker exploits this against the SBR/WETH pair `0x3431c535dDFB6dD5376E5Ded276f91DEaA864FF2` (v0.5.16) — broken AMM invariant via a token whose `transfer` deletes the sender's balance, combined with permissionless `skim()`/`sync()`.

Attack (Ethereum mainnet, block **21,991,722**, **2025-03-07** ~01:27 UTC, tx `0xe4c1aeacf8c93f8e39fe78420ce7a114ecf59dea90047cd2af390b30af54e7b9`; attacker EOA `0x7a6488348a7626c10e35df9ae0a2ad916a56a952`, contract `0x9926796371e0107abe406128fa801fda0e436f44`):
1. buys a tiny amount of SBR (4000 wei of WETH → **54,804,369,678 SBR**);
2. calls `pair.skim(pair)`: `_safeTransfer(SBR, pair, balanceOf(pair) − reserve0)` — surplus ~0, but the broken `transfer` (pair as both sender, amount ≈0) **zeroes the pair's whole SBR balance** (~1.167e26 → 0);
3. transfers **1 wei** SBR into the pair;
4. calls `pair.sync()`: `reserve0 = 1`, `reserve1` stays **8.495 WETH** — 1 wei SBR "worth" 8.495 ETH;
5. sells the 54.8e9 SBR into the degenerate pool, draining the whole WETH side: **+8.495 ETH** for a 4000-wei cost (attacker ETH after: 9.495032).

**Loss: ~8.495 ETH.** Bug class: **broken AMM invariant via a token whose `transfer` deletes the sender's balance — combined with permissionless `skim()`/`sync()`**.

| Field | Value |
|---|---|
| Date | 2025-03-07 (block **21,991,722**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SBR` `0x460B1AE257118Ed6F63Ed8489657588a326a206D` (unverified) |
| Victim pool | SBR/WETH pair `0x3431c535dDFB6dD5376E5Ded276f91DEaA864FF2` |
| Attacker | EOA `0x7a648834…a952` / contract `0x99267963…6f44` |
| Attack tx | `0xe4c1aeacf8c93f8e39fe78420ce7a114ecf59dea90047cd2af390b30af54e7b9` |
| Loss | **8.495 ETH** |
| Bug class | Transfer-to-zero + `skim`/`sync` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-SBRToken_exp/SBRToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SBRToken_exp" (rewrite)

`skim(pair)` zeroes pair SBR → send 1 wei → `sync()` → reserve 1 wei vs 8.495 WETH → sell → 8.495 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-SBRToken_exp` forks Ethereum at block **21,991,722**:

- PoC: SBR/WETH pool WETH side 8,495,031,867,920,840,930 wei; **+8.495 ETH** (tx `0xe4c1aeac…e7b9`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
