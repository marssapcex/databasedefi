# 2025-05 — DogeAlliance (BSC): its `_burnLP()` burns DOGEALLY out of the listed LP pairs, leaving the pairs' token balances desynced from reserves (~1 wei of DOGEALLY vs a large WBNB reserve) — a permissionless `sync()` re-pegs `reserve0`, then a swap drains: 1.5044 WBNB

**Incident summary:** DogeAlliance (**DOGEALLY**, BSC, 1e9×1e18 supply, deployer-controlled, transparent upgradeable proxy) is a meme token listed across PancakeSwap/ApeSwap-style `DOGEALLY/WBNB`, `DOGEALLY/BUSD` and `DOGEALLY/CAKE` LP pairs. Beyond standard transfer logic it implements a deployer burn routine: `_burnLP()` requires `nLPs != 0`, `LPburnAmount != 0`, `burnClock != 0`, then loops `while (n <= nLPs) { uint256 calculatedBurn = _pct(_balances[dogeallyLPs[n]], LPburnAmount); … }` — burning DOGEALLY out of the registered LP pairs. The result: the ApePair `0x04Df78093e2B66a0387F8C052C8D344D84CA49aF` (v0.5.16) had its actual DOGEALLY balance driven to **~1 wei** while the WBNB-side reserve stayed large — the pair's balances were desynced from its stored reserves (oracle/price-manipulation; defi/slippage). A **permissionless `sync()`** re-pegs `reserve0` to the real ~1 wei balance, after which any swap at that reserve is nearly free.

Attack (BSC, fork block **50,638,349**, **2025-05-31**, tx `0xcf2b8c46e5f6f761a716619800de6754058921cbde0cd5ff12cd2ce4ea6a818d`; attacker EOA `0xd9A34AF0b97f13871287C317ea0e1E8C00BE0630`, contract `0xB76fE86265B738616FD69D4751CaDa35B0A466F0`):
1. flash-borrows **0.01 WBNB** from a DODO DPP pool;
2. routes `WBNB → CAKE → DOGEALLY` to acquire a large chunk of cheap DOGEALLY;
3. for three near-empty DOGEALLY pairs, calls `sync()` then swaps the acquired DOGEALLY for the pair's WBNB/BUSD/CAKE;
4. gross ≈1.5142; repays the 0.01 WBNB flash; net **1.5044 WBNB (~$990)**.

**Loss: 1.5044 WBNB (~$990).** Bug class: **Uniswap-V2-style LP pair with actual DOGEALLY balance driven to ~1 wei while the paired-side reserve remained large; permissionless `sync()` re-pegs `reserve0`**.

| Field | Value |
|---|---|
| Date | 2025-05-31 (fork block **50,638,349**) |
| Chain / block | BSC |
| Vulnerable contract | DOGEALLY/WBNB ApePair `0x04Df78093e2B66a0387F8C052C8D344D84CA49aF` (v0.5.16) |
| Attacker | EOA `0xd9A34AF0…0630` / contract `0xB76fE862…66F0` |
| Attack tx | `0xcf2b8c46e5f6f761a716619800de6754058921cbde0cd5ff12cd2ce4ea6a818d` |
| Loss | **1.5044 WBNB (~$990)** |
| Bug class | Desynced pair + `sync()` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-DogeAlliance_exp/DogeAlliance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "DogeAlliance_exp" (rewrite)

0.01 WBNB flash → buy cheap DOGEALLY → `sync()` three near-empty pairs → swap out WBNB/BUSD/CAKE.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-DogeAlliance_exp` forks BSC at block **50,638,349**:

- PoC: gross ≈1.5142; **1.5044 WBNB** net (tx `0xcf2b8c46…818d`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage`.
