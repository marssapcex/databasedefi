# 2024-04 — GFA (BSC): `Reward` lets **anyone register a reward and mint** — `setReward` / `generateReward` have no access control — mint 8,002,015.49 GFA for free and dump into the GFA/BUSD pair: 14,697.5 BUSD

**Incident summary:** **`Reward`** (`0xbCbCb0e7E28414e084c4a40C1cCC30B75629a7DE`, BSC, Solidity `^0.8.18`) is the reward contract coupled to the **GFA** BEP20 (`0x278ce7151Bfd1b035e8Bc99e15b4d9773969D4eD`). Its reward-registration and minting entry points (`setReward` / `generateReward`) have **no access control** — anyone can register a reward for themselves and call the minting path to create GFA out of thin air. (A separate `TokenDistributor` at `0xE83d8a3C45b77d95C850C00aca53A57cE9D49314` is the intended source of claimable tokens.)

Attack (BSC, block **37,857,763**, ~**Apr 14, 2024**, tx `0xe15d6f7fa891c2626819209edf2d5ded6948310eaada067b400062aa022ce718`; PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`, credit ChainAegis):
1. calls the permissionless reward registration/mint path;
2. mints **8,002,015.49 GFA** for free (minus a 10,000-wei trigger);
3. dumps the GFA into the GFA/BUSD PancakeSwap pair (`0x875AC38Bc56E2c6FBEDa4354Ac085CB94d0D2D2F`);
4. net **+14,697.54 BUSD (~$14,697)**.

**Loss: ~$14,697.** Bug class: **missing access control (permissionless reward registration + minting)**.

| Field | Value |
|---|---|
| Date | ~Apr 14, 2024 (block **37,857,763**) |
| Chain / block | BSC |
| Vulnerable contract | `Reward` `0xbCbCb0e7E28414e084c4a40C1cCC30B75629a7DE` (^0.8.18) |
| Coupled token | `GFA` `0x278ce7151Bfd1b035e8Bc99e15b4d9773969D4eD` |
| Victim pool | GFA/BUSD pair `0x875AC38Bc56E2c6FBEDa4354Ac085CB94d0D2D2F` |
| Attacker | PoC `0x7FA9385b…1496` |
| Attack tx | `0xe15d6f7fa891c2626819209edf2d5ded6948310eaada067b400062aa022ce718` |
| Loss | **+14,697.54 BUSD** |
| Bug class | Permissionless `setReward`/`generateReward` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GFA_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (ChainAegis)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GFA_exp" (rewrite)

Public reward registration → mint 8M GFA → dump into GFA/BUSD pair → **+14,697.5 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-GFA_exp` forks BSC at block **37,857,763**:

- PoC: 8,002,015.49 GFA dumped; net **+14,697.54 BUSD** (tx `0xe15d6f7f…e718`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
