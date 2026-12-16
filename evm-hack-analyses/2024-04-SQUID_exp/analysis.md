# 2024-04 — SQUID (BSC): the V1→V2 migration is **public and 1:1**, and `sellSwappedTokens` lets **anyone** dump the contract-held tokens — convert V1 to V2 for free, sell the protocol's own bag into the SQUID/WBNB pools: 147.56 WBNB net

**Incident summary:** **`SquidTokenSwap`** (`0xd309f0Fd5C3b90ecFb7024eDe7D329d9582492c5`, BSC, Solidity v0.8.22, optimizer 1/200) is the SQUID token migration contract between SQUID V1 (`0x87230146E138d3F296a9a77e497A2A83012e9Bc5`, proxy → `0xf41bd7d4…`, v0.6.12) and SQUID V2 (`0xFAfb7581a65A1f554616Bf780fC8a8aCd2Ab8c9b`, LayerZero OFT). Its **V1→V2 migration is public and 1:1**, and the companion **`sellSwappedTokens` is public** — anyone can make the contract dump the tokens it is holding (the "sell-on-behalf" was intended as a privileged/keeper action). Combined with the 1:1 conversion invariant, the attacker converts and then sells the contract-held tokens into the V1 and V2 SQUID/WBNB pairs.

Attack (BSC, block **37,672,969**, **Apr 8, 2024**, tx `0x9fcf38d0af4dd08f4d60f7658b623e35664e74bca0eaebdb0c3b9a6965d6257b`; victim pools SQUID V1/WBNB `0x683c425D917E8fEf34c8bbbeab57246Dd2a8B718` and SQUID V2/WBNB `0x009578C91568CCE4c174fD77B33569D6Dc82b7B5`; per BlockSec):
1. flash-borrows **10,000 WBNB**;
2. exploits the public 1:1 migration and the permissionless `sellSwappedTokens` to have the contract sell its held SQUID;
3. dumps into the V1/V2 pairs and repays the flash loan;
4. net **147.56 WBNB (~$87K)**.

**Loss: ~$87K (147.56 WBNB).** Bug class: **public-by-design token-migration swap + permissionless "sell-on-behalf" that lets anyone dump contract-held tokens; combined with a 1:1 V1→V2 conversion invariant**.

| Field | Value |
|---|---|
| Date | Apr 8, 2024 (block **37,672,969**) |
| Chain / block | BSC |
| Vulnerable contract | `SquidTokenSwap` `0xd309f0Fd5C3b90ecFb7024eDe7D329d9582492c5` (v0.8.22) |
| Victim pools | SQUID V1/WBNB `0x683c425D917E8fEf34c8bbbeab57246Dd2a8B718`; V2/WBNB `0x009578C91568CCE4c174fD77B33569D6Dc82b7B5` |
| Tokens | SQUID V1 `0x87230146…9Bc5`; SQUID V2 `0xFAfb7581…8c9b` |
| Attack tx | `0x9fcf38d0af4dd08f4d60f7658b623e35664e74bca0eaebdb0c3b9a6965d6257b` |
| Loss | **+147.56 WBNB** |
| Bug class | Permissionless migration + sell-on-behalf |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SQUID_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (BlockSec)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SQUID_exp" (rewrite)

10,000 WBNB flash → public 1:1 migration + public `sellSwappedTokens` dumps contract bag → **+147.56 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-SQUID_exp` forks BSC at block **37,672,969**:

- PoC: flash 10,000 WBNB; net **+147.56 WBNB** (tx `0x9fcf38d0…257b`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
