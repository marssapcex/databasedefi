# 2026-05 — SKP: SKP Token Exploit — Owner Backdoor ownerBurnLiquidityPairTokens() Reserve Drain → Collateral Price Inflation

**Incident summary:** SKP is a fee-on-transfer "deflationary" BSC token whose owner retained a hidden backdoor: ownerBurnLiquidityPairTokens(uint256) (selector 0x4eb9b26d). When called by the owner it removes a chosen amount of SKP directly out of the SKP/USDT LP pair's balance (the trace shows it transferred the SKP from the pair to the owner) and then calls pair.sync() so the pair adopts the now-depleted SKP balance as its official reserve. Because no USDT leaves the pair, this is a one-sided, un-compensated reserve change that breaks the constant-product invariant x·y = k and spikes the marginal SKP/USDT price. In the live attack the owner burned 95% of the pool's SKP — SKP reserve fell from 21,574,108.99 → 1,078,705.45 while USDT held flat at 234,134.95 — inflating the SKP price exactly 20× (0.01085 → 0.21705 USDT per SKP). With SKP now reading ~20× over-valued, the owner-attacker supplied SKP as collateral to a Venus/Lista DAO lending market that prices it from the (now-manipulated) pool and borrowed out ~$212K of BTCB + USDT, leaving behind worthless inflated SKP. This is a textbook owner rug fused

**Loss: ~$212K USD — BTCB + USDT borrowed against artificially-inflated SKP collateral on Venus/Lista DAO.** Bug class: **vuln/access-control/centralization · vuln/oracle/price-manipulation · vuln/defi/slippage**.

| Field | Value |
|---|---|
| Date | BSC / 100,582,079 / May 26, 2026 |
| Chain / block | BSC / 100,582,079 / May 26, 2026 |
| Vulnerable contract | SKP token (UNVERIFIED) — 0xeCBDc0B76142740Bb564B8aA1BCd061Cb151a666 |
| Victim / pool | SKP/USDT PancakeSwap pair — 0x47C8c3b123De467892aC7dF6Dfcf7CA3dB901733 (token0 = USDT, token1 = SKP) |
| Attacker | 0x83B9e7EDC5B3127E4853A4F4945b92aa88eEF0C8 |
| Attacker contract | 0xE924853DcDfcB89292335042AB10d68c7315D7C1 |
| Attack tx | 0xbc01ea37bd2ff8f6aa6afcfbe0406114ff27a01e9aa56102bfa4ad8a0c2f25ee |
| Loss | ~$212K USD — BTCB + USDT borrowed against artificially-inflated SKP collateral on Venus/Lista DAO |
| Bug class | vuln/access-control/centralization · vuln/oracle/price-manipulation · vuln/defi/slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SKP_exp/SKP_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SKP_exp" (rewrite)

SKP is a fee-on-transfer "deflationary" BSC token whose owner retained a hidden backdoor: ownerBurnLiquidityPairTokens(uint256) (selector 0x4eb9b26d). When called by the owner it removes a chosen amount of SKP directly out of the SKP/USDT LP pair's balance (the trace shows it transferred the SKP from the pair to the owner) and then calls pair.sync() so the pair adopts the now-depleted SKP balance as its official reserve. Because no USDT leaves the pair, this is a one-sided, un-compensated reserve change that breaks the constant-product invariant x·y = k and spikes the marginal SKP/USDT price. In the live attack the owner burned 95% of the pool's SKP — SKP reserve fell from 21,574,108.99 → 1,078,705.45 while USDT held flat at 234,134.95 — inflating the SKP price exactly 20× (0.01085 → 0.21705 USDT per SKP). With SKP now reading ~20× over-valued, the owner-attacker supplied SKP as collateral to a Venus/Lista DAO lending market that prices it from the (now-manipulated) pool and borrowed out ~$212K of BTCB + USDT, leaving behind worthless inflated SKP. This is a textbook owner rug fused

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SKP_exp`: loss ~$212K USD — BTCB + USDT borrowed against artificially-inflated SKP collateral on Venus/Lista DAO; date BSC / 100,582,079 / May 26, 2026.
- Registry classes: `vuln/access-control/centralization · vuln/oracle/price-manipulation · vuln/defi/slippage`.
