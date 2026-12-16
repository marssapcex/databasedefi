# 2026-07 — SummerFi: Summer.fi FleetCommander — NAV Inflation via Empty-Ark Donation of Undervalued vgUSDC

**Incident summary:** 1. Summer.fi Lazy Summer FleetCommander prices shares from the sum of each ark's totalAssets() with no smoothing, donation resistance, or empty-ark gate. 2. One FleetA ark was a SiloManagedVault pointing at Silo vgUSDC, which still valued depegged Stream xUSD collateral near par. That made vgUSDC mintable far below the value the fleet would later attribute to it. 3. Attack (Morpho flash USDT + USDC): - Force liquidity out of Morpho-backed VaultV2 arks (forceDeallocate) so the later redeem can be served. - Mint cheap vgUSDC: USDT → xUSD (Uniswap V4) → vgUSDC (Balancer V3). - Deposit a dominant FleetA position at honest NAV (~64.8M USDC path). - Donate the cheap vgUSDC into the empty SiloManagedVault ark → Fleet NAV jumps. - Redeem inflated shares → drain other LPs' USDC. - Convert surplus USDC → DAI via Curve 3pool; repay Morpho. 4. Reproduced profit: 5,597,682.11 DAI (output.txt); PoC asserts > 5_000_000e18. Remaining ~0.4M of the public 6.02M figure came from a second fleet leg not in this PoC. Compounded by vgUSDC treating depegged xUSD as full-value collateral (oracle/asset-qualit

**Loss: ~5.60M DAI reproduced on FleetA (5597682112787981084159961 wei); full incident ~6.02M incl. FleetB.** Bug class: **vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | Ethereum / 25,471,347 / July 2026 |
| Chain / block | Ethereum / 25,471,347 / July 2026 |
| Vulnerable contract | FleetCommander A — 0x98C49e13bf99D7CAd8069faa2A370933EC9EcF17 |
| Attacker | 0x7BF716167B48CF527725722C6d79494b45B3BDCa |
| Attacker contract | 0x0514F827C129C16418a0933E03C99A6AF982FC61 |
| Attack tx | 0x0db528c44f23fc7fa4544684a2fab81096450a14aae8bc89f42cd0592d43da12 |
| Loss | ~5.60M DAI reproduced on FleetA (5597682112787981084159961 wei); full incident ~6.02M incl. FleetB |
| Bug class | vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-SummerFi_exp/SummerFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-SummerFi_exp" (rewrite)

1. Summer.fi Lazy Summer FleetCommander prices shares from the sum of each ark's totalAssets() with no smoothing, donation resistance, or empty-ark gate. 2. One FleetA ark was a SiloManagedVault pointing at Silo vgUSDC, which still valued depegged Stream xUSD collateral near par. That made vgUSDC mintable far below the value the fleet would later attribute to it. 3. Attack (Morpho flash USDT + USDC): - Force liquidity out of Morpho-backed VaultV2 arks (forceDeallocate) so the later redeem can be served. - Mint cheap vgUSDC: USDT → xUSD (Uniswap V4) → vgUSDC (Balancer V3). - Deposit a dominant FleetA position at honest NAV (~64.8M USDC path). - Donate the cheap vgUSDC into the empty SiloManagedVault ark → Fleet NAV jumps. - Redeem inflated shares → drain other LPs' USDC. - Convert surplus USDC → DAI via Curve 3pool; repay Morpho. 4. Reproduced profit: 5,597,682.11 DAI (output.txt); PoC asserts > 5_000_000e18. Remaining ~0.4M of the public 6.02M figure came from a second fleet leg not in this PoC. Compounded by vgUSDC treating depegged xUSD as full-value collateral (oracle/asset-qualit

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-SummerFi_exp`: loss ~5.60M DAI reproduced on FleetA (5597682112787981084159961 wei); full incident ~6.02M incl. FleetB; date Ethereum / 25,471,347 / July 2026.
- Registry classes: `vuln/defi/donation-attack · vuln/oracle/price-manipulation · vuln/defi/flash-loan-attack`.
