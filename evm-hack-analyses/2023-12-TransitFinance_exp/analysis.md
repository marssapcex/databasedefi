# 2023-12 — Transit Finance (TransitSwap V5): `exactInputV3Swap()` reads `token0()/token1()/fee()` and calls `swap()` on a **caller-supplied "pool"** with no check that it is a factory-deployed pool — the callback authentication never runs for a fake pool, so **pools[0] = attacker's contract** returns a forged `amountOut` equal to the router's whole 43,841.87 USDT balance and **pools[1] = the real USDT/WBNB pool** pays it out: +173.907 BNB

**Incident summary:** **`TransitSwapRouterV5`** (`0x00000047bB99ea4D791bb749D970DE71EE0b1A34`, Solidity v0.8.18, opt 1) exposes `exactInputV3Swap(ExactInputV3SwapParams)` (UniswapV3Router.sol:62-64). For each entry in `params.pools[]` — low 160 bits = pool address, top bit = direction — the router reads `token0()/token1()/fee()` off the address to derive the path and **calls `pool.swap(...)`, using the pool's self-reported return value** as the amount entering the next hop. There is **no verification that the pool is factory-deployed**; the genuine-pool check `_verifyCallback` (a CREATE2 address check) runs *inside the swap callback*, which a fake pool simply never invokes.

Attack (BSC, block **34,506,417**, **Dec 20, 2023**, tx `0x93ae5f0a121d5e1aadae052c36bc5ecf2d406d35222f4c6a5d63fef1d6de1081`; attacker EOA `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; real exit pool PancakeSwap V3 USDT/WBNB `0x36696169C63e42cd08ce11f5deeBbCeBae652050`):
1. **`pools[0]` = the attacker's own contract**: `token0()` → WBNB, `token1()` → USDT, `fee()` → 0 so the path check passes; `swap(...)` **returns a fake `amountOut` equal to the router's entire USDT balance (43,841.87 USDT)** without transferring anything;
2. **`pools[1]` = the real PancakeSwap V3 USDT/WBNB pool**: the router feeds the forged 43,841.87 USDT into a genuine swap paying out of the **router's own stranded USDT** and receives 173.907 WBNB;
3. router unwraps and sends **173.907 BNB** to the attacker for a **1 wei** BNB input — **~$43.8K** (wider incident drained multiple tokens left in the router).

**Loss: ~$43,841 this tx (173.907 BNB).** Bug class: **unvalidated, caller-supplied "pool" address → forged swap output / arbitrary external call (broken trust boundary in a DEX aggregator)**.

| Field | Value |
|---|---|
| Date | Dec 20, 2023 (block **34,506,417**) |
| Chain / block | BSC |
| Vulnerable contract | `TransitSwapRouterV5` `0x00000047bB99ea4D791bb749D970DE71EE0b1A34` (v0.8.18, opt 1) |
| Victim funds | USDT `0x55d3…7955` left in the router (43,841.87) |
| Real pool used | PancakeSwap V3 USDT/WBNB `0x36696169…2050` |
| Attacker | `0x7FA9385b…1496` |
| Attack tx | `0x93ae5f0a121d5e1aadae052c36bc5ecf2d406d35222f4c6a5d63fef1d6de1081` |
| Loss | **+173.907 BNB (~$43,841)** |
| Bug class | Forged pool in `exactInputV3Swap` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TransitFinance_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TransitFinance_exp" (rewrite)

Fake pool returns 43,841.87 USDT amountOut → real V3 pool converts router's USDT → 173.907 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-TransitFinance_exp` forks BSC at block **34,506,417**:

- PoC: 1 wei BNB in → **173.907186477338745776 BNB** out; router −43,841.867959016089190183 USDT (tx `0x93ae5f0a…1081`).
- Registry notes: classes `vuln/input-validation/missing · vuln/dependency/unsafe-external-call`.
