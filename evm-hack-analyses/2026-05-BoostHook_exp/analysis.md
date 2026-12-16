# 2026-05 — BoostHook: BoostHook Leveraged Long Exploit — Spot open without post-open solvency + MAX_LIQS_PER_BLOCK cascade cap

**Incident summary:** 1. BoostHook is a Uniswap v4 hook that lets users open leveraged long positions: user posts ETH collateral, the hook borrows more ETH from bonding-curve bands, swaps collateral + borrow → PERP, and stores debtETH / holdingTOKEN. 2. openLong() records the position from the spot swap output and the spot sqrtPriceX96 without a post-open solvency / debt-coverage check that would reject openings under same-tx manipulated marks (BoostHook.sol:479-531). 3. Auto-liquidation in afterSwap uses a TWAP health check (good against single dumps) but is hard-capped at MAX_LIQS_PER_BLOCK = 5 (BoostHook.sol:42, 614-635). 4. The attacker flash-loans 120 WETH from Morpho, manipulates the ETH/PERP v4 pool, opens nine 5× longs (ids 200–208), dumps PERP, and lets afterSwap liquidate only five. Four toxic positions remain; liquidations realize ~36.4 ETH new bad debt (floor 38.33 ETH total). The attacker keeps ~20.93 WETH after repaying Morpho. Two independent design choices combine: 1. Open path trusts spot. Leveraged buys settle against the live Uni v4 pool. An atomic flash loan can reprice PERP before ope

**Loss: ~20.9329 WETH attacker profit; ≥38.327 ETH realized totalBadDebtETH; ~34.9 ETH residual open totalDebtETH after the attack.** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/missing-check · vuln/logic/liquidation-logic**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25080847 (attack in 25080848) / 2026-05-13 |
| Chain / block | Ethereum mainnet / fork 25080847 (attack in 25080848) / 2026-05-13 |
| Vulnerable contract | BoostHook — 0x3DB1ebB71C735980D12422f153987d89f4d7EacC (Uniswap v4 hook) |
| Victim / pool | 0x6C6bE583c45075A5A3dA03f81c2874607AC111F8 |
| Attacker | 0xB0A019Dd22c363e82fA4f96AE1E4b993341f5104 |
| Attacker contract | 0xB64bFf7B5199aBCBb98fEe2Bf4014265fcA85a6D |
| Attack tx | 0xb45cc4d9c13c2c24b4bbf71db9e6f52ed24d174ad23ed2622a290289cebd3811 |
| Loss | ~20.9329 WETH attacker profit; ≥38.327 ETH realized totalBadDebtETH; ~34.9 ETH residual open totalDebtETH after the attack |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/missing-check · vuln/logic/liquidation-logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-BoostHook_exp/BoostHook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-BoostHook_exp" (rewrite)

1. BoostHook is a Uniswap v4 hook that lets users open leveraged long positions: user posts ETH collateral, the hook borrows more ETH from bonding-curve bands, swaps collateral + borrow → PERP, and stores debtETH / holdingTOKEN. 2. openLong() records the position from the spot swap output and the spot sqrtPriceX96 without a post-open solvency / debt-coverage check that would reject openings under same-tx manipulated marks (BoostHook.sol:479-531). 3. Auto-liquidation in afterSwap uses a TWAP health check (good against single dumps) but is hard-capped at MAX_LIQS_PER_BLOCK = 5 (BoostHook.sol:42, 614-635). 4. The attacker flash-loans 120 WETH from Morpho, manipulates the ETH/PERP v4 pool, opens nine 5× longs (ids 200–208), dumps PERP, and lets afterSwap liquidate only five. Four toxic positions remain; liquidations realize ~36.4 ETH new bad debt (floor 38.33 ETH total). The attacker keeps ~20.93 WETH after repaying Morpho. Two independent design choices combine: 1. Open path trusts spot. Leveraged buys settle against the live Uni v4 pool. An atomic flash loan can reprice PERP before ope

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-BoostHook_exp`: loss ~20.9329 WETH attacker profit; ≥38.327 ETH realized totalBadDebtETH; ~34.9 ETH residual open totalDebtETH after the attack; date Ethereum mainnet / fork 25080847 (attack in 25080848) / 2026-05-13.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/missing-check · vuln/logic/liquidation-logic`.
