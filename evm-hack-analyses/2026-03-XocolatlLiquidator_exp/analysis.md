# 2026-03 — XocolatlLiquidator: Xocolatl AccountLiquidator — arbitrary caller-supplied HouseOfReserve zeroes the liquidation cost

**Incident summary:** Xocolatl is an over-collateralized CDP system on Base: users deposit cbETH/WETH into a HouseOfReserve, receive a minted (backed) token as debt, and can be liquidated through AccountLiquidator if their health ratio drops. The liquidator entry point liquidateUser(userToLiquidate, houseOfReserve) takes the houseOfReserve address as an untrusted argument — it never checks it against a protocol registry. It then reads reserveTokenID(), backedTokenID(), reserveAsset() and getLatestPrice() from that arbitrary address. The attacker deployed a tiny FakeHouseOfReserve whose reserveAsset()/reserveTokenID()/backedTokenID() returned the real Xocolatl accounting token IDs (hard-coded constants, identical to the genuine reserve's), but whose getLatestPrice() returned 1. Because the cost-of-liquidation formula scales the price by a <1e18 discount and divides by 1e8, a price of 1 collapses costofLiquidation to 0. The on-chain allowance check backedAsset.allowance(msg.sender, ...) >= 0 trivially passes, transferFrom(...,0) and burn(...,0) are no-ops, yet the real safeTransferFrom(user, msg.sender, res

**Loss: 3.25 cbETH + 0.22 WETH (≈$11.2k at the time).** Bug class: **vuln/access-control/missing-validation · vuln/logic/liquidation-logic · vuln/arithmetic/rounding**.

| Field | Value |
|---|---|
| Date | Base / 43,801,482 fork block (tx on Base) / March 2026 |
| Chain / block | Base / 43,801,482 fork block (tx on Base) / March 2026 |
| Vulnerable contract | AccountLiquidator (impl) — 0xeab948ec7ce3f403b63787ba3884aaf43d07ca9c, fronted by ERC1967 proxy 0x4b75Fb5B0D323672fc6Eac5Afbf487AE4c2ff6de |
| Victim / pool | Extracted |
| Attacker | 0xdB731450e065ea7f6Bef6d27e88Dd07D6E2d1AF5 |
| Attacker contract | 0xcd2b07c193720d932ecda7490aa636bc8de4bfca |
| Attack tx | 0x950f32324039be29007b158c321edf58c0b6742b01ba8d31a8b9a198a1dbbb4c |
| Loss | 3.25 cbETH + 0.22 WETH (≈$11.2k at the time) |
| Bug class | vuln/access-control/missing-validation · vuln/logic/liquidation-logic · vuln/arithmetic/rounding |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-XocolatlLiquidator_exp/XocolatlLiquidator_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-XocolatlLiquidator_exp" (rewrite)

Xocolatl is an over-collateralized CDP system on Base: users deposit cbETH/WETH into a HouseOfReserve, receive a minted (backed) token as debt, and can be liquidated through AccountLiquidator if their health ratio drops. The liquidator entry point liquidateUser(userToLiquidate, houseOfReserve) takes the houseOfReserve address as an untrusted argument — it never checks it against a protocol registry. It then reads reserveTokenID(), backedTokenID(), reserveAsset() and getLatestPrice() from that arbitrary address. The attacker deployed a tiny FakeHouseOfReserve whose reserveAsset()/reserveTokenID()/backedTokenID() returned the real Xocolatl accounting token IDs (hard-coded constants, identical to the genuine reserve's), but whose getLatestPrice() returned 1. Because the cost-of-liquidation formula scales the price by a <1e18 discount and divides by 1e8, a price of 1 collapses costofLiquidation to 0. The on-chain allowance check backedAsset.allowance(msg.sender, ...) >= 0 trivially passes, transferFrom(...,0) and burn(...,0) are no-ops, yet the real safeTransferFrom(user, msg.sender, res

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-XocolatlLiquidator_exp`: loss 3.25 cbETH + 0.22 WETH (≈$11.2k at the time); date Base / 43,801,482 fork block (tx on Base) / March 2026.
- Registry classes: `vuln/access-control/missing-validation · vuln/logic/liquidation-logic · vuln/arithmetic/rounding`.
