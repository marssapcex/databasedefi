# 2026-08 — AjnaFinance: Ajna Finance — self-controlled liquidation via bucketTake / take accounting

**Incident summary:** Ajna is permissionless and oracle-free by design. Auction and bucket prices come only from the pool's own Fenwick/bucket state. An attacker who controls both sides of a liquidation — its own over-leveraged borrower *and* the taker that liquidates it — can bucketTake that borrower against a bucket whose quote deposit the attacker also owns, repay most of the debt at a self-chosen internal price, removeCollateral the awarded LP, take the residual, then as the borrower repayDebt(..., collateralAmountToPull, taker, ...) and pull the freed collateral out. On this cbETH/WETH pool the standing state at the fork already had borrower 0x02D329 in an active Dutch auction (debt 49.36 WETH, collateral 48.13 cbETH) and Fenwick bucket 2000 holding ~49.34 WETH of the attacker's own deposit. After bucketTake + take + repayDebt the taker holds 48.127 cbETH having spent only ~3.47 WETH. Net 44.653 ETH-eq. Same pattern hit syrupUSDC, wstETH, rETH, cbETH, WBTC, WETH/USDC, sDAI the same day. bucketTake, take, removeCollateral, and repayDebt are all plain public functions. The validate(...) staticcall seen

**Loss: ~$775K campaign across 7 Ajna ERC20 pools. This PoC is the cbETH/WETH instance: 48.127 cbETH seized for ~3.47 WETH paid, net 44.653 ETH-equivalent (~$124.8K) output.txt.** Bug class: **vuln/logic/liquidation-logic · vuln/oracle/missing-validation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,854,887 (attack−1) / 2026-08-28 |
| Chain / block | Ethereum / fork 25,854,887 (attack−1) / 2026-08-28 |
| Vulnerable contract | Ajna ERC20Pool (cbETH/WETH) — 0xad24FC773e125Edb223C38a39657cB64bc7C178e (logic impl 0x05bB4F63…21) |
| Victim / pool | Reported loss |
| Attacker | 0x6F2f5236b10FE7162Da077A2779f8b5f04b7827e |
| Attack tx | 0x12dfde527ef62882bfabb64362c9ae0e6bfb628363bd298d0d0956c9a114e4f5 (block 25,854,888) |
| Loss | ~$775K campaign across 7 Ajna ERC20 pools. This PoC is the cbETH/WETH instance: 48.127 cbETH seized for ~3.47 WETH paid, net 44.653 ETH-equivalent (~$124.8K) output.txt |
| Bug class | vuln/logic/liquidation-logic · vuln/oracle/missing-validation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-AjnaFinance_exp/AjnaFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-AjnaFinance_exp" (rewrite)

Ajna is permissionless and oracle-free by design. Auction and bucket prices come only from the pool's own Fenwick/bucket state. An attacker who controls both sides of a liquidation — its own over-leveraged borrower *and* the taker that liquidates it — can bucketTake that borrower against a bucket whose quote deposit the attacker also owns, repay most of the debt at a self-chosen internal price, removeCollateral the awarded LP, take the residual, then as the borrower repayDebt(..., collateralAmountToPull, taker, ...) and pull the freed collateral out. On this cbETH/WETH pool the standing state at the fork already had borrower 0x02D329 in an active Dutch auction (debt 49.36 WETH, collateral 48.13 cbETH) and Fenwick bucket 2000 holding ~49.34 WETH of the attacker's own deposit. After bucketTake + take + repayDebt the taker holds 48.127 cbETH having spent only ~3.47 WETH. Net 44.653 ETH-eq. Same pattern hit syrupUSDC, wstETH, rETH, cbETH, WBTC, WETH/USDC, sDAI the same day. bucketTake, take, removeCollateral, and repayDebt are all plain public functions. The validate(...) staticcall seen

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-AjnaFinance_exp`: loss ~$775K campaign across 7 Ajna ERC20 pools. This PoC is the cbETH/WETH instance: 48.127 cbETH seized for ~3.47 WETH paid, net 44.653 ETH-equivalent (~$124.8K) output.txt; date Ethereum / fork 25,854,887 (attack−1) / 2026-08-28.
- Registry classes: `vuln/logic/liquidation-logic · vuln/oracle/missing-validation · vuln/logic/missing-check`.
