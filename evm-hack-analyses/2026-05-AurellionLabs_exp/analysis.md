# 2026-05 — AurellionLabs: <!-- non-defihacklabs -->

**Incident summary:** 1. Users had granted unlimited USDC allowances to the Aurellion diamond 0x0adc…. That alone is normal; the bug is that the diamond’s ownership / init surface remained open. 2. The SafeOwnable facet still accepted initialize(address) because the initialization version slot (bytes 0–7 of the ERC-7201 / 0xf0c57e… layout, per SlowMist) was still 0 even though ownership had already been assigned via a non-initialize path. 3. The attacker’s CREATE contract atomically: - re-inits the diamond → owner becomes the attack contract (0x1866… → 0x4D77…); - deploys a tiny facet with pullERC20 / sweepERC20; - diamondCuts those selectors onto the diamond; - pullERC20s from four allowance holders (incl. ~451K from 0x2e93…); - sweeps diamond USDC (incl. ~5.4K already sitting on the diamond) to the attack contract, then to the attacker EOA. 4. Offline PoC profit matches history exactly: 456,442.536622 USDC. This is Hypothesis A (protocol diamond hijack via open re-init), not pure approval phishing: victims approved a live protocol diamond that later lost its owner to re-initialization. Two conditions we

**Loss: 456,442.536622 USDC (~$456K) to attacker EOA.** Bug class: **vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/dependency/upgradeable-contract · vuln/access-control/missing-owner-check**.

| Field | Value |
|---|---|
| Date | Arbitrum One / fork 462014666 (attack in 462014667) / 2026-05-12 |
| Chain / block | Arbitrum One / fork 462014666 (attack in 462014667) / 2026-05-12 |
| Vulnerable contract | Aurellion EIP-2535 diamond — 0x0Adc63e71B035d5c7FDB1B4593999FA1F296f1B2 |
| Victim / pool | Native USDC on Arbitrum — 0xaf88d065e77c8cC2239327C5EDb3A432268e5831 |
| Attacker | 0x9F49591a3bf95B49cD8d9477b4481Ce9da68d5Ca |
| Attacker contract | 0x4D7759e69cC973D338a1ea2fDB125C2b818F4d7e |
| Attack tx | 0x19cbafae517791e7e73403313d70440abf60558350e419df05c04f816998fe0a |
| Loss | 456,442.536622 USDC (~$456K) to attacker EOA |
| Bug class | vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/dependency/upgradeable-contract · vuln/access-control/missing-owner-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-AurellionLabs_exp/AurellionLabs_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-AurellionLabs_exp" (rewrite)

1. Users had granted unlimited USDC allowances to the Aurellion diamond 0x0adc…. That alone is normal; the bug is that the diamond’s ownership / init surface remained open. 2. The SafeOwnable facet still accepted initialize(address) because the initialization version slot (bytes 0–7 of the ERC-7201 / 0xf0c57e… layout, per SlowMist) was still 0 even though ownership had already been assigned via a non-initialize path. 3. The attacker’s CREATE contract atomically: - re-inits the diamond → owner becomes the attack contract (0x1866… → 0x4D77…); - deploys a tiny facet with pullERC20 / sweepERC20; - diamondCuts those selectors onto the diamond; - pullERC20s from four allowance holders (incl. ~451K from 0x2e93…); - sweeps diamond USDC (incl. ~5.4K already sitting on the diamond) to the attack contract, then to the attacker EOA. 4. Offline PoC profit matches history exactly: 456,442.536622 USDC. This is Hypothesis A (protocol diamond hijack via open re-init), not pure approval phishing: victims approved a live protocol diamond that later lost its owner to re-initialization. Two conditions we

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-AurellionLabs_exp`: loss 456,442.536622 USDC (~$456K) to attacker EOA; date Arbitrum One / fork 462014666 (attack in 462014667) / 2026-05-12.
- Registry classes: `vuln/access-control/uninitialized-proxy · vuln/access-control/missing-auth · vuln/dependency/upgradeable-contract · vuln/access-control/missing-owner-check`.
