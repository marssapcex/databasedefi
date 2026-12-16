# 2023-06 — Viral Inu (VINU): `addLiquidityETH(router, lp, dev)` is public and moves **80% of `dev`'s balance** to the token — call it 4× with `dev = pair`, the VINU reserve collapses 467,212,331 → 747,539 (99.84%), `sync()`, and a 0.1 ETH-bought VINU bag takes 3.2565 WETH: +3.1565 WETH

**Incident summary:** **`VINU`** (`0xF7ef0D57277ad6C2baBf87aB64bA61AbDd2590D2`, Solidity v0.8.17, optimizer 200 runs) is engineered as a honeypot/backdoor: (1) `_transfer` delegates balance arithmetic to an attacker-controlled external "router" decoded from a `bytes routerbyt` slot (lines 458-475) — the token's own bookkeeping is whatever that contract says; (2) **`addLiquidityETH(routeraddr, lpraddr, devaddr)` is `external payable` with no access control** (lines 552-562) and **moves 80% of `devaddr`'s balance to the token contract itself** — for *any* `devaddr` the caller names.

Attack (Ethereum mainnet, block **17,421,006**, 6 June 2023, tx `0xaf46a42fe1ed7193b25c523723dc047c7500e50a00ecb7bbb822d665adb3e1f3`; attacker EOA `0x9748c8540a5f752ba747f1203ac13dae789033de`, contract `0xf73b8ea8838cba9148fb182e267a000f7cfba8dd`; VINU/WETH Uniswap V2 pair `0xa8AF8ac7aCd97095c0d73eD51E30564d52b19cd8`, token0 WETH, token1 VINU):
1. calls **`addLiquidityETH(fakeRouter, self, pair)` four times**, each draining 80% of the **pair's** VINU balance into the token contract — the pair's VINU reserve collapses from **467,212,331 VINU → 747,539 VINU** (**99.84%** reduction);
2. permissionless **`Pair.sync()`** reprices the pool to the gutted balance;
3. swaps the ~14M VINU it bought earlier for **0.1 ETH** back through the pair, walking off with **3.2565 WETH** — virtually the entire WETH side.

**Loss: 3.2565 WETH out (~$6K) for 0.1 ETH outlay; net +3.1565 WETH.** Bug class: **permissionless balance manipulation — token lets *anyone* move 80% of *any* holder's balance, used to drain the pool's own reserve**.

| Field | Value |
|---|---|
| Date | June 6, 2023 (block **17,421,006**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `VINU` `0xF7ef0D57277ad6C2baBf87aB64bA61AbDd2590D2` (v0.8.17, opt 200) |
| Victim pool | VINU/WETH pair `0xa8AF8ac7aCd97095c0d73eD51E30564d52b19cd8` |
| Attacker | EOA `0x9748c854…33de` / contract `0xf73b8ea8…a8dd` |
| Attack tx | `0xaf46a42fe1ed7193b25c523723dc047c7500e50a00ecb7bbb822d665adb3e1f3` |
| Loss | **3.2565 WETH (~$6K; net +3.1565)** |
| Bug class | Public `addLiquidityETH` moves 80% of pair's balance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *VINU_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "VINU_exp" (rewrite)

`addLiquidityETH(..., dev = pair)` ×4 takes 80% each time from the pair. Reserve 467,212,331 → 747,539 VINU → `sync()` → 14M VINU sells for **3.2565 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-VINU_exp` forks Ethereum at block **17,421,006**:

- PoC: `addLiquidityETH` ×4 → `sync` → swap → **+3.1565 WETH** (tx `0xaf46a42f…e1f3`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/state-update · vuln/oracle/price-manipulation`.
