# 2024-10 — SASHA Token (ETH): a **deployer-seeded, mispriced Uniswap V3 pool** — 250.55 WETH against just **501 SASHA** (0.50 WETH/SASHA) while the V2 market prices 128.44M SASHA at 62.92 WETH (~0.00000049) — buy ~500 SASHA on V2 for pennies, dump into the V3 pool, take its WETH: 249.28 WETH (~$600K)

**Incident summary:** **`SASHA`** (`0xD1456D1b9CEb59abD4423a49D40942a9485CeEF6`, Ethereum, Solidity v0.8.25, optimizer off; 18-decimal — amounts in 128.44M SASHA terms are 18 decimals as per LP balances) had two pools: an honest **V2** market `0xB23FC1241e1Bc1a5542a438775809d38099838fe` holding **62.92 WETH / 128,443,370 SASHA** (≈0.00000049 WETH/SASHA), and a **deployer-seeded Uniswap V3 1% pool** `0x5EAc5992e8c7cC6B04bad2C5bBC00D101d4C8264` holding **250.55 WETH against only 501 SASHA** (≈0.50 WETH/SASHA) — an asymmetrically-seeded, massively mispriced pool. Cross-pool arbitrage drains it: buy SASHA cheaply on the V2 reference market, sell into the V3 pool at ~1,000,000× the V2 price, and take essentially all of its WETH (effectively a self-rug of the LP funds).

Attack (Ethereum mainnet, block **20,905,302** (fork at −1), **Oct 2024**, tx `0xd9fdc7d03eec28fc2453c5fa68eff82d4c297f436a6a5470c54ca3aecd2db17e`; attacker EOA `0x493c5655D40B051a64bc88A6AF21D73d3a9B72A2` ("Shezmu Attacker 3"); attack contract `0x991493900674b10bdf54bdfe95b4e043257798cf`):
1. acquires SASHA on the V2 pool (reference price ~0.00000049 WETH each);
2. dumps it into the V3 1% pool at ~0.50 WETH each;
3. receives **249.276511929373786924 WETH** — net **249.206511929373786924 ETH (~$600K)** after gas.

**Loss: ~249.28 WETH (~$600K).** Bug class: **mispriced / asymmetrically-seeded AMM pool — cross-pool arbitrage drain (effectively a self-rug of LP funds)**.

| Field | Value |
|---|---|
| Date | Oct 2024 (block **20,905,302**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SASHA` `0xD1456D1b9CEb59abD4423a49D40942a9485CeEF6` (v0.8.25) |
| Victim pool | SASHA/WETH V3 1% pool `0x5EAc5992e8c7cC6B04bad2C5bBC00D101d4C8264` |
| Reference market | SASHA/WETH V2 pool `0xB23FC1241e1Bc1a5542a438775809d38099838fe` |
| Attacker | EOA `0x493c5655…72A2` / contract `0x99149390…98cf` |
| Attack tx | `0xd9fdc7d03eec28fc2453c5fa68eff82d4c297f436a6a5470c54ca3aecd2db17e` |
| Loss | **249.28 WETH (~$600K)** |
| Bug class | Mispriced V3 pool arbitrage |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SASHAToken_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SASHAToken_exp" (rewrite)

Buy SASHA on V2 at 4.9e-7 WETH → sell into V3 pool priced 0.50 WETH → 249.28 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-SASHAToken_exp` forks Ethereum at block **20,905,301**:

- PoC: V3 pool 250.55 WETH / 501 SASHA; **249.276511929373786924 WETH** received, net **249.2065 ETH** (tx `0xd9fdc7d0…b17e`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
