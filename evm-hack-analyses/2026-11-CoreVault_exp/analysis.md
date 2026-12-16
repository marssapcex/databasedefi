# 2026-11 — CoreVault: redemption pays the Pancake spot when the WBNB window is empty

**Incident summary:** The incident transaction is a contract creation. The constructor flash-borrows WBNB, sells it into the Pancake WBNB/USDT pair, and redeems a CoreVault position in the same transaction. redeemPrincipal converts the USD principal into BNB with OracleLib.getAccountingPrices. That function writes the current Pancake spot into wbnbAvgWindow and then uses the window average. The window stores one sample every three minutes, and an empty window returns the spot itself. A spot that was just moved by the constructor therefore becomes the redemption price. Treasury.payoutBnb pulls whatever the treasury does not already hold from InsurancePool.withdrawReserve. The three-source median in _selectWbnbPerUsd is not the function this redemption calls. The accounting path never consults the TWAP. getAccountingPrices pushes the live spot, then reads the average. _avgTimeWindow returns that spot when the window has never been filled. _redeemPrincipalCore multiplies the USD principal by that rate and asks the treasury to pay BNB. 1. Do not let getAccountingPrices treat an empty or just-written window as

**Loss: 259.092783959966824034 BNB leaves InsurancePool. The attacker keeps 160.257898629710162994 BNB after unwinding the swap.** Bug class: **vuln/oracle/spot-price · vuln/defi/price-manipulation**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork block 131,507,809 / 2026-11-03 |
| Chain / block | BNB Chain / fork block 131,507,809 / 2026-11-03 |
| Vulnerable contract | InsurancePool 0xf40e0d525003fb6c6a9a7d79734a87a465053df1 |
| Victim / pool | 0xf40e0d525003fb6c6a9a7d79734a87a465053df1 |
| Attacker | 0xd3565b191b28b49cc517189b984dacdb1ff05304 |
| Attack tx | 0x072a10a579e2a8afa26a681205a2aaaa38f74bcb9d1064b12bd9e9ebe2c598b3, creation, block 131,507,810 |
| Loss | 259.092783959966824034 BNB leaves InsurancePool. The attacker keeps 160.257898629710162994 BNB after unwinding the swap |
| Bug class | vuln/oracle/spot-price · vuln/defi/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-CoreVault_exp/CoreVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-CoreVault_exp" (rewrite)

The incident transaction is a contract creation. The constructor flash-borrows WBNB, sells it into the Pancake WBNB/USDT pair, and redeems a CoreVault position in the same transaction. redeemPrincipal converts the USD principal into BNB with OracleLib.getAccountingPrices. That function writes the current Pancake spot into wbnbAvgWindow and then uses the window average. The window stores one sample every three minutes, and an empty window returns the spot itself. A spot that was just moved by the constructor therefore becomes the redemption price. Treasury.payoutBnb pulls whatever the treasury does not already hold from InsurancePool.withdrawReserve. The three-source median in _selectWbnbPerUsd is not the function this redemption calls. The accounting path never consults the TWAP. getAccountingPrices pushes the live spot, then reads the average. _avgTimeWindow returns that spot when the window has never been filled. _redeemPrincipalCore multiplies the USD principal by that rate and asks the treasury to pay BNB. 1. Do not let getAccountingPrices treat an empty or just-written window as

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-CoreVault_exp`: loss 259.092783959966824034 BNB leaves InsurancePool. The attacker keeps 160.257898629710162994 BNB after unwinding the swap; date BNB Chain / fork block 131,507,809 / 2026-11-03.
- Registry classes: `vuln/oracle/spot-price · vuln/defi/price-manipulation`.
