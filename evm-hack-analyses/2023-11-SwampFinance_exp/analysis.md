# 2023-11 — Swamp Finance `StrategyBelt_Token`: `earn()` is **permissionless and atomic** — it harvests farm rewards into `wantLockedTotal` without minting shares, so deposit (capture 75.3% of shares) → `earn()` → withdraw in one tx crystallizes pending yield into the attacker's shares instead of streaming it to LPs: +0.548 WBNB per cycle

**Incident summary:** Swamp's **`StrategyBelt_Token`** (`0xdA937DDD1F2bd57F507f5764a4F9550c750F7B31`, Solidity v0.6.12, optimizer off) is an auto-compounding strategy for `NativeFarm` (`0x33adbf5f…dee3`, pid 135) over `beltBNB` (`0xa8Bb71fa…A30C`). It uses a share model: deposit mints `sharesAdded = wantAmt · sharesTotal / wantLockedTotal` (lines 1204-1220); withdraw redeems `shares · wantLockedTotal / sharesTotal` (NativeFarm.sol:1659); `earn()` harvests the BELT farm, swaps rewards to `want`, and re-invests via `_farm()` which does `wantLockedTotal = wantLockedTotal.add(wantAmt)` **without minting new shares** (line 1246). Adding `want` while `sharesTotal` stays fixed raises value-per-share for everyone holding shares *at that instant* — and **`earn()` is `public nonReentrant whenNotPaused`, no `onlyOwner`/keeper gate** (line 1293), callable atomically between a deposit and a withdrawal.

Attack (BSC, fork block **33,112,358**, ~**Nov 2, 2023**, tx `0x13e75878a21af9a9b2207f5d9e18f19a43083a9ffbac36df5a7d4d67a52c164f`; attacker EOA `0xfe2105e1…eb7c`, contract `0x22ad9eef…ab80`; DODO DPP flash leverage):
1. **deposits** a large position capturing a **dominant fraction of `sharesTotal`** (75.3% in the PoC);
2. **calls `earn()`** to crystallize pending farm rewards into `wantLockedTotal` **now**;
3. **withdraws immediately** at the inflated value-per-share, pocketing yield owed to LPs staked through the accrual period;
4. net **+0.548 WBNB per reproduced cycle** (~$110 at the time; live attack repeated with leverage; total marked "Unclear").

**Loss: total unclear (PoC +0.548 WBNB per cycle).** Bug class: **permissionless atomic compounding (`earn()`) → share value-per-token inflation harvested in a deposit→earn→withdraw sandwich**.

| Field | Value |
|---|---|
| Date | ~Nov 2, 2023 (fork block **33,112,358**) |
| Chain / block | BSC |
| Vulnerable contract | `StrategyBelt_Token` `0xdA937DDD1F2bd57F507f5764a4F9550c750F7B31` (v0.6.12, opt off) |
| Entry farm | `NativeFarm` `0x33adbf5f…dee3` (pid 135) |
| Manipulated asset | `beltBNB` `0xa8Bb71facdd46445644C277F9499Dd22f6F0A30C` |
| Attacker | EOA `0xfe2105e1…eb7c` / contract `0x22ad9eef…ab80` |
| Attack tx | `0x13e75878a21af9a9b2207f5d9e18f19a43083a9ffbac36df5a7d4d67a52c164f` |
| Loss | **+0.548 WBNB per cycle** |
| Bug class | Public `earn()` harvest sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SwampFinance_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SwampFinance_exp" (rewrite)

Deposit 75.3% of shares → `earn()` → withdraw → **+0.548 WBNB** per cycle.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-SwampFinance_exp` forks BSC at block **33,112,358**:

- PoC: per-cycle gross skim **+0.548**; net **+0.548** (tx `0x13e75878…164f`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/sandwich-attack`.
