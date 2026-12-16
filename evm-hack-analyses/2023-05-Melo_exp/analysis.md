# 2023-05 — Melo (MEL): the token exposes a `public mint(address, uint256, string)` with no minter check — mint 50× the MEL held by the MEL/USDT pair (146,965,900.20 MEL) and swap it straight through the router for all 90,488.68 USDT

**Incident summary:** The **MEL** token (`cERC20` `0x9A1aEF8C9ADA4224aD774aFdaC07C24955C92a54`, Solidity v0.5.11, optimizer off) — a textbook OZ-v2-style ERC20 — adds a non-standard **`mint(account, amount, txId)`** entry point (lines 313-321) meant for a bridge/off-chain deposit, and it has **no owner/role/minter check whatsoever**. Anybody can mint arbitrary MEL to any address for free. The third argument `txId` and the `Minted(account, amount, txId)` event suggest a backend service was supposed to call it.

Attack (BSC, block **27,960,445**, 5 May 2023, tx `0x3f1973fe56de5ecd59a815d3b14741cf48385903b0ccfe248f7f10c2765061f7`; PellShield reference; router PancakeSwap V2 `0x10ED43C718714eb63d5aA57B78B54704E256024E`; MEL/USDT pair `0x6a8C4448763C08aDEb80ADEbF7A29b9477Fa0628`):
1. reads the MEL balance held by the MEL/USDT pair (**2,939,318.00 MEL**);
2. **mints itself 50× that amount — 146,965,900.20 MEL — out of thin air**;
3. swaps the entire minted bag for USDT through the PancakeSwap router;
4. because the minted MEL dwarfs the pool's MEL reserve by ~50×, the swap pushes the AMM curve to its limit: the attacker walks away with **90,488.68 USDT** (final balance 90,488.680389646322334139), essentially all the pool's USDT, in a single tx — no flash loan, no oracle trick, no reentrancy.

**Loss: ~$90,488 (90,488.68 USDT).** Bug class: **missing access control on a privileged `mint()` (CWE-284 / unprotected token minting)**.

| Field | Value |
|---|---|
| Date | May 5, 2023 (block **27,960,445**) |
| Chain / block | BSC |
| Vulnerable contract | `cERC20` (MEL) `0x9A1aEF8C9ADA4224aD774aFdaC07C24955C92a54` (v0.5.11, opt off) |
| Victim pool | MEL/USDT pair `0x6a8C4448763C08aDEb80ADEbF7A29b9477Fa0628` |
| Token drained | BSC-USD `0x55d398326f99059fF775485246999027B3197955` |
| Attack tx | `0x3f1973fe56de5ecd59a815d3b14741cf48385903b0ccfe248f7f10c2765061f7` |
| Loss | **+90,488.68 USDT (~$90.5K)** |
| Bug class | Unprotected token `mint()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Melo_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (reference: PeckShield)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Melo_exp" (rewrite)

`mint(address, uint256, string)` is public. Mint 50× the pair's 2,939,318 MEL (146,965,900.20 MEL), swap via PancakeSwap → **90,488.68 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-Melo_exp` forks BSC at block **27,960,445**:

- PoC: `mint(146,965,900.20 MEL)` → router swap → **+90,488.680389646322334139 USDT**.
- Registry notes: cERC20 v0.5.11 optimizer off; classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier · vuln/arithmetic/overflow`.
