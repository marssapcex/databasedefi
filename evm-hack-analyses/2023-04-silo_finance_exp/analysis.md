# 2023-04 — Silo Finance: a donation to an empty WETH market pushes its borrow utilization to ~1e13, saturating `rcomp` at 6.5536e22 — the dust 1e5-wei WETH deposit (`0xcB3B87…197C` `BaseSilo`) is then re-valued at ~6.55e27 of collateral, passing the solvency check to borrow the entire 450,000 XAI market

**Incident summary:** **Silo** (`BaseSilo` `0xcB3B879aB11F825885d5aDD8Bf3672596d35197C`, `InterestRateModel` `0x7e9e7ea94e1ff36e216a703D6D66eCe356a5fd44`, Solidity v0.8.13, optimizer 200 runs) holds several markets (WETH, LINK, XAI, …) sharing collateral. Its borrow-solvency check `_validateBorrowAfter` → `Solvency.calculateLTVs` values collateral at its **interest-inflated** amount using a per-asset compounded rate `rcomp` derived from **utilization = totalBorrowAmount / totalDeposits**; `rcomp` is capped only at `RCOMP_MAX = 2**16 × 1e18`, letting it blow up under extreme utilization. The attacker manufactures that extreme state **for free**:
1. **deposits 1e5 wei of WETH** (dust) as interest-earning collateral, then **donates 1 WETH directly** to the Silo — the donation is not booked as a deposit, so `totalDeposits` stays 1e5 wei while the real balance is ~1 WETH;
2. a second account deposits **545 LINK** as collateral-only (un-borrowable) and **borrows 1 WETH** — a ~1e13 utilization;
3. on the next block the WETH `rcomp` saturates to **6.5536e22**: the dust WETH deposit is re-valued **1e5 × rcomp ≈ 6.55e27** of collateral — far more than the whole XAI market holds.

Attack (Ethereum mainnet, fork block **17,139,470**, 27 April 2023; post-disclosure **bugfix review** PoC, no live tx — caught and fixed via Immunefi before exploitation; attacker contracts `SiloBugFixReview` `0x5615dEB7…b72f` + `OtherAccount` `0x104fBc016F4bb334D775a19E8A6510109AC63E00`): once `rcomp` is saturated, the attacker **borrows the entire XAI market — 450,000 XAI** — and the post-borrow solvency check still passes. The PoC gates itself on the WETH market having zero prior deposits and borrows (empty market). Protocol parameters: `protocolShareFee` 10%, `entryFee` 0, XAI balance 450,000.

**Loss: 450,000 XAI (entire market) for ~$0.** Bug class: **logic error/accounting inconsistency — borrow solvency uses an interest-rate-contaminated collateral value, and the rate is donation-inflatable, allowing a near-unlimited borrow**.

| Field | Value |
|---|---|
| Date | April 27, 2023 (fork block **17,139,470**) — disclosed/fixed pre-exploit |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | `BaseSilo` `0xcB3B879aB11F825885d5aDD8Bf3672596d35197C`; `InterestRateModel` `0x7e9e7ea94e1ff36e216a703D6D66eCe356a5fd44` (v0.8.13, opt 200) |
| Victim market | XAI market (450,000 XAI) |
| Attacker contracts | `SiloBugFixReview` `0x5615dEB7…b72f`; `OtherAccount` `0x104fBc01…3E00` |
| Loss | **450,000 XAI** |
| Bug class | Donation-inflated `rcomp` → inflated collateral → drain market |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *silo_finance_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "silo_finance_exp" (rewrite)

Empty WETH market: deposit 1e5 wei, donate 1 WETH (unbooked), borrow 1 WETH against 545 LINK collateral → utilization ~1e13 → `rcomp` saturates at 6.5536e22 → `Solvency` values the dust deposit at ~6.55e27 → `borrow` 450,000 XAI passes.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-silo_finance_exp` forks Ethereum at block **17,139,470**:

- PoC: dust deposit + 1 WETH donation → 1 WETH borrow at ~1e13 utilization → `rcomp` = 6.5536e22 → **450,000 XAI** borrowed.
- Registry notes: BaseSilo v0.8.13 opt 200; classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-state-transition · vuln/logic/fee-calculation`.
