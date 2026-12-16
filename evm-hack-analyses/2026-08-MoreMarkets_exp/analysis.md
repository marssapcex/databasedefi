# 2026-08 — MoreMarkets: More Markets (Flow EVM) — Ankr bonded LST + 97% E-mode drains the WFLOW reserve

**Incident summary:** 1. More Markets is an Aave v3 fork on Flow EVM. ANKRFLOW and WFLOW sit in MOST Mode / E-mode category 1 with 97% LTV / 97.5% LT. 2. AaveOracle.getAssetPrice returns the ANKRFLOW aggregator latestAnswer() with no LST/WFLOW exchange-rate sanity check. At the fork the feed prints ANKRFLOW $0.03290659 vs WFLOW $0.02742558 (~20% premium), i.e. the Ankr ratio feed × FLOW. 3. The attacker helper flashes 5,000 ANKRFLOW from the 1-bp UniV3 pool, loops aFLOWEVMb.lockShares / unlockShares + UniV3 swaps to scale an ANKRFLOW inventory, then setUserEMode(1), supplies 13.31M ANKRFLOW, and borrows the entire 15.49M WFLOW reserve in two borrows (5.67M + 9.82M). 4. This PoC forks one block before the drain and replays the live helper calldata. Trace: reserve 15,488,124.145 → 0 WFLOW; helper +9,819,641.048 native FLOW (last borrow unwrapped) (output.txt). Verified AaveOracle (sources/AaveOracle_7287f1): ANKRFLOW's source 0xb9C94fC6… is a ratio adapter: getRatioFor(ANKRFLOW) * FLOW/USD. The oracle accepts any positive answer. Combined with E-mode 97% LTV on the Pool: setUserEMode(1) switches the helper

**Loss: 15,488,124.145 WFLOW emptied from mFlowWFLOW (~$9.3M detector impact at Blockaid's print). Helper keeps 9,819,641.048 native FLOW after unwrapping the last borrow plus 13,307,608.86 aANKRFLOW collateral left in the pool..** Bug class: **vuln/oracle/wrong-feed · vuln/oracle/missing-validation · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Flow EVM (chainId 747) / fork 76,986,327 / 2026-08-31 |
| Chain / block | Flow EVM (chainId 747) / fork 76,986,327 / 2026-08-31 |
| Vulnerable contract | More Markets Pool proxy 0xbC92aaC2…2c8d → impl Pool (sources/Pool_91eB14); pricing via AaveOracle (sources/AaveOracle_7287f1) |
| Victim / pool | mFlowWFLOW 0x02BF4bd0…c059 |
| Attacker | 0xa1E4B05F…A7Cc |
| Attack tx | 0x2b2e6ea6cc7dabeec83941abfdc22dd7fa53a58f327af0fccb73a0ed8a3f66c9 @ block 76,986,328 |
| Loss | 15,488,124.145 WFLOW emptied from mFlowWFLOW (~$9.3M detector impact at Blockaid's print). Helper keeps 9,819,641.048 native FLOW after unwrapping the last borrow plus 13,307,608.86 aANKRFLOW collateral left in the pool. |
| Bug class | vuln/oracle/wrong-feed · vuln/oracle/missing-validation · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-MoreMarkets_exp/2026-08-MoreMarkets_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-MoreMarkets_exp" (rewrite)

1. More Markets is an Aave v3 fork on Flow EVM. ANKRFLOW and WFLOW sit in MOST Mode / E-mode category 1 with 97% LTV / 97.5% LT. 2. AaveOracle.getAssetPrice returns the ANKRFLOW aggregator latestAnswer() with no LST/WFLOW exchange-rate sanity check. At the fork the feed prints ANKRFLOW $0.03290659 vs WFLOW $0.02742558 (~20% premium), i.e. the Ankr ratio feed × FLOW. 3. The attacker helper flashes 5,000 ANKRFLOW from the 1-bp UniV3 pool, loops aFLOWEVMb.lockShares / unlockShares + UniV3 swaps to scale an ANKRFLOW inventory, then setUserEMode(1), supplies 13.31M ANKRFLOW, and borrows the entire 15.49M WFLOW reserve in two borrows (5.67M + 9.82M). 4. This PoC forks one block before the drain and replays the live helper calldata. Trace: reserve 15,488,124.145 → 0 WFLOW; helper +9,819,641.048 native FLOW (last borrow unwrapped) (output.txt). Verified AaveOracle (sources/AaveOracle_7287f1): ANKRFLOW's source 0xb9C94fC6… is a ratio adapter: getRatioFor(ANKRFLOW) * FLOW/USD. The oracle accepts any positive answer. Combined with E-mode 97% LTV on the Pool: setUserEMode(1) switches the helper

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-MoreMarkets_exp`: loss 15,488,124.145 WFLOW emptied from mFlowWFLOW (~$9.3M detector impact at Blockaid's print). Helper keeps 9,819,641.048 native FLOW after unwrapping the last borrow plus 13,307,608.86 aANKRFLOW collateral left in the pool.; date Flow EVM (chainId 747) / fork 76,986,327 / 2026-08-31.
- Registry classes: `vuln/oracle/wrong-feed · vuln/oracle/missing-validation · vuln/logic/price-calculation`.
