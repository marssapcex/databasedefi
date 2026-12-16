# 2026-09 — RouterDrain: DEX router drain — unverified V3 callback trusts a fake pool and transferFroms any approver

**Incident summary:** The router exposes a permissionless swap entry (selector 0x33411b5e). Routes carry an attacker-chosen pool. The router calls pool.swap(0x128acb08) without checking that pool is factory-derived. factoryV3() is the zero address, so no legitimate pool address could even be recomputed. A fake contract that only implements swap() re-enters router.uniswapV3SwapCallback(int256,int256,bytes)=0xfa461e33. The callback decodes a payer from the echoed data and does transferFrom(payer, msg.sender, amount) — binding neither msg.sender to a real pool nor payer to the original swap initiator. The fake pool names the victim as payer. Anyone who ever approved the router is drainable. This PoC models three victims (standing max approval granted via prank), seeds a tiny balance so the router's balanceOf(recipient) >= amountIn gate passes, and loops until each victim is empty. Original tx bootstrapped with a 1 WBNB PancakeV2 flash-swap and dumped loot to WBNB; those are monetisation, omitted here. RECONSTRUCTED from the trace (router unverified). Confirmed on-chain: factoryV3() returns address(0) at the

**Loss: Incident ~62.28 WBNB from 29 victims. This PoC drains a representative 3 (OCEAN, Kandura, SATURN) in full output.txt.** Bug class: **vuln/access-control/missing-auth · vuln/input-validation/missing · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork 120,524,633 / 2026-09-07 |
| Chain / block | BNB Chain / fork 120,524,633 / 2026-09-07 |
| Vulnerable contract | Router proxy 0xa331fde028e6F17425AB9333c39ae43722340d24 → impl 0x241f743e… (unverified) |
| Attacker | 0xB929C7215c0ec8EbAD5fBf73b1Da63bccfFf1896 |
| Attack tx | 0x40eb22369da422a8275d5679054aa3a8c8906d93abc0bac3a3f2cad879389319 (block 120,524,634) |
| Loss | Incident ~62.28 WBNB from 29 victims. This PoC drains a representative 3 (OCEAN, Kandura, SATURN) in full output.txt |
| Bug class | vuln/access-control/missing-auth · vuln/input-validation/missing · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-RouterDrain_exp/RouterDrain_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-RouterDrain_exp" (rewrite)

The router exposes a permissionless swap entry (selector 0x33411b5e). Routes carry an attacker-chosen pool. The router calls pool.swap(0x128acb08) without checking that pool is factory-derived. factoryV3() is the zero address, so no legitimate pool address could even be recomputed. A fake contract that only implements swap() re-enters router.uniswapV3SwapCallback(int256,int256,bytes)=0xfa461e33. The callback decodes a payer from the echoed data and does transferFrom(payer, msg.sender, amount) — binding neither msg.sender to a real pool nor payer to the original swap initiator. The fake pool names the victim as payer. Anyone who ever approved the router is drainable. This PoC models three victims (standing max approval granted via prank), seeds a tiny balance so the router's balanceOf(recipient) >= amountIn gate passes, and loops until each victim is empty. Original tx bootstrapped with a 1 WBNB PancakeV2 flash-swap and dumped loot to WBNB; those are monetisation, omitted here. RECONSTRUCTED from the trace (router unverified). Confirmed on-chain: factoryV3() returns address(0) at the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-RouterDrain_exp`: loss Incident ~62.28 WBNB from 29 victims. This PoC drains a representative 3 (OCEAN, Kandura, SATURN) in full output.txt; date BNB Chain / fork 120,524,633 / 2026-09-07.
- Registry classes: `vuln/access-control/missing-auth · vuln/input-validation/missing · vuln/logic/missing-check`.
