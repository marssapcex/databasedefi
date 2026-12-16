# 2026-08 — MoonwellMamoOracleManipulation: Moonwell MAMO Thin-Market Oracle Manipulation — Borrow Real Assets Against Inflated Collateral

**Incident summary:** 1. Moonwell listed MAMO as collateral and priced it through a feed that tracks a thin MAMO/USD market. 2. Attacker pumped MAMO ~$0.0105 → ~$0.088 (~8×), so getUnderlyingPrice(mMAMO) reported the inflated value. 3. Attacker supplied large mMAMO collateral and borrowed real assets (cbBTC, USDC, …) from Moonwell markets. 4. This PoC forks after the pump / collateral post and replays the largest historical cbBTC borrow (14.33812576 cbBTC). Not the same incident as 2025-11-Moonwell_exp (wrsETH composite oracle) or 2026-02-Moonwell_exp (cbETH Chainlink bad round). Shared mcbBTC address in the Feb write-up is the same market contract reused across time — not this Aug 2026 MAMO attack. The on-chain flaw is in ChainlinkOracle.getChainlinkPrice: it consumes the MAMO/USD feed answer with no deviation, TWAP, or thin-liquidity bound — only answer > 0 and updatedAt != 0: The MAMO/USD feed (OEV wrapper 0xDBD37C27…) tracks a thin, manipulable MAMO market. An ~8× pump ($0.0105 → $0.088, feed answer 8807216) therefore flows straight through getUnderlyingPrice(mMAMO) = 0.088072160000000000 (1e18) into

**Loss: ~$8.7M–$10M (ExVul: ~71.36 cbBTC / ~$5.7M from mcbBTC alone; SlowMist totals ~$8.7M incl. stables/ETH).** Bug class: **vuln/oracle/spot-price · vuln/oracle/thin-liquidity · vuln/oracle/missing-validation**.

| Field | Value |
|---|---|
| Date | Aug 2026 (Base) |
| Chain / block | Base |
| Vulnerable contract | Moonwell (@MoonwellDeFi) |
| Attacker | 0x719eae70…919D (EIP-7702) |
| Loss | ~$8.7M–$10M (ExVul: ~71.36 cbBTC / ~$5.7M from mcbBTC alone; SlowMist totals ~$8.7M incl. stables/ETH) |
| Bug class | vuln/oracle/spot-price · vuln/oracle/thin-liquidity · vuln/oracle/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-MoonwellMamoOracleManipulation_exp/2026-08-MoonwellMamoOracleManipulation_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-MoonwellMamoOracleManipulation_exp" (rewrite)

1. Moonwell listed MAMO as collateral and priced it through a feed that tracks a thin MAMO/USD market. 2. Attacker pumped MAMO ~$0.0105 → ~$0.088 (~8×), so getUnderlyingPrice(mMAMO) reported the inflated value. 3. Attacker supplied large mMAMO collateral and borrowed real assets (cbBTC, USDC, …) from Moonwell markets. 4. This PoC forks after the pump / collateral post and replays the largest historical cbBTC borrow (14.33812576 cbBTC). Not the same incident as 2025-11-Moonwell_exp (wrsETH composite oracle) or 2026-02-Moonwell_exp (cbETH Chainlink bad round). Shared mcbBTC address in the Feb write-up is the same market contract reused across time — not this Aug 2026 MAMO attack. The on-chain flaw is in ChainlinkOracle.getChainlinkPrice: it consumes the MAMO/USD feed answer with no deviation, TWAP, or thin-liquidity bound — only answer > 0 and updatedAt != 0: The MAMO/USD feed (OEV wrapper 0xDBD37C27…) tracks a thin, manipulable MAMO market. An ~8× pump ($0.0105 → $0.088, feed answer 8807216) therefore flows straight through getUnderlyingPrice(mMAMO) = 0.088072160000000000 (1e18) into

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-MoonwellMamoOracleManipulation_exp`: loss ~$8.7M–$10M (ExVul: ~71.36 cbBTC / ~$5.7M from mcbBTC alone; SlowMist totals ~$8.7M incl. stables/ETH); date Base.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/thin-liquidity · vuln/oracle/missing-validation`.
