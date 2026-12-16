# 2026-05 — VerusBridge: Verus–Ethereum Bridge Exploit — Forged Cross-Chain Import With No Source-Amount Validation

**Incident summary:** Verus is a PBaaS blockchain whose Ethereum bridge lets users move value between Verus and Ethereum. To release funds on Ethereum, the bridge requires a cross-chain import that proves a corresponding cross-chain export happened on Verus. The proof is a Merkle/MMR tree of BLAKE2b hashes that must roll up to a Verus state root the bridge has already notarized and confirmed. The fatal flaw: that proof only establishes that *some* export transaction exists under a confirmed state root. The Ethereum side — specifically VerusProof.checkCCEValues — validates the *structure* and *routing* of the import (source system = VRSC, destination = vETH, and that keccak256(serializedTransfers) matches a hash embedded in the export object) but never validates that the amounts being paid out on Ethereum correspond to value that was actually locked/burned on Verus. The attacker is free to choose the payout amounts. Worse, the one "hash binding" check is circular: the attacker supplies *both* the serializedTransfers (the payout list) *and* the export blob that the bridge reads hashReserveTransfers out of.

**Loss: ~$11.58M — 1,625.367 ETH + 103.568 tBTC + 147,658.84 USDC drained from the bridge's Ethereum reserves.** Bug class: **vuln/bridge/missing-validation · vuln/bridge/message-spoofing · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,118,334 / May 18, 2026 |
| Chain / block | Ethereum mainnet / 25,118,334 / May 18, 2026 |
| Vulnerable contract | VerusProof (proof/CCE validation) — 0x5E8060eCBf415AA25f12c1d67FdE832BD87DCFA1 — driven through the bridge proxy 0x71518580f36FeCEFfE0721F06bA4703218cD7F63 |
| Victim / pool | The Verus bridge contract itself — holder of all bridged ETH / tBTC / USDC reserves (proxy 0x7151…7F63) |
| Attacker | 0x5aBb91B9c01A5Ed3aE762d32B236595B459D5777 (funded via Tornado Cash ~14h prior) |
| Attack tx | 0x6990f01720f57fc515d0e976a0c4f8157e0a9529194c4c15d190e98d087eb321 |
| Loss | ~$11.58M — 1,625.367 ETH + 103.568 tBTC + 147,658.84 USDC drained from the bridge's Ethereum reserves |
| Bug class | vuln/bridge/missing-validation · vuln/bridge/message-spoofing · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-VerusBridge_exp/VerusBridge_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-VerusBridge_exp" (rewrite)

Verus is a PBaaS blockchain whose Ethereum bridge lets users move value between Verus and Ethereum. To release funds on Ethereum, the bridge requires a cross-chain import that proves a corresponding cross-chain export happened on Verus. The proof is a Merkle/MMR tree of BLAKE2b hashes that must roll up to a Verus state root the bridge has already notarized and confirmed. The fatal flaw: that proof only establishes that *some* export transaction exists under a confirmed state root. The Ethereum side — specifically VerusProof.checkCCEValues — validates the *structure* and *routing* of the import (source system = VRSC, destination = vETH, and that keccak256(serializedTransfers) matches a hash embedded in the export object) but never validates that the amounts being paid out on Ethereum correspond to value that was actually locked/burned on Verus. The attacker is free to choose the payout amounts. Worse, the one "hash binding" check is circular: the attacker supplies *both* the serializedTransfers (the payout list) *and* the export blob that the bridge reads hashReserveTransfers out of.

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-VerusBridge_exp`: loss ~$11.58M — 1,625.367 ETH + 103.568 tBTC + 147,658.84 USDC drained from the bridge's Ethereum reserves; date Ethereum mainnet / 25,118,334 / May 18, 2026.
- Registry classes: `vuln/bridge/missing-validation · vuln/bridge/message-spoofing · vuln/logic/missing-check`.
