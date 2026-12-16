# 2023-05 — Jimbo Protocol: permissionless `shift()` trusts the LB pool state — park JIMBO at the ceiling bin (8388607), buy out the WETH side to force `canShift()`, and the recomputed floor barely moves while the protocol re-deploys all its JIMBO at 8388607 (~5,500× above floor): 4-tx sequence drains +359.16 WETH (~$639K)

**Incident summary:** **Jimbo** manages all JIMBO/WETH liquidity itself on a TraderJoe v2.1 Liquidity Book pair (`0x16a5D28b20A3FddEcdcaf02DF4b3935734df1A1f`) through **`JimboController`** (`0x271944d9D8CA831F7c0dBCb20C4ee482376d6DE7`, Solidity v0.8.10). Its **`shift()`** is **permissionless** and re-anchors the "floor" bin (price backstop) when the active bin rises above `triggerBin` (`active + 5`); `_calculateNewFloorBin()` searches **downward from the active bin to the current floor** for the first bin whose price exceeds `(totalETH + borrowedETH) / circulatingJIMBO`. `shift()` trusts the pool state it finds — and LB pairs accept **third-party liquidity** at any bin.

Attack (Arbitrum, block **95,144,404**, 28 May 2023; 4-tx sequence `0xf9baf8…d0b5a`, `0xfda546…670e`, `0x3c6e05…2618a`, `0x44a0f5…5eda`, PoC reproduces tx 1; attacker contract `JimboExp` `0x7FA9385b…1496`; Aave flash 10,000 WETH in / 10,005 out):
1. buys a small amount of JIMBO and **adds it as one-sided liquidity to the highest bin** (`8388607 = 2²³−1`, 896 bins above active `8387711`);
2. **buys out all WETH-side protocol liquidity** from active→trigger, forcing the active bin up so `canShift()` returns true;
3. **calls `shift()`** — the controller removes its liquidity and recomputes the floor walking *down* from the active bin; because the attacker parked JIMBO at the ceiling, the walk stops almost immediately and the new floor (`8387738`) barely moves while active is at 8388607 — the protocol then re-deploys **all its JIMBO across 51 bins from 8388607**, ~891 bins (~5,500×) above the floor;
4. repeatedly **buys JIMBO at the manipulated-high price and sells it back through the floor bins**, pocketing the WETH re-deployed at floor price; two more `shift()`/`reset()` cycles and a final arb loop complete the drain.

**Loss: ~359.16 WETH (≈$639K), flash-loan-funded.** Bug class: **permissionless rebalance trigger + floor-price decoupling via external LB liquidity injection**.

| Field | Value |
|---|---|
| Date | May 28, 2023 (fork block **95,144,404**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `JimboController` `0x271944d9D8CA831F7c0dBCb20C4ee482376d6DE7` (v0.8.10) |
| Victim pool | JIMBO/WETH TraderJoe v2.1 LB pair `0x16a5D28b20A3FddEcdcaf02DF4b3935734df1A1f` |
| Attack txs | `0xf9baf8cee8973cf9700ae1b1f41c625d7a2abdbcbc222582d24a8f2f790d0b5a`, `0xfda546…670e`, `0x3c6e05…2618a`, `0x44a0f5…5eda` |
| Loss | **+359.159895096274769656 WETH (≈$639K)** |
| Bug class | LB rebalance manipulation / floor-price decoupling |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Jimbo_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Jimbo_exp" (rewrite)

`shift()` recomputes the floor from pool state that anyone can manipulate via third-party LB liquidity. Park JIMBO at bin 8388607, buy out WETH to trigger `canShift()`, call `shift()` → floor 8387738 while active 8388607 → protocol liquidity deployed at ceiling → arb loop. **+359.16 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-Jimbo_exp` forks Arbitrum at block **95,144,404**:

- PoC: Aave 10,000 WETH → ceiling-bin liquidity → `shift()` → arb loop → **+359.159895096274769656 WETH**.
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/governance/flash-loan-attack`.
