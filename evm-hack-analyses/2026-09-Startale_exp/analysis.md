# 2026-09 — Startale: Startale ERC-7579 accounts — transient INIT_SLOT stays set after the proxy constructor, so initializeAccount can be called again in the same…

**Incident summary:** 1. Users pre-fund the counterfactual address of a Startale ERC-7579 account (ERC-4337 / factory CREATE2) before anyone deploys it. 2. AccountProxy's constructor calls Initializable.setInitializable() (tstore(INIT_SLOT, 1)) and then upgradeToAndCall into initializeAccount. The comment says the flag is only true during construction. EIP-1153 transient storage is transaction-scoped. The TSTORE is not rolled back when the constructor returns, so INIT_SLOT stays 1 on that account until the tx ends. 3. initializeAccount does not check "already initialized" before the bootstrap. An external caller passes requireInitializable() for the rest of the tx and delegatecalls any bootstrap in the account's context. A sweep bootstrap transfers the account's USDC. No signature, no module ownership, no attacker capital. 4. This PoC deploys three accounts, deals the first three real victim amounts (10.100000 + 11.145075 + 11.310486 USDC), and re-inits each in the constructor. Recipient balance 32.555561 USDC. [PASS] testExploit() gas 1,442,926. If the flag died with the constructor, the second initializ

**Loss: 32.555561 USDC swept from 3 reconstructed pre-funded accounts. Attacker USDC 0 → 32.555561 (output.txt:369, output.txt:679)..** Bug class: **vuln/logic/incorrect-initialization · vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/delegatecall-target-confusion**.

| Field | Value |
|---|---|
| Date | Ethereum (chainId 1) / fork parent 25,987,505 / alert 2026-09-16 |
| Chain / block | Ethereum (chainId 1) / fork parent 25,987,505 / alert 2026-09-16 |
| Vulnerable contract | StartaleSmartAccount 0x000000b8f5f723A680d3D7EE624Fe0bC84a6E05A |
| Victim / pool | USDC 0xA0b86991…eB48 |
| Attacker | 0x901DafdE…7AAB. Live collector 0xe2719E3b…EcdE. |
| Attack tx | 0x1a021a27c8db5ecd6428a567cedf008872f205c55e590d4dcd2ea10e31a036a2 @ block 25,987,506. The tx to is empty: the drain runs in the constructor. |
| Loss | 32.555561 USDC swept from 3 reconstructed pre-funded accounts. Attacker USDC 0 → 32.555561 (output.txt:369, output.txt:679). |
| Bug class | vuln/logic/incorrect-initialization · vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/delegatecall-target-confusion |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-Startale_exp/Startale_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-Startale_exp" (rewrite)

1. Users pre-fund the counterfactual address of a Startale ERC-7579 account (ERC-4337 / factory CREATE2) before anyone deploys it. 2. AccountProxy's constructor calls Initializable.setInitializable() (tstore(INIT_SLOT, 1)) and then upgradeToAndCall into initializeAccount. The comment says the flag is only true during construction. EIP-1153 transient storage is transaction-scoped. The TSTORE is not rolled back when the constructor returns, so INIT_SLOT stays 1 on that account until the tx ends. 3. initializeAccount does not check "already initialized" before the bootstrap. An external caller passes requireInitializable() for the rest of the tx and delegatecalls any bootstrap in the account's context. A sweep bootstrap transfers the account's USDC. No signature, no module ownership, no attacker capital. 4. This PoC deploys three accounts, deals the first three real victim amounts (10.100000 + 11.145075 + 11.310486 USDC), and re-inits each in the constructor. Recipient balance 32.555561 USDC. [PASS] testExploit() gas 1,442,926. If the flag died with the constructor, the second initializ

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-Startale_exp`: loss 32.555561 USDC swept from 3 reconstructed pre-funded accounts. Attacker USDC 0 → 32.555561 (output.txt:369, output.txt:679).; date Ethereum (chainId 1) / fork parent 25,987,505 / alert 2026-09-16.
- Registry classes: `vuln/logic/incorrect-initialization · vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call · vuln/logic/delegatecall-target-confusion`.
