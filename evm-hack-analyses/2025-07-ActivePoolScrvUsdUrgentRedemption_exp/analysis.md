# 2025-07 — Liquity V2 scrvUSD branch (ETH): after shutdown, `TroveManager.urgentRedemption(...)` lets any USDaf/Bold holder **pick arbitrary trove IDs** and redeem their debt for ActivePool collateral at `price × (1 + 2% bonus)`, skipping the ICR≥100% floor — cherry-pick the most undercollateralized troves: 1.67 ETH

**Incident summary:** Liquity V2 is a multi-collateral CDP stablecoin protocol (Troves deposit collateral, borrow Bold — here the Bold variant is **USDaf** `0x85E3…579dA`). Two redemption paths exist: normal `redeemCollateral` (via the CollateralRegistry, **skips any trove with ICR < 100%**); and **urgent redemption** — `urgentRedemption`, callable **directly by any Bold holder only after the branch is shut down** (`_requireIsShutDown`, :875 / :1193). The scrvUSD branch's collateral branch was shut down (TCR below the SCR; `TroveManager.shutdown()` :934). **The flaw: `urgentRedemption` delegates trove selection entirely to the caller (`_troveIds[]` is attacker-controlled) and values each trove's debt at `price × (1 + URGENT_REDEMPTION_BONUS)` (+2%) while skipping the ICR≥100% floor** — so a redemptor cherry-picks the most undercollateralized troves with a 2% bonus. Incorrect state transition / missing auth (design gap in the shutdown path) / flash loan.

Attack (Ethereum mainnet, fork block **22,856,272**, **2025-07-05**, tx `0x0cf19b3f83f574c1911eb42457f22578359483dfef197f8906678bc0a76a740b`; attacker EOA `0x4cF8ED875E508c3Acd60E56A1ca21395D106bc94`, contract `0x5F3697Bb418a55E941d14f4Def8d18Be73D66309`; TroveManager scrvUSD branch `0xa0290af48d2E43162A1a05Ab9d01a4ca3a8B60CB`):
1. flash-borrows **225,000 USDT** from Morpho; swaps through a Curve metapool into **224,811.71 USDaf**;
2. calls `urgentRedemption` on **two specific, chosen troves** — burning USDaf for `ActivePool` collateral at price × 1.02;
3. net ETH profit **1.669775970301739864 ETH (~$4,204.55)**.

**Loss: ~$4,204.55 (1.67 ETH).** Bug class: **after shutdown, `urgentRedemption` trusts caller-supplied trove IDs and pays a 2% bonus, skipping the ICR floor**.

| Field | Value |
|---|---|
| Date | 2025-07-05 (fork block **22,856,272**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | TroveManager (scrvUSD branch) `0xa0290af48d2E43162A1a05Ab9d01a4ca3a8B60CB` |
| Attacker | EOA `0x4cF8ED87…bc94` / contract `0x5F3697Bb…6309` |
| Attack tx | `0x0cf19b3f83f574c1911eb42457f22578359483dfef197f8906678bc0a76a740b` |
| Loss | **1.6698 ETH (~$4,204.55)** |
| Bug class | Cherry-picked urgent redemption |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-ActivePoolScrvUsdUrgentRedemption_exp/ActivePoolScrvUsdUrgentRedemption_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "ActivePoolScrvUsdUrgentRedemption_exp" (rewrite)

Flash 225,000 USDT → USDaf → `urgentRedemption` on two chosen troves at +2% → 1.67 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-ActivePoolScrvUsdUrgentRedemption_exp` forks Ethereum at block **22,856,272**:

- PoC: 224,811.71 USDaf burned; **1.669775970301739864 ETH (~$4,204.55)** (tx `0x0cf19b3f…740b`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/access-control/missing-auth · vuln/defi/flash-loan-attack`.
