# 2024-11 — MFT (BSC): on every sell inside an open (and **unclosable** — ownership renounced, `_startTime1` Dec 25 2024) launch window, `_tokenTransfer` calls `burnLiquidityPairTokens(tAmount)` which **burns MFT directly out of the pair's balance and calls `pair.sync()`** — an uncompensated reserve removal capped only by the seller's amount: flash ~27.85M USDT through three V3 pools, sell 5×, buy big, sell the pool's MFT: 33,695.36 USDT

**Incident summary:** **`MFT`** (`0x29Ee4526e3A4078Ce37762Dc864424A089Ebba11`, BSC, Solidity v0.8.26, optimizer 1 run, derived from `BaseFatToken`) is a fee-on-transfer (1.5%/1.5%) meme token with an "auto-nuke LP" feature: on every **sell** into the pair (`0x67C88f71da4Ef48Ad4bEa9000264c9a17Ef2a7Aa`) while `block.timestamp < _startTime1`, `_tokenTransfer` calls `burnLiquidityPairTokens(tAmount)` (MFT.sol:616-620), which **burns MFT directly out of the pair's balance and then calls `pair.sync()`** (648-663). That is an *uncompensated* removal of one side of the reserves — MFT deleted from the pair with **no matching USDT outflow**, then the pair accepts the reduced balance as its reserve. The burn is capped only by `tAmount` (the seller's amount), so a single sell can wipe out nearly the entire pool's MFT reserve while the USDT reserve is untouched — breaking `x·y=k`. The window is open and **cannot be closed**: at the fork block `_startTime1 = 1,735,142,400` (Dec 25 2024) while `block.timestamp = 1,731,874,633` (Nov 17 2024), and ownership is renounced to `0x…dEaD`, so no admin can call `setStartTime1`. There is also an `antiSYNC` balance guard (`balanceOf` reverts `"!sync"` if the pair reports zero MFT).

Attack (BSC, block **44,097,964** (fork at **44,097,963**), **Nov 17, 2024**, tx `0xe24ee2af7ceee6d6fad1cacda26004adfe0f44d397a17d2aca56c9a01d759142`; attacker EOA `0x2BeE9915DDEFDC987A42275fbcC39ed178A70aAA`, contract `0x6E088C3dD1055F5dD1660C1c64dE2af8110B85a8`):
1. flash-borrows USDT from **three PancakeSwap V3 pools** (~27.85M total);
2. **sells MFT into the pair five times** (`transferFrom(attacker → pair)`), each sell burning the sold amount out of the pair's MFT reserve and `sync()`ing;
3. `skim()`s stray MFT to the Pledge contract to keep pair balance == reserve;
4. **buys a large amount of MFT** with ~27.85M USDT (USDT reserve ≈ 27,887,620) and shrinks the pair's MFT balance;
5. **sells almost all of the pair's MFT** (`lpMftBalance − 1`) triggering the burn/sync again;
6. net **+33,695.37 USDT (~$33.7K)**.

**Loss: ~$33.7K (33,695.36 USDT).** Bug class: **broken AMM invariant via an un-compensated, permissionlessly-triggerable reserve burn (`_burn(pool)` + `pair.sync()`)**.

| Field | Value |
|---|---|
| Date | Nov 17, 2024 (block **44,097,964**) |
| Chain / block | BSC |
| Vulnerable contract | `MFT` `0x29Ee4526e3A4078Ce37762Dc864424A089Ebba11` (v0.8.26) |
| Victim pool | MFT/USDT pair `0x67C88f71da4Ef48Ad4bEa9000264c9a17Ef2a7Aa` |
| Attacker | EOA `0x2BeE9915…0aAA` / contract `0x6E088C3d…85a8` |
| Attack tx | `0xe24ee2af7ceee6d6fad1cacda26004adfe0f44d397a17d2aca56c9a01d759142` |
| Loss | **+33,695.37 USDT** |
| Bug class | Burn-from-pair + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MFT_exp* reproduction, 2024-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MFT_exp" (rewrite)

Sell MFT → burn pool's MFT + `sync()` ×5 → buy big → sell pool's MFT → +33,695 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-11-MFT_exp` forks BSC at block **44,097,963**:

- PoC: ~27.85M USDT flash; USDT reserve ≈ 27,887,620; net **+33,695.37 USDT** (tx `0xe24ee2af…9142`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/defi/slippage`.
