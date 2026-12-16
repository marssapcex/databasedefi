# 2023-11 — MEV bot `0x8c2d`: its shared harvester exposes **`0xac3994ec` (designate role) with no check** — the attacker designates itself, then `0x1270d364` performs `transferFrom(victim, attacker, amount)` on the bot's infinite BUSDT allowance: 366,058.04 BUSDT (~$365K)

**Incident summary:** A private MEV bot (`0x8C2D4ed92Badb9b65f278EfB8b440F4BC995fFe7`, unverified) outsourced custody/sweeping to a shared **asset-harvesting contract** `0x19a23DdAA47396335894229E0439D3D187D89eC9` (unverified) and had pre-approved it an **infinite BUSDT allowance**. The harvester exposes two raw selector functions: **`0xac3994ec`** ("designate role") writes the **caller-supplied address** into a privileged-role storage slot with **no check** that the caller is owner or that the granted address is legitimate — the attacker simply designates **itself**; and **`0x1270d364`** ("harvest assets") calls `token.transferFrom(from, to, amount)` given a `from` owner, `to` recipient and token. The role check then passes and the pre-existing infinite allowance lets `transferFrom` move the victim's BUSDT to the attacker.

Attack (BSC, block **33,435,892** (exploit ran one block later), November 2023, tx `0x3dcb26a1f49eb4d02ca29960b4833bfb2e83d7b5d9591aed1204168944c8c9b3`; attacker EOA `0x69e068eb917115ed103278b812ec7541f021cea0`, contract `0x3918e0d26b41134c006e8d2d7e3206a53b006108`; flash from WBNB/BUSDT pair `0x16b9a828…0daE`; BUSDT `0x55d39832…7955`): `designateRole(attacker)` → `harvestAssets(from=victim, to=attacker, token=BUSDT)` → **366,058.04 BUSDT** swept; attacker net **+364,956.56 BUSDT** after the 0.25% flash-loan fee.

**Loss: ~$365K (366,058.04 BUSDT).** Bug class: **broken access control on a shared infrastructure contract: self-grantable privileged role + arbitrary-`from` token transfer over a pre-existing allowance**.

| Field | Value |
|---|---|
| Date | Nov 2023 (block **33,435,892**) |
| Chain / block | BSC |
| Vulnerable contract | `assetHarvestingContract` `0x19a23DdAA47396335894229E0439D3D187D89eC9` (unverified) |
| Victim | MEV bot `0x8C2D4ed9…fFe7` (infinite BUSDT allowance) |
| Attacker | EOA `0x69e068eb…4ea0` / contract `0x3918e0d2…6108` |
| Flash-loan source | WBNB/BUSDT pair `0x16b9a828…0daE` |
| Attack tx | `0x3dcb26a1f49eb4d02ca29960b4833bfb2e83d7b5d9591aed1204168944c8c9b3` |
| Loss | **366,058.04 BUSDT (~$365K)** |
| Bug class | Self-grantable role + arbitrary `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MEV_0x8c2d_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MEV_0x8c2d_exp" (rewrite)

`0xac3994ec(attacker)` → `0x1270d364(victim → attacker, BUSDT)` → **366,058.04 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-MEV_0x8c2d_exp` forks BSC at block **33,435,892**:

- PoC: gross +732,116.08; net **+364,956.561650**; victim −366,058.040206 (tx `0x3dcb26a1…c9b3`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
