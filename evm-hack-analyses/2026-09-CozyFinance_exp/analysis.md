# 2026-09 — CozyFinance: Cozy Finance v2 — UMA Optimistic Oracle fake YES drains the protection Set

**Incident summary:** Cozy v2 protection markets pay out if a UMA Optimistic Oracle request settles YES. Anyone may proposePrice. The trigger's priceProposed callback only requires proposedPrice == 1e18 — it does not verify that Aave v2 (or whatever the query names) was actually hacked. The attacker, in TX1: 1. Buys protection (Set.purchase) on markets 5 and 0 covering the entire Set reserve (96,597 + 65,716 = 162,313 USDC.e) at a ~1.3–1.4% premium. 2. Immediately proposePrice(..., 1e18) on each market's UMA request. Markets freeze. Nobody disputes for 432,000s (5 days). TX2: runProgrammaticCheck() settles YES → TRIGGERED; Set.claim redeems the CPT for the full notional, draining the Set. No Cozy owner, no privileged proposer. Seed capital (~10k USDC.e for premium + UMA bonds) is the attacker's own money. Verified UMATrigger (conceptual, from PoC comments): UMA proposePrice is permissionless (post the bond). 1. Event-based UMA query with no secondary verification. YES is treated as ground truth after liveness. 2. CPT can be minted after (or in the same tx as) the proposal. No snapshot of eligible protecti

**Loss: ~$160K USDC.e. PoC: Set drained 158,148.088467 USDC.e; attacker net 165,718.768963 USDC.e (bond refunds) output.txt.** Bug class: **vuln/oracle/missing-validation · vuln/oracle/missing-circuit-breaker · vuln/logic/missing-check · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Optimism / fork 156,364,034 / 2026-09 |
| Chain / block | Optimism / fork 156,364,034 / 2026-09 |
| Vulnerable contract | Cozy UMATrigger 0xeb6613FAc35FeD17c276e3fE45D67Da67685F1eF (market 5, "Did Aave v2 get hacked?") + sibling 0xacd105fe…de27 (market 0) |
| Victim / pool | 0x17705474203f7ff7ba8a940c433ab43d1f58e249 (EIP-1167 clone) |
| Attacker | 0x003FE7359A4E03C85Ac2f521eC699ED84C7c5ccB |
| Attack tx | TX1 freeze 0x53b454a3…f2cb (block 156,364,035). TX2 drain 0x8761164b…ce60 (block 156,580,507) |
| Loss | ~$160K USDC.e. PoC: Set drained 158,148.088467 USDC.e; attacker net 165,718.768963 USDC.e (bond refunds) output.txt |
| Bug class | vuln/oracle/missing-validation · vuln/oracle/missing-circuit-breaker · vuln/logic/missing-check · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-CozyFinance_exp/CozyFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-CozyFinance_exp" (rewrite)

Cozy v2 protection markets pay out if a UMA Optimistic Oracle request settles YES. Anyone may proposePrice. The trigger's priceProposed callback only requires proposedPrice == 1e18 — it does not verify that Aave v2 (or whatever the query names) was actually hacked. The attacker, in TX1: 1. Buys protection (Set.purchase) on markets 5 and 0 covering the entire Set reserve (96,597 + 65,716 = 162,313 USDC.e) at a ~1.3–1.4% premium. 2. Immediately proposePrice(..., 1e18) on each market's UMA request. Markets freeze. Nobody disputes for 432,000s (5 days). TX2: runProgrammaticCheck() settles YES → TRIGGERED; Set.claim redeems the CPT for the full notional, draining the Set. No Cozy owner, no privileged proposer. Seed capital (~10k USDC.e for premium + UMA bonds) is the attacker's own money. Verified UMATrigger (conceptual, from PoC comments): UMA proposePrice is permissionless (post the bond). 1. Event-based UMA query with no secondary verification. YES is treated as ground truth after liveness. 2. CPT can be minted after (or in the same tx as) the proposal. No snapshot of eligible protecti

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-CozyFinance_exp`: loss ~$160K USDC.e. PoC: Set drained 158,148.088467 USDC.e; attacker net 165,718.768963 USDC.e (bond refunds) output.txt; date Optimism / fork 156,364,034 / 2026-09.
- Registry classes: `vuln/oracle/missing-validation · vuln/oracle/missing-circuit-breaker · vuln/logic/missing-check · vuln/access-control/missing-auth`.
