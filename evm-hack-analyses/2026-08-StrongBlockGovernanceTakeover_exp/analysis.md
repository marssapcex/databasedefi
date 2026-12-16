# 2026-08 — StrongBlockGovernanceTakeover: StrongBlock Governance Takeover — Abandoned Governor → Malicious Upgrade → Pool Drain

**Incident summary:** 1. StrongBlock left an on-chain Governor with live upgrade authority, while the STRONG vote token was economically worthless — so majority voting power was cheap. 2. Attacker used governance to call setPendingAdmin on the Governor’s Upgrader, then claimed admin of the Governor proxy. 3. They upgraded the proxy to a minimal implementation exposing forward(address,bytes) hard-gated to the attacker EOA (arbitrary-call backdoor under Governor authority). 4. Separately (and in this PoC’s economic replay), the attacker called run() on a StrongBlock pool helper that transferred ~32.7k STRONG + ~383k STRNGR to the attacker. 1. Acquire majority STRONG voting weight (abandoned protocol economics). 2. Propose / vote / queue / execute Upgrader admin change toward attacker. 3. upgrade(GovernorProxy, MaliciousImpl) via Upgrader (0x99a88ec4). 4. Malicious impl: only forward(address,bytes) for msg.sender == attacker. 1. Pre-state (block 25691526): inventory proxy 0x53cA…38Fc (OpenZeppelin AdminUpgradeabilityProxy) holds the STRONG/STRNGR balances. 2. Implementation 0xE89C…4106 exposes run() (0xc0406

**Loss: ~$72K — 32,695.76 STRONG + 383,447.17 STRNGR.** Bug class: **vuln/access-control/missing-auth · vuln/governance · vuln/logic/incorrect-state-transition**.

| Field | Value |
|---|---|
| Date | 2026-08-06 (Ethereum) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | StrongBlock (@Strongblock_io) |
| Victim / pool | 0x53cA51Ba…38Fc |
| Attacker | 0xACBCa357…810c |
| Attack tx | 0x3ffa7f6d…0401 (block 25691527, run()) |
| Loss | ~$72K — 32,695.76 STRONG + 383,447.17 STRNGR |
| Bug class | vuln/access-control/missing-auth · vuln/governance · vuln/logic/incorrect-state-transition |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-StrongBlockGovernanceTakeover_exp/StrongBlockGovernanceTakeover_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-StrongBlockGovernanceTakeover_exp" (rewrite)

1. StrongBlock left an on-chain Governor with live upgrade authority, while the STRONG vote token was economically worthless — so majority voting power was cheap. 2. Attacker used governance to call setPendingAdmin on the Governor’s Upgrader, then claimed admin of the Governor proxy. 3. They upgraded the proxy to a minimal implementation exposing forward(address,bytes) hard-gated to the attacker EOA (arbitrary-call backdoor under Governor authority). 4. Separately (and in this PoC’s economic replay), the attacker called run() on a StrongBlock pool helper that transferred ~32.7k STRONG + ~383k STRNGR to the attacker. 1. Acquire majority STRONG voting weight (abandoned protocol economics). 2. Propose / vote / queue / execute Upgrader admin change toward attacker. 3. upgrade(GovernorProxy, MaliciousImpl) via Upgrader (0x99a88ec4). 4. Malicious impl: only forward(address,bytes) for msg.sender == attacker. 1. Pre-state (block 25691526): inventory proxy 0x53cA…38Fc (OpenZeppelin AdminUpgradeabilityProxy) holds the STRONG/STRNGR balances. 2. Implementation 0xE89C…4106 exposes run() (0xc0406

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-StrongBlockGovernanceTakeover_exp`: loss ~$72K — 32,695.76 STRONG + 383,447.17 STRNGR; date Ethereum mainnet.
- Registry classes: `vuln/access-control/missing-auth · vuln/governance · vuln/logic/incorrect-state-transition`.
