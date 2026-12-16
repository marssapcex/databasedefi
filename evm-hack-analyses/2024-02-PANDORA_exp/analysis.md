# 2024-02 — Pandora's Nodes 404: `transferFrom` computes `allowance[from][msg.sender] = allowed − amountOrId` with **no `allowed >= amountOrId` check** and the contract is compiled with **Solidity 0.7.6** (no underflow guard) — with zero allowance, `0 − amount` underflows to near-`MAX_UINT` and the transfer proceeds: move 7.548 WETH out of the BLOCK/WETH pair

**Incident summary:** `PandorasNodes404` (`0xddaDF1bf44363D07E750C20219C2347Ed7D826b9`, Solidity **v0.7.6**, opt 200) is an early **ERC404** token. Its `transferFrom` (contracts_ERC404.sol:206-259) has a fatal authorization hole on the fractional (ERC20) branch: it computes `allowance[from][msg.sender] = allowed - amountOrId` **without checking `allowed >= amountOrId`**, and 0.7.6 has **no built-in overflow/underflow guard**. So calling `transferFrom(victim, …, hugeAmount)` while holding **zero allowance** silently underflows `0 - hugeAmount` to a near-`MAX_UINT` value instead of reverting, and the transfer proceeds — the pair (and any approved/allowance-bearing address) becomes a source.

Attack (Ethereum mainnet, block **19,184,577**, **Feb 8, 2024**, tx `0x7c5a909b45014e35ddb89697f6be38d08eff30e7c3d3d553033a6efc3b444fdd`; attacker EOA `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD` per SlowMist/community; BLOCK/WETH Uni V2 pair `0x89CB997C36776D910Cfba8948Ce38613636CBc3c`):
1. calls `transferFrom` on the pair with the underflowed allowance to move the pair's BLOCK tokens to itself;
2. swaps them out for the WETH side;
3. **+7.548 WETH (~$17K)** drained from the pair.

**Loss: ~$17K (7.548 WETH).** Bug class: **unchecked-allowance / integer underflow in a non-overflow-safe compiler → broken transfer authorization → AMM reserve drain**.

| Field | Value |
|---|---|
| Date | Feb 8, 2024 (block **19,184,577**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PandorasNodes404` `0xddaDF1bf44363D07E750C20219C2347Ed7D826b9` (v0.7.6) |
| Victim pool | BLOCK/WETH pair `0x89CB997C36776D910Cfba8948Ce38613636CBc3c` |
| Attacker | EOA `0x047547A4…0BAD` |
| Attack tx | `0x7c5a909b45014e35ddb89697f6be38d08eff30e7c3d3d553033a6efc3b444fdd` |
| Loss | **+7.548 WETH (~$17K)** |
| Bug class | Allowance underflow in `transferFrom` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PANDORA_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (BlockSec)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "PANDORA_exp" (rewrite)

Zero-allowance `transferFrom` underflows `allowance` (0.7.6) → move pool's BLOCK → sell → **+7.548 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-PANDORA_exp` forks Ethereum at block **19,184,577**:

- PoC: net **+7.548 WETH ≈ $17K** (tx `0x7c5a909b…4fdd`).
- Registry notes: classes `vuln/arithmetic/underflow · vuln/access-control/missing-check`.
