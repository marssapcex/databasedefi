# 2022-11 — Abracadabra / Kashi Cauldron: `borrow()` checks the stale cached `exchangeRate` while `liquidate()` refreshes it — borrow 800,000 MIM against a 0.3880 rate, self-liquidate at 0.5335 for the 12.5% bonus, keep 99,017.79 MIM

**Incident summary:** The **Abracadabra / Kashi `Cauldron`** xSUSHI market — clone `0xbb02A884621FB8F5BFd263A67F58B65df5b090f3` via master `CauldronMediumRiskV1` `0x4a9Cb5D0B755275Fd188f87c0A8DF531B0C7c7D2` (Solidity v0.6.12+commit.27d51765) — uses **two different snapshots of the same exchange rate** within one transaction: `borrow()` checks solvency against the **cached** `exchangeRate` storage variable (via the `solvent` modifier), while `liquidate()` first calls `updateExchangeRate()` to pull a **fresh** rate from the oracle and then liquidates against it. At the fork block (Ethereum, block **15,928,289**, 8 November 2022, `block.timestamp` `0x636ad7b3`) the cached rate was **0.3880** while the live oracle rate was **0.5335** — a **37.5% gap** (the xSUSHI/USD oracle had moved but `exchangeRate` had not been refreshed).

Attack (original tx `0x3d163bfbec5686d428a6d43e45e2626a220cc4fcfac7620c620b82c1f2537c78`; PoC harness `ContractTest`):
1. flash-borrow **450,000 xSUSHI** (`0x8798249c2E607446EfB7Ad49eC89dD1865Ff4272`) from **BentoBoxV1** `0xF5BCE5077908a1b7370B9ae04AdC565EBd643966`;
2. deposit **420,000 xSUSHI** as collateral and **`borrow()` 800,000 MIM** (`0x99D8a9C45b2ecA8864373A26D1459e3Dff1e17F3`) — solvent against the *stale* 0.3880 rate (requirement 310,531 ≤ 315,000 collateral budget), so the borrow succeeds;
3. call `updateExchangeRate()` — `exchangeRate` jumps to **0.5335**; the attacker's own position is now **insolvent** (requirement 427,044 > 315,000);
4. call **`liquidate()` on themselves** with `to = msg.sender = borrower`. `liquidate()` has **no trailing solvency check** and freely lets the liquidator, recipient and borrower be the same address: they repay only **680,000** of their 783,387 borrow-part and seize **417,003 xSUSHI** collateral at a **12.5% liquidation bonus** — all back to themselves;
5. withdraw the seized xSUSHI (417,003) and the leftover borrowed MIM (105,232) from BentoBox, buy back the 3,221 xSUSHI flash-loan shortfall with 6,214 MIM, and repay the flash loan (450,225 xSUSHI).

Net: the attacker keeps **99,017.79 MIM** while leaving **103,387 MIM of debt-part unpaid** and never becoming solvent again — the protocol's MIM reserve eats the loss. **Loss: ~99,017.79 MIM (≈$99K)** extracted from the xSUSHI Cauldron's liquidity in a single flash-loaned transaction. Bug class: **stale / inconsistent oracle exchange rate + missing post-liquidation solvency invariant → profitable self-liquidation**.

| Field | Value |
|---|---|
| Date | 8 November 2022 (block **15,928,289**, ts `0x636ad7b3` = 2022-11-08 22:26:59 UTC) |
| Chain / block | Ethereum |
| Vulnerable contract | `CauldronMediumRiskV1` (xSUSHI cauldron clone) `0xbb02A884621FB8F5BFd263A67F58B65df5b090f3`; master `0x4a9Cb5D0B755275Fd188f87c0A8DF531B0C7c7D2` |
| Victim / collateral | BentoBoxV1 `0xF5BCE5077908a1b7370B9ae04AdC565EBd643966`; MIM `0x99D8a9C45b2ecA8864373A26D1459e3Dff1e17F3`; xSUSHI `0x8798249c2E607446EfB7Ad49eC89dD1865Ff4272` |
| Attacker | original tx abuser; PoC harness `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x3d163bfbec5686d428a6d43e45e2626a220cc4fcfac7620c620b82c1f2537c78` |
| Loss | **~99,017.79 MIM (≈$99K)** |
| Bug class | Stale oracle exchange rate + missing post-liquidation solvency invariant → self-liquidation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Kashi_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Kashi_exp" (rewrite)

The Abracadabra `Cauldron` lending market uses **two different snapshots of the same exchange rate** within one transaction: `borrow()` checks solvency against the **cached** `exchangeRate` storage variable (via the `solvent` modifier), while `liquidate()` first calls `updateExchangeRate()` to pull a **fresh** rate from the oracle, then liquidates against that fresh rate. At the fork block the cached rate was **0.3880** while the live oracle rate was **0.5335** — a **37.5% gap**. The attacker exploited that gap in a position they fully control:

1. Flash-borrow **450,000 xSUSHI** from BentoBox.
2. Deposit **420,000 xSUSHI** as collateral and `borrow()` **800,000 MIM** — solvent against the *stale* 0.3880 rate (requirement 310,531 ≤ 315,000 budget).
3. Call `updateExchangeRate()` — rate → **0.5335**; the position is now insolvent (427,044 > 315,000).
4. Call **`liquidate()` on themselves** with `to = msg.sender = borrower`. `liquidate()` has **no trailing solvency check**; repay only 680,000 of 783,387 and seize **417,003 xSUSHI** collateral at a **12.5%** liquidation bonus — all back to themselves.
5. Withdraw seized xSUSHI and leftover MIM (105,232), buy back the 3,221 xSUSHI shortfall with 6,214 MIM, repay the 450,225 xSUSHI flash loan.

Net: **99,017.79 MIM** kept while **103,387 MIM of debt-part is left unpaid**; the protocol's MIM reserve eats the loss.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-Kashi_exp` forks Ethereum at block **15,928,289**:

- PoC: BentoBox flash loan 450,000 xSUSHI → deposit 420,000 xSUSHI, borrow 800,000 MIM at stale 0.3880 → `updateExchangeRate()` → 0.5335 → self-liquidate 417,003 xSUSHI at 12.5% bonus → repay → **99,017.79 MIM** kept (tx `0x3d163bfb…7c78`).
- Registry notes: v0.6.12+commit.27d51765; bug class "stale / inconsistent oracle exchange rate + missing post-liquidation solvency invariant → profitable self-liquidation".
