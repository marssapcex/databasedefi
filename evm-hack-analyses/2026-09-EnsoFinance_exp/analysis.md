# 2026-09 — EnsoFinance: Enso Finance strategy vault — short Uni V3 TWAP overvalues FARM deposits

**Incident summary:** The Enso strategy vault mints deposit shares as: mint = amountAddedValue * totalSupply / valueBefore Valuation runs EnsoOracle → per-item estimators → Uniswap V3 TWAP (pool.observe). The FARM item is priced off an imbalanced, thinly-observed V3 pool with a short, per-pool TWAP window (trace: observe(uint32[]) selector 0x883bdbfd), so it prints ~9× the V2 market. Attacker (1 ETH capital): 1. Buys 268.42 FARM for 0.6828 WETH on the correctly-priced Uni V2 WETH/FARM pair. 2. controller.deposit(strategy, router, 0, 0, abi.encode(Call[{settleTransferFrom(FARM, this, strategy)}])) — permissionless. Oracle credits the FARM at several ETH. 3. controller.withdrawWETH burns the inflated shares; GenericRouter transferFroms the strategy's real UNI / AAVE / MKR to the attacker (amounts from the live tx). 4. Sells those tokens back to WETH, unwraps. Net 5.277 ETH in the PoC. Controller/oracle impls are unverified; signatures are 4-byte-matched from the trace (deposit=0x71b8dc69, withdrawWETH=0x716e2615, settleTransferFrom=0xc5067ad4). RECONSTRUCTED from 4-byte-matched calls + trace (controller/ora

**Loss: Headline ~5.6 ETH spot of UNI/AAVE/MKR pulled, net of 0.683 WETH spent on FARM. PoC realizes 5.277209113875295697 ETH after sale slippage output.txt.** Bug class: **vuln/oracle/manipulable-twap · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,934,826 / 2026-09-09 |
| Chain / block | Ethereum / fork 25,934,826 / 2026-09-09 |
| Vulnerable contract | Strategy vault proxy 0x890ed1Ee…5942 · StrategyController 0x173cAe63…bE8 · EnsoOracle 0xAb7505eB…DC0 |
| Attacker | 0x3196398321D77a2511d369DCB6eCa9d2aD87b73A (contract-creation exploit) |
| Attack tx | 0x63fbfc4b47e810d604dbdab0db35b17366f421337d8c60955eb81cd5d6071ad3 (block 25,934,827) |
| Loss | Headline ~5.6 ETH spot of UNI/AAVE/MKR pulled, net of 0.683 WETH spent on FARM. PoC realizes 5.277209113875295697 ETH after sale slippage output.txt |
| Bug class | vuln/oracle/manipulable-twap · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-EnsoFinance_exp/EnsoFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-EnsoFinance_exp" (rewrite)

The Enso strategy vault mints deposit shares as: mint = amountAddedValue * totalSupply / valueBefore Valuation runs EnsoOracle → per-item estimators → Uniswap V3 TWAP (pool.observe). The FARM item is priced off an imbalanced, thinly-observed V3 pool with a short, per-pool TWAP window (trace: observe(uint32[]) selector 0x883bdbfd), so it prints ~9× the V2 market. Attacker (1 ETH capital): 1. Buys 268.42 FARM for 0.6828 WETH on the correctly-priced Uni V2 WETH/FARM pair. 2. controller.deposit(strategy, router, 0, 0, abi.encode(Call[{settleTransferFrom(FARM, this, strategy)}])) — permissionless. Oracle credits the FARM at several ETH. 3. controller.withdrawWETH burns the inflated shares; GenericRouter transferFroms the strategy's real UNI / AAVE / MKR to the attacker (amounts from the live tx). 4. Sells those tokens back to WETH, unwraps. Net 5.277 ETH in the PoC. Controller/oracle impls are unverified; signatures are 4-byte-matched from the trace (deposit=0x71b8dc69, withdrawWETH=0x716e2615, settleTransferFrom=0xc5067ad4). RECONSTRUCTED from 4-byte-matched calls + trace (controller/ora

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-EnsoFinance_exp`: loss Headline ~5.6 ETH spot of UNI/AAVE/MKR pulled, net of 0.683 WETH spent on FARM. PoC realizes 5.277209113875295697 ETH after sale slippage output.txt; date Ethereum / fork 25,934,826 / 2026-09-09.
- Registry classes: `vuln/oracle/manipulable-twap · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker · vuln/logic/price-calculation`.
