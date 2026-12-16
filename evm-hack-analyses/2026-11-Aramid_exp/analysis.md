# 2026-11 — Aramid: Aramid — one signed bridge transfer is paid once for every proof carve

**Incident summary:** claim takes a transfer id, the source transaction, a proof tuple, the chain id, the token, the amount, the recipient, a note, and the validator signatures. The two signatures authenticate the transfer fields and not the proof tuple. The duplicate-claim guard hashes data that includes the decoded proof. A fresh submitter keeps the signed fields and the two signatures, and changes only how the same 78-byte payload is split across the proof tuple. Each split is a new guard key. Each claim still pays 99,800,100 aVOI to the signed recipient. Sixteen splits release 1,596,801,600 aVOI. Submitting the first split again reverts, so the guard is on and is keyed on the proof. The forge test then sells the recipient's aVOI into the Uniswap v3 pool for 3,564.801457 USDC. Offline, from this folder: testExploit asserts the bridge and the recipient both move 1,596,801,600 aVOI, the repeated carve reverts, and the pool swap returns USDC.

**Loss: 1,596,801,600 aVOI released by claiming one authorized transfer 16 times. The signed recipient then sells it for 3,564.801457 USDC.** Bug class: **vuln/bridge/claim-replay · vuln/auth/unsigned-field**.

| Field | Value |
|---|---|
| Date | Base / fork block 60,542,657 / 2026-11-21 |
| Chain / block | Base / fork block 60,542,657 / 2026-11-21 |
| Vulnerable contract | Aramid proxy 0xc7faa8f8c6d9dc05abf3c5aa741a38f9a6d1c263 |
| Victim / pool | aVOI 0xb40c776253c4bbc18a9e635acc183359e5fa22f9 |
| Attack tx | 0x08f1a363ad7611801860c8b06638de4322c85970faf0a4b3cbd38fd2328d618b |
| Loss | 1,596,801,600 aVOI released by claiming one authorized transfer 16 times. The signed recipient then sells it for 3,564.801457 USDC |
| Bug class | vuln/bridge/claim-replay · vuln/auth/unsigned-field |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-Aramid_exp/Aramid_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-Aramid_exp" (rewrite)

claim takes a transfer id, the source transaction, a proof tuple, the chain id, the token, the amount, the recipient, a note, and the validator signatures. The two signatures authenticate the transfer fields and not the proof tuple. The duplicate-claim guard hashes data that includes the decoded proof. A fresh submitter keeps the signed fields and the two signatures, and changes only how the same 78-byte payload is split across the proof tuple. Each split is a new guard key. Each claim still pays 99,800,100 aVOI to the signed recipient. Sixteen splits release 1,596,801,600 aVOI. Submitting the first split again reverts, so the guard is on and is keyed on the proof. The forge test then sells the recipient's aVOI into the Uniswap v3 pool for 3,564.801457 USDC. Offline, from this folder: testExploit asserts the bridge and the recipient both move 1,596,801,600 aVOI, the repeated carve reverts, and the pool swap returns USDC.

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-Aramid_exp`: loss 1,596,801,600 aVOI released by claiming one authorized transfer 16 times. The signed recipient then sells it for 3,564.801457 USDC; date Base / fork block 60,542,657 / 2026-11-21.
- Registry classes: `vuln/bridge/claim-replay · vuln/auth/unsigned-field`.
