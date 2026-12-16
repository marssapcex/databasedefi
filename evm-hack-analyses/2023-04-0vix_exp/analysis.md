# 2023-04 — 0VIX Protocol: the oracle prices `ovGHST` from `vGHST.convertVGHST(1e18)` — a spot, balance-derived rate that a 1,656,000 GHST donation inflates ~72% — self-liquidating a leveraged vGHST debt seizes far more collateral than the debt is worth: ~$2.0M

**Incident summary:** **0VIX** is a Compound-V2 fork on Polygon: `Unitroller`/Comptroller `0x8849f1a0cB6b5D6076aB150546EddEe193754F1C` (impl `0xf29d0ae1A29C453df338C5eEE4f010CFe08bb3FF`), `PriceOracle` `0x1c312b14c129EabC4796b0165A2c470b659E5f01`, `ovGHST` market `0xE053A4014b50666ED388ab8CbB18D5834de0aB12`. It accepts **`vGHST`** (`0x51195e21BDaE8722B29919db56d95Ef51FaecA6C`, impl `0x450Ac5C7…A74F`) — Aavegotchi's auto-compounding GHST wrapper — as collateral, and prices `ovGHST`'s underlying from **`vGHST.convertVGHST(1e18)`**: a **spot, balance-derived** exchange rate equal to *total GHST backing ÷ shares*. Because that rate keys off the **live GHST balance held by the vGHST contract**, anyone can inflate it by simply **transferring (donating) GHST into vGHST** — no shares minted, per-share value jumps.

Attack (Polygon, block **42,054,768**, 28 Apr 2023, tx `0x10f2c28f5d6cd8d7b56210b4d5e0cece27e45a30808cd3d3443c05d4275bb008`; attacker EOA `0x4334f4Dee63623DC74E32e0fda9e7Fd86d723B47`):
1. flash-loans ~$22M of GHST/USDC/USDT across Aave V3, Aave V2 and Balancer;
2. deposits USDT as collateral and **borrows out every other 0VIX market** (oMATIC, oWBTC, oDAI, oWETH, oUSDC, oUSDT, oMATICX, ostMATIC, owstWETH) — draining pool liquidity;
3. builds a large **leveraged vGHST debt** position on an `Exploiter` contract (deposit USDC → borrow vGHST → re-deposit → re-borrow, 24×);
4. **donates 1,656,000 GHST into vGHST**, inflating the oracle price of the vGHST debt by ~72%;
5. **self-liquidates** the now-"underwater" vGHST debt against its USDC collateral — each liquidation repays cheap vGHST but, with the inflated price **and** liquidation incentive, seizes far more USDC collateral than the vGHST is worth;
6. redeems seized USDC, unwinds vGHST → GHST, repays all flash loans; **net ~$2.0M** (~1,453,546 USDC + ~584,445 USDT + ~9,566 GHST).

**Loss: ~$2.0M.** Bug class: **price-oracle manipulation — share-price (ERC-4626-style) donation/inflation of a balance-derived exchange rate used as a lending-market oracle**.

| Field | Value |
|---|---|
| Date | 2023-04-28 (fork block **42,054,768**) |
| Chain / block | Polygon |
| Vulnerable component | 0VIX oracle `0x1c312b14c129EabC4796b0165A2c470b659E5f01` pricing `ovGHST` via `vGHST.convertVGHST()` |
| Manipulated token | `vGHST` `0x51195e21BDaE8722B29919db56d95Ef51FaecA6C` (impl `0x450Ac5C7…A74F`) |
| Victim market | 0VIX `ovGHST` collateral market `0xE053A4014b50666ED388ab8CbB18D5834de0aB12` |
| Comptroller | `0x8849f1a0cB6b5D6076aB150546EddEe193754F1C` (impl `0xf29d0ae1…b3FF`) |
| Attacker EOA | `0x4334f4Dee63623DC74E32e0fda9e7Fd86d723B47` |
| Attack tx | `0x10f2c28f5d6cd8d7b56210b4d5e0cece27e45a30808cd3d3443c05d4275bb008` |
| Loss | **~$2.0M** |
| Bug class | `vGHST` donation inflates balance-derived oracle → self-liquidation drain |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *0vix_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "0vix_exp" (rewrite)

0VIX prices `ovGHST` from `vGHST.convertVGHST(1e18)`, which divides the contract's live GHST balance by shares — donatable. Flash-loan ~$22M across Aave V3/V2 and Balancer, drain all other markets with USDT collateral, build a 24× leveraged vGHST debt on `Exploiter`, donate **1,656,000 GHST** (~+72% price), self-liquidate the vGHST debt to seize far more USDC than repaid, unwind. Net **~$2.0M**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-0vix_exp` forks Polygon at block **42,054,768**:

- PoC: ~$22M flash loans → borrow all markets → 24× leveraged vGHST debt → donate 1,656,000 GHST → self-liquidate → **~1,453,546 USDC + ~584,445 USDT + ~9,566 GHST (~$2.0M)** (tx `0x10f2c28f…b008`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/governance/flash-loan-attack`.
