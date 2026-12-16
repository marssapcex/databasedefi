# 2026-08 — ReflexerGEB: Reflexer GEB — unauthenticated GebProxyActions.quitSystem drains library-owned SAFEs

**Incident summary:** GebProxyActions is a shared, stateless "proxy actions" library. It is meant to be DELEGATECALLed through each user's DSProxy so that, from GebSafeManager's point of view, msg.sender is the per-user proxy that owns the SAFE. Several ETH-A SAFEs (ids 3, 5, 8, 18) were instead registered with ownsSAFE[safe] == the library's own address 0x84FE…. GebProxyActions.quitSystem(manager, safe, dst) is a plain public function with no authentication. Called directly on the library (not via a proxy), the manager sees msg.sender == library == ownsSAFE[safe], so safeAllowed passes. Anyone can migrate those SAFEs' collateral to an address they choose. The system has been in Global Settlement since January 2021. Per SAFE the flow is: 1. GlobalSettlement.processSAFE — clears debt, leaving free collateral in the handler. 2. GebProxyActions.quitSystem — moves that collateral into the attacker's SAFEEngine balance (the bug). 3. GlobalSettlement.freeCollateral — converts it to internal ETH-A tokenCollateral. Then one CollateralJoin.exit + WETH.withdraw turns the pile into ETH. 5.9436 ETH. Dormant leftover

**Loss: 5.943599831844387377 ETH (~$14K) leftover ETH-A collateral output.txt.** Bug class: **vuln/access-control/missing-auth · vuln/access-control/missing-owner-check · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,883,378 (attack−1) / 2026-09-01 |
| Chain / block | Ethereum / fork 25,883,378 (attack−1) / 2026-09-01 |
| Vulnerable contract | Shared library GebProxyActions — 0x84FE452d9fb495A335C74a225e6AD52C35eB8616 |
| Attacker | 0xB929C7215c0ec8EbAD5fBf73b1Da63bccfFf1896 |
| Attacker contract | 0x6a213f0b5bd9eed865d3e2efc867b73dfe9039e7 |
| Attack tx | 0xfbce28e35c26358110dd9ed91f9ceef588acb264c3cf6c573df65ca21335058f |
| Loss | 5.943599831844387377 ETH (~$14K) leftover ETH-A collateral output.txt |
| Bug class | vuln/access-control/missing-auth · vuln/access-control/missing-owner-check · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-ReflexerGEB_exp/ReflexerGEB_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-ReflexerGEB_exp" (rewrite)

GebProxyActions is a shared, stateless "proxy actions" library. It is meant to be DELEGATECALLed through each user's DSProxy so that, from GebSafeManager's point of view, msg.sender is the per-user proxy that owns the SAFE. Several ETH-A SAFEs (ids 3, 5, 8, 18) were instead registered with ownsSAFE[safe] == the library's own address 0x84FE…. GebProxyActions.quitSystem(manager, safe, dst) is a plain public function with no authentication. Called directly on the library (not via a proxy), the manager sees msg.sender == library == ownsSAFE[safe], so safeAllowed passes. Anyone can migrate those SAFEs' collateral to an address they choose. The system has been in Global Settlement since January 2021. Per SAFE the flow is: 1. GlobalSettlement.processSAFE — clears debt, leaving free collateral in the handler. 2. GebProxyActions.quitSystem — moves that collateral into the attacker's SAFEEngine balance (the bug). 3. GlobalSettlement.freeCollateral — converts it to internal ETH-A tokenCollateral. Then one CollateralJoin.exit + WETH.withdraw turns the pile into ETH. 5.9436 ETH. Dormant leftover

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-ReflexerGEB_exp`: loss 5.943599831844387377 ETH (~$14K) leftover ETH-A collateral output.txt; date Ethereum / fork 25,883,378 (attack−1) / 2026-09-01.
- Registry classes: `vuln/access-control/missing-auth · vuln/access-control/missing-owner-check · vuln/logic/missing-check`.
