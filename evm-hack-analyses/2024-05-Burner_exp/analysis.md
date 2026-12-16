# 2024-05 — pNetwork `Burner` (ETH): `convertAndBurn(tokens[])` is **permissionless** and its Kyber trade uses **`minConversionRate = 1`** (zero slippage bound) — with PNT liquidity in a thin 7.06 WETH pool, buy PNT with 70 WETH to crash the price, trigger the Burner's forced PNT purchase, sell PNT back: +1.726 WETH

**Incident summary:** **`Burner`** (`0x4d4d05e1205e3A412ae1469C99e0d954113aa76F`, Solidity **v0.5.17**, optimizer 200) is pNetwork's fee-burning helper: it accumulates protocol fees in assorted tokens (ETH, WBTC, USDT, …) and **`convertAndBurn(tokens[])`** swaps each into the protocol token **PNT** (`0x89Ab32156e46F46D02ade3FEcbe5Fc4243B9AAeD`, ERC777) via Kyber Network, then burns `percentageToBurn = 50%` and sends the rest to `unburnedDestination`. Two fatal design choices combine: (1) **`convertAndBurn()` is permissionless** — no `onlyOwner`, no keeper restriction (Burner.sol:1333-1338) — so anyone chooses *when* the forced PNT buy happens; (2) **the internal Kyber trade uses `minConversionRate = 1`**, effectively **zero slippage protection** (1340-1356), accepting *any* price. PNT liquidity lived almost entirely in a thin **PNT/WETH UniswapV2 pool** (`0x77bbC2B409C2c75E4999e8E3eb8309EFff37cf2D`, 7.06 WETH deep) that Kyber routed through (UniswapV2 reserve `0x10908C875D865C66f271F5d3949848971c9595C9`).

Attack (Ethereum mainnet, fork at **19,917,290**, **May 2024**, tx `0x3bba4fb6de00dd38df3ad68e51c19fe575a95a296e0632028f101c5199b6f714`):
1. **front-runs**: buys PNT from the pool with **70 WETH**, crashing the price and inflating the pool's WETH reserve 7.06 → 77.06 WETH;
2. **triggers the victim**: calls `convertAndBurn([ETH, WBTC, USDT])` — the Burner converts ~1.55 ETH + 0.0072 WBTC + 331 USDT of fees into PNT at the now-terrible price (4,254.09 PNT), then burns half;
3. **back-runs**: sells its PNT back, pulling **71.73 WETH** out of a pool now holding 78.84 WETH;
4. net **+1.7263 WETH** (≈$5–6K) from 70 WETH in.

**Loss: ~1.726 WETH.** Bug class: **permissionless privileged action + missing slippage bound → AMM price-manipulation sandwich**.

| Field | Value |
|---|---|
| Date | May 2024 (fork **19,917,290**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Burner` `0x4d4d05e1205e3A412ae1469C99e0d954113aa76F` (v0.5.17) |
| Victim pool / token | PNT/WETH pair `0x77bbC2B409C2c75E4999e8E3eb8309EFff37cf2D`; PNT `0x89Ab3215…AAeD` |
| Attacker | PoC contract |
| Attack tx | `0x3bba4fb6de00dd38df3ad68e51c19fe575a95a296e0632028f101c5199b6f714` |
| Loss | **+1.726 WETH** |
| Bug class | Permissionless burn + zero-slippage Kyber trade |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Burner_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Burner_exp" (rewrite)

Buy PNT with 70 WETH → public `convertAndBurn` with `minConversionRate=1` buys at terrible price → sell PNT → **+1.726 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-Burner_exp` forks Ethereum at block **19,917,290**:

- PoC: 4,254.09 PNT bought by Burner; net **+1.7263 WETH** (tx `0x3bba4fb6…f714`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/slippage`.
