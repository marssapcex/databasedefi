# 2026-07 — PerpetualProtocol: Perpetual Protocol (Curie) Exploit — Missing Access Control on OrderBook.updateFundingGrowthAndLiquidityCoefficientInFundingPayment()

**Incident summary:** Perpetual Protocol V2 ("Curie") is a perpetual-futures DEX that reuses Uniswap V3's concentrated-liquidity math as its virtual AMM. Its OrderBook contract tracks each liquidity maker's cached "time-weighted premium" (twPremium) checkpoints so that funding payments can be settled lazily. Every state-mutating OrderBook function that is meant to be called only by a trusted internal contract carries a caller check — except one: updateFundingGrowthAndLiquidityCoefficientInFundingPayment(), whose only intended caller is the market's Exchange contract, has no check at all. The attacker, in a single CREATE-only transaction, against two independent Perpetual Protocol V2 deployments (both trading a vETH market on Optimism) in one shot: 1. Calls ClearingHouse.addLiquidity() with a dust order — base = 2, quote = 1 wei (output.txt:1576) — just to create a maker OpenOrder entry the OrderBook will track funding-growth checkpoints for. 2. Calls the unguarded OrderBook.updateFundingGrowthAndLiquidityCoefficientInFundingPayment() directly (not through Exchange), passing a fabricated twPremiumX96 = 10^

**Loss: 3,062.213107 USDC.e (=$3,062.21) drained in this single transaction.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | Optimism (chainId 10) / block 154,311,432 (tx index 12) / 2026-07-16 17:07:21 UTC |
| Chain / block | Optimism (chainId 10) / block 154,311,432 (tx index 12) / 2026-07-16 17:07:21 UTC |
| Vulnerable contract | OrderBook — two independent Perpetual-Protocol-V2 (Curie) deployments, both trading a vETH market: proxy 0x772F48F073c1f328C264619fc3bbA28e3efdEfb0 → impl 0xa0D9966de6dcb7982dC9a1bd7A6087f6F3eDD928 (market #1), and proxy 0x4E26b6815d82BAa6B8c15Fe4ffB646dFb4b474c7 → impl 0x6bA44773CC1388605F57e7C3730f8Aff70773E5A (market #2) |
| Victim / pool | Vault #1 0x28bB48207C761eeD2A4aA9249083c429c719AaDB (drained 71.777612 USDC.e) and Vault #2 0xf127fdb858F009938B4530aAC37E5Bc8e9a09C28 (drained 2,990.435495 USDC.e) |
| Attacker | 0x957c6cF5E0F69597dB7A8065c94af1A48aBCA47d |
| Attacker contract | live: 0x164d9FF105c27592AEA54cc19e857133802fA78C (to == null, CREATE deployment); PoC redeploy lands at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f under Foundry's test nonce (output.txt:1571) |
| Attack tx | 0xb0a8a3cc76fb17bf965ab1dee3b76b62f79ca72def31e12f8ad8b1711625df08 |
| Loss | 3,062.213107 USDC.e (=$3,062.21) drained in this single transaction |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-PerpetualProtocol_exp/PerpetualProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-PerpetualProtocol_exp" (rewrite)

Perpetual Protocol V2 ("Curie") is a perpetual-futures DEX that reuses Uniswap V3's concentrated-liquidity math as its virtual AMM. Its OrderBook contract tracks each liquidity maker's cached "time-weighted premium" (twPremium) checkpoints so that funding payments can be settled lazily. Every state-mutating OrderBook function that is meant to be called only by a trusted internal contract carries a caller check — except one: updateFundingGrowthAndLiquidityCoefficientInFundingPayment(), whose only intended caller is the market's Exchange contract, has no check at all. The attacker, in a single CREATE-only transaction, against two independent Perpetual Protocol V2 deployments (both trading a vETH market on Optimism) in one shot: 1. Calls ClearingHouse.addLiquidity() with a dust order — base = 2, quote = 1 wei (output.txt:1576) — just to create a maker OpenOrder entry the OrderBook will track funding-growth checkpoints for. 2. Calls the unguarded OrderBook.updateFundingGrowthAndLiquidityCoefficientInFundingPayment() directly (not through Exchange), passing a fabricated twPremiumX96 = 10^

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-PerpetualProtocol_exp`: loss 3,062.213107 USDC.e (=$3,062.21) drained in this single transaction; date Optimism (chainId 10) / block 154,311,432 (tx index 12) / 2026-07-16 17:07:21 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/logic/incorrect-state-transition`.
