# 2024-05 — OSN (BSC): `DividendTracker.setBalance()` on LP add/remove updates the holder's share **and immediately calls `processAccount()`** — that payout path is **not gated by `claimWait`/`canAutoClaim`**, doesn't exclude contracts, and has **no LP hold time**: add liquidity, self-generate dividends via buy→sell churn, split LP across 100 helper contracts, claim instantly: +1,757.97 USDT (≈12,163 USDT dividends captured)

**Incident summary:** **`OSN`** (`0x810f4C6AE97BCC66DA5Ae6383CC31BD3670f6d13`, BSC, Solidity v0.8.19, optimizer 200) is a reflection/dividend token: a **3.5% sell tax** (buyFees/sellFees = 35/1000) is swapped to USDT and distributed pro-rata to liquidity providers through a `DividendTracker`. A holder's entitlement is updated by `_transfer` whenever liquidity is added or removed — via `lpDividendTracker.setBalance(holder, lpAmount)` (OSN.sol:1626-1631, 1642-1644). The flaw: **`DividendTracker.setBalance()` updates the holder's share and then calls `processAccount()` immediately** (OSN.sol:2087-2102). That direct payout path is **not gated by `claimWait`/`canAutoClaim`** (only the iterating `process()` loop is), the tracker **does not exclude contracts**, and there is **no minimum LP hold time**.

Attack (BSC, block **38,474,365**, **May 5, 2024**, tx `0xc7927a68464ebab1c0b1af58a5466da88f09ba9b30e6c255b46b1bc2e7d1bf09`; PoC `ContractTest` + 100 CREATE2 `Money` helpers; USDT/OSN pair `0x4EEDdCc7C8714A684311F8b01154B5686A0f612f`):
1. flash-borrows **500,009.46 USDT**, becomes the dominant LP holder;
2. **manufactures the dividends itself** by churning buy→sell→buy through the 3.5% sell tax;
3. spreads the LP across **100 helper contracts** so each registers as a holder and collects its slice instantly via `processAccount`;
4. the 100 contracts capture **~12,163 of the ~13,053 USDT** (≈93%) the attacker's own sells generated, and forward it to the attacker;
5. repays the flash (+250 USDT fee), absorbs swap costs: net **+1,757.97 USDT** in this tx.

**Loss: ~1,758 USDT net (12,163 USDT dividends in one tx).** Bug class: **reward-distribution accounting flaw — dividend eligibility granted instantly on LP-add with no hold-time / EOA-only / cooldown check, paid out immediately**.

| Field | Value |
|---|---|
| Date | May 5, 2024 (block **38,474,365**) |
| Chain / block | BSC |
| Vulnerable contract | `OSN` `0x810f4C6AE97BCC66DA5Ae6383CC31BD3670f6d13` (v0.8.19) |
| Victim pool / source | USDT/OSN pair `0x4EEDdCc7C8714A684311F8b01154B5686A0f612f`; `DividendTracker` |
| Attack tx | `0xc7927a68464ebab1c0b1af58a5466da88f09ba9b30e6c255b46b1bc2e7d1bf09` |
| Loss | **+1,757.97 USDT net** |
| Bug class | Instant LP dividend payout |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OSN_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OSN_exp" (rewrite)

Flash 500K USDT → tiny LP x100 helpers → churn sells to create dividends → `processAccount` pays instantly.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-OSN_exp` forks BSC at block **38,474,365**:

- PoC: 500,009.46 USDT flash, fee 250; ~12,163 USDT dividends captured; net **+1,757.97 USDT** (tx `0xc7927a68…bf09`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/logic/missing-check`.
