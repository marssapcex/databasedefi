# 2024-05 — TGC (BSC): the pledge contract's reward formula accrues ≈ `principal × elapsedSeconds × 6.3` TGC with **no `1e18`/per-year normalization** — stake 100 TGC, wait 5 hours, `claim()` mints **11,356,064 TGC** (114,585× the principal, ~1.1% of supply): dump into the tiny TGC/USDT pool for 29,729 USDT

**Incident summary:** The **TGC "pledge" contract** (`0x32F9188d6D86Bf88dbAc3ceEe5958aDf1aa609df`, BSC, unverified) lets a user stake TGC via `joinPledge(amount)` (selector `0x836aefb0`) and later claim via `claim()` (selector 0xfd5a466f). Its reward formula is **catastrophically mis-scaled**: it accrues roughly `principal × elapsedSeconds × ~6.3` TGC with **no `1e18` / per-year normalization**. Staking just **100 TGC** and waiting **5 hours** (18,000 s) made the claim mint **11,356,064.11 TGC** — a **114,585×** return, ~1.1% of TGC's entire 1.024B supply, in one call. **`TGC`** itself (`0x523aA213FE806778Ffa597b6409382fFfcc12De2`, Solidity v0.8.6, optimizer 200) is a plain ERC20 with a sell-side fee (1% burn to dead, 2% to "trad", contracts_TGC_TGC.sol:94-100).

Attack (BSC, block **38,623,654**, **May 11, 2024**, tx `0x12e8c24dec36a29fdd9b9d7a8b587b3abd2519089b6438c194e6e5eb357b68d8`; attacker EOA `0x36fb87c3e65ec608d37e38bd556fb6ebdb3d8a39`, contract `0x3E1c5Ddd39801C1e72e5aB7E19c614fd398747f8`; TGC/USDT pair `0xBb33668bAe76A6394683DeEf645487e333b8fC45`):
1. buys ~99 TGC from the TGC/USDT pool with 100 USDT;
2. calls `joinPledge(100e18)` — principal 100 TGC, `t0` recorded;
3. warps +5 hours;
4. inside a PancakeSwap flash swap (purely for atomic liquidity) calls `claim()` → the contract transfers **11.356M TGC** of its held balance to the attacker;
5. dumps the 11.356M TGC into the tiny (~29.7K-TGC) pool, draining **≈29,729 USDT**; ending balance 29,829.12, net **+29,629.12 USDT** from a 200-USDT start.

**Loss: ~$29.6K (≈29,729 USDT).** Bug class: **broken reward accounting — unscaled time-based interest mints reward ≫ principal**.

| Field | Value |
|---|---|
| Date | May 11, 2024 (block **38,623,654**) |
| Chain / block | BSC |
| Vulnerable contract | TGC pledge `0x32F9188d6D86Bf88dbAc3ceEe5958aDf1aa609df` (unverified) |
| Token | `TGC` `0x523aA213FE806778Ffa597b6409382fFfcc12De2` (v0.8.6) |
| Victim pool | TGC/USDT pair `0xBb33668bAe76A6394683DeEf645487e333b8fC45` |
| Attacker | EOA `0x36fb87c3…8a39` / contract `0x3E1c5Ddd…47f8` |
| Attack tx | `0x12e8c24dec36a29fdd9b9d7a8b587b3abd2519089b6438c194e6e5eb357b68d8` |
| Loss | **+29,629.12 USDT** |
| Bug class | Unscaled pledge reward |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TGC_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TGC_exp" (rewrite)

Stake 100 TGC → +5h → `claim()` mints 11.356M TGC → dump into small pool → **+29,629 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-TGC_exp` forks BSC at block **38,623,654**:

- PoC: 11,356,064.11 TGC minted; ending 29,829.12 USDT; net **+29,629.12 USDT** (tx `0x12e8c24d…b68d8`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/arithmetic/precision-loss`.
