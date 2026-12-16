# 2026-09 — DAOstack: DAOstack Genesis Alpha — permissionless newOrganization mints reputation and drains the avatar

**Incident summary:** Genesis Alpha is a DAOstack DAO. Its avatar (0x7b11…6DB0) holds the ETH treasury. Its Reputation token (0x6256…5BF9) is the voting weight. Both are owned by one shared UController (0xD5bE…7305) — owner() on the real avatar returns that controller during the proposal output.txt:440. newOrganization(address) on that controller does not check that the caller is allowed to found an org, and it does not check that the reputation it records is already governed by another organization. The attacker deploys a fake avatar whose nativeReputation() and nativeToken() return a decoy on the first read and the real Genesis Alpha reputation and GDT token on every later read. newOrganization stores those later reads and emits RegisterScheme for the attacker with permissions word 31 (0x1F) output.txt:422. As that scheme, mintReputation(20_000e18, attacker, fakeAvatar) lands on the real Reputation: Reputation.mint of 20,000 output.txt:431. Supply moves from 9,738.627137 to 29,738.627137. That is a majority. The attacker calls SchemeRegistrar proposeScheme on the real avatar to install itself with permi

**Loss: 4.025 ETH, the avatar's entire treasury. Attacker balance log goes from 0 to 4.025577021548053172 ETH output.txt:369 (within the PoC's 0.001 ETH tolerance of 4.025 output.txt:551).** Bug class: **vuln/access-control/missing-auth · vuln/governance/proposal-manipulation · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / attack block 26,059,090 (fork parent 26,059,089 output.txt:374) / 2026-09-26 03:58:23 UTC |
| Chain / block | Ethereum mainnet / attack block 26,059,090 (fork parent 26,059,089 output.txt:374) / 2026-09-26 03:58:23 UTC |
| Vulnerable contract | Shared UController — 0xD5bEe5D9Ae589094c51e533f35656963fdA87305 (unverified). Victim avatar 0x7b11dFb29504abc8C0DFa60DC7E0Aa2AAe836DB0 |
| Victim / pool | 0xe30a71938b743d126E977A2b3F7450484F209a34 |
| Attacker | 0x5cF6bf4197c13b9C0Ae4AECC6Eb10Ef61bC6bEB0 |
| Attacker contract | Factory 0xa90bbd7f48279f58a3ca9d8d2fd2c973fed494d7 created in the tx, which creates the scheme 0x304a8e57b7a84ab1c66bc6216f0634c23eeb3f18. Fake avatar 0xd9902ea5a84a236a86a66d37b81dd1fe10c3f181 |
| Attack tx | 0xcfff7b060a7fb881f4bd8d2498dbe4e09454f7afaf5328fc12b59812f6737cc1 (contract creation; to is empty) |
| Loss | 4.025 ETH, the avatar's entire treasury. Attacker balance log goes from 0 to 4.025577021548053172 ETH output.txt:369 (within the PoC's 0.001 ETH tolerance of 4.025 output.txt:551) |
| Bug class | vuln/access-control/missing-auth · vuln/governance/proposal-manipulation · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-DAOstack_exp/DAOstack_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-DAOstack_exp" (rewrite)

Genesis Alpha is a DAOstack DAO. Its avatar (0x7b11…6DB0) holds the ETH treasury. Its Reputation token (0x6256…5BF9) is the voting weight. Both are owned by one shared UController (0xD5bE…7305) — owner() on the real avatar returns that controller during the proposal output.txt:440. newOrganization(address) on that controller does not check that the caller is allowed to found an org, and it does not check that the reputation it records is already governed by another organization. The attacker deploys a fake avatar whose nativeReputation() and nativeToken() return a decoy on the first read and the real Genesis Alpha reputation and GDT token on every later read. newOrganization stores those later reads and emits RegisterScheme for the attacker with permissions word 31 (0x1F) output.txt:422. As that scheme, mintReputation(20_000e18, attacker, fakeAvatar) lands on the real Reputation: Reputation.mint of 20,000 output.txt:431. Supply moves from 9,738.627137 to 29,738.627137. That is a majority. The attacker calls SchemeRegistrar proposeScheme on the real avatar to install itself with permi

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-DAOstack_exp`: loss 4.025 ETH, the avatar's entire treasury. Attacker balance log goes from 0 to 4.025577021548053172 ETH output.txt:369 (within the PoC's 0.001 ETH tolerance of 4.025 output.txt:551); date Ethereum mainnet / attack block 26,059,090 (fork parent 26,059,089 output.txt:374) / 2026-09-26 03:58:23 UTC.
- Registry classes: `vuln/access-control/missing-auth · vuln/governance/proposal-manipulation · vuln/logic/missing-validation`.
