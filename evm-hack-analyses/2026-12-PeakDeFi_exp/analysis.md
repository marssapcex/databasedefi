# 2026-12 — PeakDeFi: referral commission paid on a deposit-inflated weight snapshotted at the current block

**Incident summary:** PeakDeFi pays a referrer a share of a cycle's referral commission pool, weighted by its referral-token balance at the block that closed that cycle's Manage phase: nextPhase() is public and sets managePhaseEndBlock(cycle) = block.number at the instant it closes the Manage phase. So for a cycle closed in the current block, the weight snapshot *is* the current block. depositUSDC(amount, referrer) mints the caller-chosen referrer its referral-token weight in that same block, and MiniMe balanceOfAt/totalSupplyAt read the live, post-deposit values. A 50,000,000 USDC deposit mints the referrer about 99.9995% of the referral supply at the just-closed cycle's snapshot, so redeeming that cycle pays it essentially the whole commission pool. withdrawUSDC then burns the weight, so it existed only for the redemption. Every leg is permissionless: nextPhase (time-gated only), a zero-fee Morpho Blue flash loan for the 50M working capital, depositUSDC with a caller-chosen referrer, peakReferralRedeemCommissionForCycle (gated only by the Intermission phase that nextPhase just entered and a not-yet-rede

**Loss: ~$33.8K of cycle-19 referral commission drained from the fund. The attacker kept 15,218.952321 USDC plus 1.068324894159664321 ETH; the other ~16,909.947024 USDC went to the protocol's own commission wallet, not the attac.** Bug class: **vuln/logic/snapshot-weight · vuln/defi/referral-commission**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 26,556,846 / 2026-12-02 |
| Chain / block | Ethereum mainnet / fork block 26,556,846 / 2026-12-02 |
| Vulnerable contract | PeakDeFiFund 0x07cDB44fA1E7eCEb638c12A3451A3Dc9CE1400e4; referral logic (Logic3) 0x2fc252886160b638a235dc656ad69ae52efa5d5f |
| Loss | ~$33.8K of cycle-19 referral commission drained from the fund. The attacker kept 15,218.952321 USDC plus 1.068324894159664321 ETH; the other ~16,909.947024 USDC went to the protocol's own commission wallet, not the attacker |
| Bug class | vuln/logic/snapshot-weight · vuln/defi/referral-commission |

## Sources (analysis articles)

1. **Registry write-up** — `2026-12-PeakDeFi_exp/PeakDeFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-12-PeakDeFi_exp" (rewrite)

PeakDeFi pays a referrer a share of a cycle's referral commission pool, weighted by its referral-token balance at the block that closed that cycle's Manage phase: nextPhase() is public and sets managePhaseEndBlock(cycle) = block.number at the instant it closes the Manage phase. So for a cycle closed in the current block, the weight snapshot *is* the current block. depositUSDC(amount, referrer) mints the caller-chosen referrer its referral-token weight in that same block, and MiniMe balanceOfAt/totalSupplyAt read the live, post-deposit values. A 50,000,000 USDC deposit mints the referrer about 99.9995% of the referral supply at the just-closed cycle's snapshot, so redeeming that cycle pays it essentially the whole commission pool. withdrawUSDC then burns the weight, so it existed only for the redemption. Every leg is permissionless: nextPhase (time-gated only), a zero-fee Morpho Blue flash loan for the 50M working capital, depositUSDC with a caller-chosen referrer, peakReferralRedeemCommissionForCycle (gated only by the Intermission phase that nextPhase just entered and a not-yet-rede

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-12-PeakDeFi_exp`: loss ~$33.8K of cycle-19 referral commission drained from the fund. The attacker kept 15,218.952321 USDC plus 1.068324894159664321 ETH; the other ~16,909.947024 USDC went to the protocol's own commission wallet, not the attacker; date Ethereum mainnet / fork block 26,556,846 / 2026-12-02.
- Registry classes: `vuln/logic/snapshot-weight · vuln/defi/referral-commission`.
