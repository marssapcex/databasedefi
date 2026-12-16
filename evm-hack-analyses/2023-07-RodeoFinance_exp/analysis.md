# 2023-07 — Rodeo Finance: `OracleTWAP` averages only the last **4 samples at 30-minute intervals** from a thin Camelot unshETH/WETH pair — poison all 4 over a multi-block sandwich to report unshETH at 4,219.27 ETH, then `Investor.earn()` borrows 400,000 USDC against zero collateral: 144.22 WETH (~$888K campaign)

**Incident summary:** Rodeo Finance let users borrow USDC against a leveraged unshETH LP strategy, pricing collateral (and health factor) with **`OracleTWAP`** (`0xf3721d8A2c051643e06BF2646762522FA66100dA`, Solidity v0.8.17), consumed by `Investor`/`InvestorActor` `0x8accf43Dd31DfCd4919cc7d65912A475BfA60369`. The oracle **averages only the last 4 samples taken at 30-minute intervals** (lines 11-14, 44), and the spot price came from a **thin Camelot V2 unshETH/WETH pair** (`0x29fC01f04032c76cA40f353c7dF685f4444c15eD`) — cheap to move. At the PoC's fork block the oracle's `latestAnswer()` already returns `4219270877931510930757` — **4,219.27 ETH per unshETH** (a token worth ~1 ETH) — proof the TWAP was pre-poisoned across prior txs.

Attack (Arbitrum, fork block **110,043,452**, **11 July 2023**, final tx `0xb1be5dee3852c818af742f5dd44def285b497ffc5c2eda0d893af542a09fb25a`; TWAP-poisoning txs `0x5f1663…ac7c`, `0x9a4622…65a2e`; attacker EOA `0x2f3788f2396127061c46fc07bd0fcb91faace328`, contract `0xe9544ee39821f72c4fc87a5588522230e340aa54`; Rodeo USDC pool `0x0032F5E1520a66C6E572e96A11fBF54aea26f9bE`, unshETH `0x0Ae38f7E10A43B5b2fB064B42a2f4514cbA909ef`):
1. `Investor.earn(...)` **borrows 400,000 USDC** with **zero collateral** (`amt = 0`) — routed USDC → WETH → unshETH into the strategy; `InvestorActor.life()` values the ~105.7 unshETH LP shares at the inflated TWAP, so health passes (collateral 4.46e23 ≥ scaled borrow 3.999e23);
2. the internal USDC → WETH → unshETH swap **pumps the Camelot pair** in the attacker's favor;
3. the attacker **dumps their pre-acquired 47.29 unshETH** into the pumped pair for **97.41 WETH**; rest via Uniswap V3 + Balancer flash loan;
4. net **+144.22 WETH** this tx; ~**472 ETH (~$888K)** across the campaign.

**Loss: ~$888K (~472 ETH).** Bug class: **oracle manipulation — short, low-resolution TWAP over a thin AMM pair used for borrow-collateral pricing**.

| Field | Value |
|---|---|
| Date | July 11, 2023 (fork block **110,043,452**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `OracleTWAP` `0xf3721d8A2c051643e06BF2646762522FA66100dA` (v0.8.17) via `Investor` `0x8accf43D…0369` |
| Victim | Rodeo USDC pool `0x0032F5E1…f9bE` + Camelot unshETH/WETH `0x29fC01f0…5eD` |
| Attacker | EOA `0x2f3788f2…e328` / contract `0xe9544ee3…aa54` |
| Final attack tx | `0xb1be5dee3852c818af742f5dd44def285b497ffc5c2eda0d893af542a09fb25a` |
| Loss | **+144.22 WETH this tx (~$888K campaign)** |
| Bug class | 4-sample 30-min TWAP poisoning |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RodeoFinance_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RodeoFinance_exp" (rewrite)

Pre-poisoned TWAP (unshETH = 4,219 ETH) → zero-collateral 400,000 USDC borrow → pump Camelot pair → dump 47.29 unshETH for 97.41 WETH → **+144.22 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-RodeoFinance_exp` forks Arbitrum at block **110,043,452**:

- PoC: `latestAnswer()` = `4219270877931510930757`; borrow 400,000 USDC; **+144.22 WETH** (tx `0xb1be5dee…f25a`).
- Registry notes: classes `vuln/oracle/manipulable-twap · vuln/governance/flash-loan-attack`.
