# 2026-11 — MORE: MORE Markets — flash loan borrows at a stale e-mode category

**Incident summary:** MORE is an Aave V3 fork. Pool.flashLoan copies the borrower's e-mode category into the flash-loan parameters before it runs the callback. A flash loan opened with interestRateMode = 2 does not ask for the tokens back. After the callback it books them as variable debt, and it checks that debt against the copied category. The helper's callback calls setUserEMode(0) before that booking. The borrow is still allowed at the e-mode loan-to-value. liquidationCall then reads the live category, which is 0, so the position is under the normal liquidation threshold. Liquidation burns the ankrFLOW collateral and repays only as much WFLOW as that collateral covers. The unpaid WFLOW stays with the borrower and is withdrawn from the reserve. One round of the traced call borrows 17,805,278.511233457984911430 WFLOW against 15,000,000 ankrFLOW, repays 17,318,726.216895982259318145 WFLOW, and seizes 14,915,094.339622641509433962 ankrFLOW. The helper repeats that on a fresh borrower until 4,547,469.353476318970231022 WFLOW has reached the attacker. Pool.flashLoan snapshots the category, then FlashLoanLog

**Loss: 4,547,469.353476318970231022 WFLOW to the attacker in this transaction. The aWFLOW reserve falls by 5,924,534.690155713161770772 WFLOW. Blockaid put the whole incident, across about eleven transactions, near $308K.** Bug class: **vuln/logic/stale-parameter · vuln/defi/liquidation**.

| Field | Value |
|---|---|
| Date | Flow EVM / fork block 85,326,750 / 2026-11-16 |
| Chain / block | Flow EVM / fork block 85,326,750 / 2026-11-16 |
| Vulnerable contract | mFlowWFLOW aToken 0x02bf4bd075c1b7c8d85f54777eaaa3638135c059 |
| Victim / pool | MORE Pool 0xbc92aac2dbbf42215248b5688eb3d3d2b32f2c8d, proxy to Pool 0x91eb147463a84112a57dad27a180cdfdd628806b |
| Attacker | 0xe1ea6f2365215389f9dcd50a51c974313bf6785c |
| Attack tx | 0xdf9e3ed4858103569f684166d9833e1980b6ba96334c9a8ec172b4e2aa1d15d8, block 85,326,751 |
| Loss | 4,547,469.353476318970231022 WFLOW to the attacker in this transaction. The aWFLOW reserve falls by 5,924,534.690155713161770772 WFLOW. Blockaid put the whole incident, across about eleven transactions, near $308K |
| Bug class | vuln/logic/stale-parameter · vuln/defi/liquidation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-MORE_exp/MORE_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-MORE_exp" (rewrite)

MORE is an Aave V3 fork. Pool.flashLoan copies the borrower's e-mode category into the flash-loan parameters before it runs the callback. A flash loan opened with interestRateMode = 2 does not ask for the tokens back. After the callback it books them as variable debt, and it checks that debt against the copied category. The helper's callback calls setUserEMode(0) before that booking. The borrow is still allowed at the e-mode loan-to-value. liquidationCall then reads the live category, which is 0, so the position is under the normal liquidation threshold. Liquidation burns the ankrFLOW collateral and repays only as much WFLOW as that collateral covers. The unpaid WFLOW stays with the borrower and is withdrawn from the reserve. One round of the traced call borrows 17,805,278.511233457984911430 WFLOW against 15,000,000 ankrFLOW, repays 17,318,726.216895982259318145 WFLOW, and seizes 14,915,094.339622641509433962 ankrFLOW. The helper repeats that on a fresh borrower until 4,547,469.353476318970231022 WFLOW has reached the attacker. Pool.flashLoan snapshots the category, then FlashLoanLog

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-MORE_exp`: loss 4,547,469.353476318970231022 WFLOW to the attacker in this transaction. The aWFLOW reserve falls by 5,924,534.690155713161770772 WFLOW. Blockaid put the whole incident, across about eleven transactions, near $308K; date Flow EVM / fork block 85,326,750 / 2026-11-16.
- Registry classes: `vuln/logic/stale-parameter · vuln/defi/liquidation`.
