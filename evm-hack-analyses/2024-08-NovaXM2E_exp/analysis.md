# 2024-08 — NovaX M2E (BSC): `TokenStake` stores the **USD value at stake time** (`tokenToUsd`) and pays back the **same USD at withdraw time** (`usdToToken`) — both via an `Oracle` whose price is the **spot reserve ratio of the NovaX/USDT pair** — and pool 0 has `duration = 0` (same-tx withdraw): dump 500K USDT to crash price → stake (records 877,910 USD) → buy back → withdraw at high price: +25,223.19 USDT

**Incident summary:** NovaX (M2E, `0xB800AFf8391aBACDEb0199AB9CeBF63771FcF491`) runs **`TokenStake`** (`0x55C9EEbd368873494C7d06A4900E8F5674B11bD2`, BSC, Solidity ^0.8.8). At **stake** time it converts the deposited tokens into a USD figure and **stores that USD figure** (`totalValueStakeUsd`, TokenStake.sol:421,432); at **withdraw** time it converts the stored USD back into tokens at the then-current price (632). Both conversions go through an **`Oracle`** (`0xaEb77FF298970A7fB6DC6f5c4a7f02426Db814Ea`) whose price is just the **spot reserve ratio** of the NovaX/USDT PancakeSwap pair `0x05a911Cc7B9e1481a795Ba548049285715a6c7BC` (`typeConvert = 2`, Oracle.sol:48-68). Pool 0 used has `duration = 0` → `unlockTime = 0` → same-transaction withdrawal permitted (424,626). Staking pools are configured in `initStakePool` (74-116).

Attack (BSC, block **41,116,210**, **2024-08-06** 04:05:48 UTC, tx `0xb1ad1188d620746e2e64785307a7aacf2e8dbda4a33061a4f2fbc9721048e012`; credit @EXVULSEC; flash source USDT/USDC pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00`, flash-swap 500,000 USDT):
1. **flash-borrows 500,000 USDT** and dumps it into the NovaX/USDT pair, **crashing** the NovaX price;
2. **stakes 40,654 NovaX** while cheap → `tokenToUsd` records an inflated **877,910 USD** (huge USD/token);
3. **buys NovaX back**, restoring/overshooting the price;
4. **withdraws**: `usdToToken` converts 877,910 USD at the restored high price → **124,973 NovaX** paid out (3× staked);
5. dumps the extra NovaX and position for USDT, repays the flash loan; total USDT in hand before repay 1,026,476.32; **net +25,223.19 USDT (~$25.2K)**.

**Loss: ~$25,223.** Bug class: **price-oracle manipulation — stored-USD-value sandwich across stake↔withdraw using a spot-AMM oracle**.

| Field | Value |
|---|---|
| Date | 2024-08-06 (block **41,116,210**) |
| Chain / block | BSC |
| Vulnerable contract | `TokenStake` `0x55C9EEbd368873494C7d06A4900E8F5674B11bD2` (^0.8.8) |
| Faulty price source | `Oracle` `0xaEb77FF298970A7fB6DC6f5c4a7f02426Db814Ea` |
| Victim pair | NovaX/USDT `0x05a911Cc7B9e1481a795Ba548049285715a6c7BC` |
| Flash source | USDT/USDC `0x7EFaEf62…5A00` (500,000 USDT) |
| Attack tx | `0xb1ad1188d620746e2e64785307a7aacf2e8dbda4a33061a4f2fbc9721048e012` |
| Loss | **+25,223.19 USDT** |
| Bug class | Spot-oracle USD-value sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NovaXM2E_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NovaXM2E_exp" (rewrite)

Crash NovaX via flash dump → stake records inflated USD → restore price → withdraw more tokens → sell.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-NovaXM2E_exp` forks BSC at block **41,116,210**:

- PoC: 40,654 NovaX staked for 877,910 USD; 124,973 NovaX paid out; net **+25,223.19 USDT** (tx `0xb1ad1188…e012`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
