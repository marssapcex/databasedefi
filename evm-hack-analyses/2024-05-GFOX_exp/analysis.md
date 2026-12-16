# 2024-05 — Galaxy Fox (GFOX): the airdrop distributor's **`setMerkleRoot()` is permissionless** — anyone can install their own root, forge a claim and take the distributor's reserves: 1,335,339,824.39 GFOX (75% of its 1.78B balance, ~$330K)

**Incident summary:** The **GFOX airdrop/Merkle distributor** (`0x11A4a5733237082a6C08772927CE0a2B5f8A86B6`, Ethereum mainnet, unverified) holds the **Galaxy Fox** token **`GFOX`** (`0x8F1CecE048Cade6b8a05dFA2f90EE4025F4F2662`, Solidity v0.8.x) for legitimate airdrop recipients. Its **`setMerkleRoot()` has no access control** — anyone can replace the Merkle root with a tree of their own, then call the claim function with a valid proof for a leaf they control. The distributor accepts the forged claim and transfers out its token reserve.

Attack (Ethereum mainnet, tx `0x12fe79f1de8aed0ba947cec4dce5d33368d649903cb45a5d3e915cc459e751fc`; attacker EOA `0xFcE19F8f823759b5867ef9a5055A376f20c5E454`, contract `0x86C68d9e13d8d6a70b6423CEB2aEdB19b59F2AA5`):
1. calls `setMerkleRoot(attackerRoot)` — permissionless — replacing the legitimate root;
2. calls the claim with an attacker-chosen proof/amount;
3. drains **1,335,339,824.39 GFOX** — 75% of the distributor's entire 1.78B GFOX balance — worth **~$330K**.

**Loss: ~$330K (1,335,339,824.39 GFOX).** Bug class: **missing access control on `setMerkleRoot()` → forged airdrop claim**.

| Field | Value |
|---|---|
| Date | May 2024 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | GFOX airdrop distributor `0x11A4a5733237082a6C08772927CE0a2B5f8A86B6` (unverified) |
| Token | Galaxy Fox `GFOX` `0x8F1CecE048Cade6b8a05dFA2f90EE4025F4F2662` |
| Attacker | EOA `0xFcE19F8f…E454` / contract `0x86C68d9e…2AA5` |
| Attack tx | `0x12fe79f1de8aed0ba947cec4dce5d33368d649903cb45a5d3e915cc459e751fc` |
| Loss | **1,335,339,824.39 GFOX (~$330K)** |
| Bug class | Permissionless `setMerkleRoot` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GFOX_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GFOX_exp" (rewrite)

`setMerkleRoot(attacker)` → forged claim → 1.335B GFOX out of the distributor.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-GFOX_exp` forks Ethereum at the attack block:

- PoC: **1,335,339,824.39 GFOX** (~75% of 1.78B) (tx `0x12fe79f1…51fc`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/auth/signature-validation`.
