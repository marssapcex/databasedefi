# 2026-03 — dTRINITYdLEND: dTRINITY dLEND — flash-premium divided by a 1-wei aToken supply inflates the cbBTC liquidity index

**Incident summary:** dLEND is an Aave V3.0.x fork. The attacker deposits 100 wei of cbBTC and withdraws 99, leaving one scaled unit output.txt:524, output.txt:568. A raw transfer of 0.8 cbBTC (80,000,000 sats) to the aToken adds cash and mints no shares output.txt:608. Then 150 flash loans of the aToken's cbBTC balance run output.txt:455, output.txt:10670. Each premium is ~5 bps of the balance and is divided by a total supply of about 1 underlying wei, so liquidityIndex moves from 1e27 output.txt:540 to 6,226,621.999999999999999999979728276 × 1e27 = 6226621999999999999999999979728276 output.txt:10675, the value the test pins as the on-chain index at block 24,676,808. Against that index the attacker deposits 7.72101004 cbBTC and borrows 257,328.632216555425511184 dUSD output.txt:10743. The LTV ceiling at the fork's oracle is 415,537.4897669 dUSD, and the borrow is under it output.txt:10741. testNetCostIsZero then withdraws the donated cbBTC and the collateral. Net cbBTC change is 0. The dUSD stays output.txt:36336, output.txt:36341. RECONSTRUCTED from the @Summary in test/dTRINITYdLEND_exp.sol. sources/ h

**Loss: 257,328.632216555425511184 dUSD borrowed and kept output.txt:456, output.txt:36341. Headline in the test is ~257,328 US$. Full-attack net cbBTC is 0 output.txt:36336.** Bug class: **vuln/arithmetic · vuln/defi · vuln/logic**.

| Field | Value |
|---|---|
| Date | Ethereum / fork parent 24,676,807 output.txt:460. A cbBTC oracle round on that fork has updatedAt 1,773,741,986 (2026-03-17 10:06:26 UTC) next to price 7372473744858 output.txt:36320 |
| Chain / block | Ethereum / fork parent 24,676,807 output.txt:460. A cbBTC oracle round on that fork has updatedAt 1,773,741,986 (2026-03-17 10:06:26 UTC) next to price 7372473744858 output.txt:36320 |
| Vulnerable contract | dLEND pool (Aave V3.0.x L2Pool proxy) 0x6598DaD18Bda89A0E58A1F427c8CeBc0dE90F153. aCBBTC 0x504D0Eacbf9ea5645A8A9da1b15f3708A5483AcC. sources/ is empty |
| Attacker | 0x08cfdff8ded5f1326628077f38d4f90df6417fd9 |
| Attacker contract | 0xba5e1e36b0305772d35509c694782fb9118d4ecc |
| Attack tx | Index inflation 0x8d33d688def03551cb77b0463f55ae5a670f5ebf3bbb5b8aa0e284c040ae7139. Borrow 0xbec4c8ae19c44990984fd41dc7dd1c9a22894adccf31ca6b61b5aa084fc33260 |
| Loss | 257,328.632216555425511184 dUSD borrowed and kept output.txt:456, output.txt:36341. Headline in the test is ~257,328 US$. Full-attack net cbBTC is 0 output.txt:36336 |
| Bug class | vuln/arithmetic · vuln/defi · vuln/logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-dTRINITYdLEND_exp/dTRINITYdLEND_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-dTRINITYdLEND_exp" (rewrite)

dLEND is an Aave V3.0.x fork. The attacker deposits 100 wei of cbBTC and withdraws 99, leaving one scaled unit output.txt:524, output.txt:568. A raw transfer of 0.8 cbBTC (80,000,000 sats) to the aToken adds cash and mints no shares output.txt:608. Then 150 flash loans of the aToken's cbBTC balance run output.txt:455, output.txt:10670. Each premium is ~5 bps of the balance and is divided by a total supply of about 1 underlying wei, so liquidityIndex moves from 1e27 output.txt:540 to 6,226,621.999999999999999999979728276 × 1e27 = 6226621999999999999999999979728276 output.txt:10675, the value the test pins as the on-chain index at block 24,676,808. Against that index the attacker deposits 7.72101004 cbBTC and borrows 257,328.632216555425511184 dUSD output.txt:10743. The LTV ceiling at the fork's oracle is 415,537.4897669 dUSD, and the borrow is under it output.txt:10741. testNetCostIsZero then withdraws the donated cbBTC and the collateral. Net cbBTC change is 0. The dUSD stays output.txt:36336, output.txt:36341. RECONSTRUCTED from the @Summary in test/dTRINITYdLEND_exp.sol. sources/ h

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-dTRINITYdLEND_exp`: loss 257,328.632216555425511184 dUSD borrowed and kept output.txt:456, output.txt:36341. Headline in the test is ~257,328 US$. Full-attack net cbBTC is 0 output.txt:36336; date Ethereum / fork parent 24,676,807 output.txt:460. A cbBTC oracle round on that fork has updatedAt 1,773,741,986 (2026-03-17 10:06:26 UTC) next to price 7372473744858 output.txt:36320.
- Registry classes: `vuln/arithmetic · vuln/defi · vuln/logic`.
