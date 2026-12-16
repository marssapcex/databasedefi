# 2026-08 — ZKPantherGovernanceUpgrade: ZKPanther (Base) — Reality.eth governance module → proxy upgrades → ZKP drain

**Incident summary:** 1. Panther’s Base DAO is a Gnosis Safe with a Zodiac RealityModuleETH clone: anyone can addProposal, and a Reality.eth “yes” answer with only a 0.5 ETH bond becomes executable after 12h timeout + 8h cooldown if nobody counter-bonds “no”. 2. Attacker submitted proposal zkp-reexploit (2026-08-05) that (among other steps) upgraded ZKP-holding EIP173 proxies to a drainer path and pulled inventory into an attacker helper. 3. No honest party challenged. After cooldown, the module / payload executed; CREATE 0x88fb… moved ~5.124M ZKP into 0x9400…, then sweep() sent ZKP (+ residual ETH) to the attacker EOA. 4. Team statement: Base deployment was not in production; protections meant to disable the Reality module when there is no active legitimate governance proposal had not been enabled on Base. Proxies were restored afterward. 1. Optimistic governance without active defense. Reality modules are designed for *disputable* proposals. With 0.5 ETH bond and a ~20h finalize path, an unmonitored deployment is free real estate for a malicious multi-call proposal. 2. Missing Base “idle disable” protec

**Loss: ~5.12M ZKP (~$15.6k at ~$0.003/ZKP) + ~0.123 ETH; team: Base zone not yet in production, no end-user funds.** Bug class: **vuln/governance/proposal-manipulation · vuln/access-control/centralization · vuln/dependency/upgradeable-contract**.

| Field | Value |
|---|---|
| Date | 2026-08-07 (Base) |
| Chain / block | Base (chainId 8453), fork block 49,625,945 (post CREATE upgrade/drain) |
| Vulnerable contract | Panther Protocol / ZKPanther (@ZKPanther) — Base deployment |
| Victim / pool | 0x0a776C1c…FdA4 (OptimismMintableERC20) |
| Attacker | 0x7dB4cFea…95B6 |
| Loss | ~5.12M ZKP (~$15.6k at ~$0.003/ZKP) + ~0.123 ETH; team: Base zone not yet in production, no end-user funds |
| Bug class | vuln/governance/proposal-manipulation · vuln/access-control/centralization · vuln/dependency/upgradeable-contract |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-ZKPantherGovernanceUpgrade_exp/Base_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-ZKPantherGovernanceUpgrade_exp" (rewrite)

1. Panther’s Base DAO is a Gnosis Safe with a Zodiac RealityModuleETH clone: anyone can addProposal, and a Reality.eth “yes” answer with only a 0.5 ETH bond becomes executable after 12h timeout + 8h cooldown if nobody counter-bonds “no”. 2. Attacker submitted proposal zkp-reexploit (2026-08-05) that (among other steps) upgraded ZKP-holding EIP173 proxies to a drainer path and pulled inventory into an attacker helper. 3. No honest party challenged. After cooldown, the module / payload executed; CREATE 0x88fb… moved ~5.124M ZKP into 0x9400…, then sweep() sent ZKP (+ residual ETH) to the attacker EOA. 4. Team statement: Base deployment was not in production; protections meant to disable the Reality module when there is no active legitimate governance proposal had not been enabled on Base. Proxies were restored afterward. 1. Optimistic governance without active defense. Reality modules are designed for *disputable* proposals. With 0.5 ETH bond and a ~20h finalize path, an unmonitored deployment is free real estate for a malicious multi-call proposal. 2. Missing Base “idle disable” protec

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-ZKPantherGovernanceUpgrade_exp`: loss ~5.12M ZKP (~$15.6k at ~$0.003/ZKP) + ~0.123 ETH; team: Base zone not yet in production, no end-user funds; date Base (chainId 8453), fork block 49,625,945 (post CREATE upgrade/drain).
- Registry classes: `vuln/governance/proposal-manipulation · vuln/access-control/centralization · vuln/dependency/upgradeable-contract`.
