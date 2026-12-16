# 2024-10 — Ora AI (ORAAI) (ETH): a "rescue stuck tokens" helper `stuckToken(address _stuck)` has **no access control** and does `_allowances[_stuck][_oracex] = _maxTxAmount` where `_maxTxAmount = _tTotal` (1B) and `_oracex` is a hard-coded address — call `stuckToken(pair)`, spend the pair's ORAAI as `_oracex`, `pair.sync()` at near-zero, swap back: 45.93 WETH

**Incident summary:** **`ORAAI`** (Ora AI, `0xB0f34bA1617BB7C2528e570070b8770E544b003E`, Ethereum, Solidity v0.8.23, optimizer 200) is a 9-decimal tax-token meme launch (`_tTotal = 1,000,000,000 ORAAI`; fee wallet `_taxWallet` set to the hard-coded `_oracex` address at line 163; pair created at `openTrading()` seeded with 90% of supply, 301-309). It ships a benign-looking "rescue stuck tokens" function: `function stuckToken(address _stuck) external { _allowances[_stuck][_oracex] = _maxTxAmount; }` (ORAAI.sol:293-295) with **no access control**, where `_oracex` is fixed in the token and `_maxTxAmount` is initialised to the **entire total supply** (142). Anyone can call `stuckToken(pair)` and instantly give `_oracex` an allowance of 1,000,000,000 ORAAI over the Uniswap pair's balance.

Attack (Ethereum mainnet, block **21,074,245**, **~Oct 29, 2024**, tx `0x1b4730e715286862042def956d5aaa6a53203ee02b97ea913de73fa462e48f90`; attacker EOA `0xa60fae100d9c3d015c9CD7107F95cBacF58A1CbD`):
1. `stuckToken(0x6DABCbd75B29bf19C98a33EcAC2eF7d6E949D75D)` — the ORAAI/WETH Uni-V2 pair is now approved to `_oracex` (controlled by the attacker);
2. spends the pair's ORAAI as `_oracex`, draining it to **100 wei**; calls **`pair.sync()`** so the AMM adopts the near-zero ORAAI reserve while the **45.93 WETH** reserve is untouched;
3. swaps the stolen ORAAI back through the router for essentially the whole WETH side (~$131K); net **+45.9326214701 ETH**. (The PoC reproduces the effect directly by pranking the pair to approve the attack contract — behaviourally identical to the on-chain `stuckToken(pair)` + spend-as-`_oracex` path.)

**Loss: 45.93 WETH (~$131K).** Bug class: **missing access control on a state-mutating function → arbitrary allowance grant → pool reserve drain**.

| Field | Value |
|---|---|
| Date | ~Oct 29, 2024 (block **21,074,245**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ORAAI` `0xB0f34bA1617BB7C2528e570070b8770E544b003E` (v0.8.23) |
| Victim pool | ORAAI/WETH pair `0x6DABCbd75B29bf19C98a33EcAC2eF7d6E949D75D` |
| Privileged spender | `_oracex` `0xD15Ef15ec38a0DC4DA8948Ae51051cC40A41959b` |
| Attacker | EOA `0xa60fae10…1CbD` |
| Attack tx | `0x1b4730e715286862042def956d5aaa6a53203ee02b97ea913de73fa462e48f90` |
| Loss | **+45.93 WETH (~$131K)** |
| Bug class | Permissionless `stuckToken` allowance grant |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BUBAI_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BUBAI_exp" (rewrite)

`stuckToken(pair)` grants `_oracex` max allowance → drain pair ORAAI to 100 wei → `sync()` → dump ORAAI for WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-BUBAI_exp` forks Ethereum at block **21,074,245**:

- PoC: **+45.9326214701 ETH** (~$131K) (tx `0x1b4730e7…8f90`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
