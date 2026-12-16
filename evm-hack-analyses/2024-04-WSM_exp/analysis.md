# 2024-04 — WSM presale (BSC): `buyWithBNB()` prices WSM via the live Uniswap V3 `Quoter.quoteExactOutputSingle()` on the **0.3% pool** — dump 5M flash-borrowed WSM into that exact pool to crash the price ~98%, buy 2.77M WSM from the presale for ~2.88 WBNB (refund 34.46 BNB of the 37.344 sent), swap the refund back into WSM on the cheap pool: 2,517,438 WSM

**Incident summary:** **`PresaleBSCV5`** (`0xc0afd0E40Bb3DCAeBd9451aa5c319B745bF792B4`, BSC, Solidity v0.8.9, optimizer 0) is a "dynamic" token presale: instead of a fixed USD price, it sells **WSM** (`WallStreetMemesToken` `0x62694D43Ccb9B64e76e38385d15e325c7712A735`) for BNB at a price derived from the WSM/WBNB market. Its oracle **`fetchPrice(amountOut)`** (PresaleBSCV5Flat.sol:897-903) calls the Uniswap V3 `Quoter.quoteExactOutputSingle()` **on the live WSM/WBNB 0.3% pool** (`0xf420603317a0996A3fCe1b1A80993Eaef6f7AE1a`) and adds an owner-configurable `percent` markup. That quote is a *spot* price the attacker can move by trading in the same transaction. **`buyWithBNB(amount, _stakeStatus)`** (913-932) computes `ethAmount = fetchPrice(amount * baseDecimals)`, requires `msg.value >= ethAmount`, forwards exactly `ethAmount` to the payment wallet and refunds the excess.

Attack (BSC, block **37,569,860**, **Apr 4, 2024**, tx `0x5a475a73343519f899527fdb9850f68f8fc73168073c72a3cff8c0c7b8a1e520`; attacker EOA `0x3026C464d3Bd6Ef0CeD0D49e80f171b58176Ce32`, contract `0x014eE3c3dE6941cb0202Dd2b30C89309e874B114`):
1. **flash-borrows 5,000,000 WSM** from the deeper WSM/WBNB **1% pool** (`0x84F3cA9B7a1579fF74059Bd0e8929424D3FA330E`);
2. **dumps all of it** into the **0.3% pool** `fetchPrice()` reads — crashing the WSM price ~98% and pulling out **37.344 WBNB**;
3. calls **`buyWithBNB(2,770,000, false)`** — with spot destroyed, `fetchPrice()` says 2,770,000 WSM costs only **~2.88 WBNB** (2.619 + ~10% markup); sends 37.344 BNB, gets **~34.46 BNB refunded**, and **2,770,000 WSM** leaves the presale;
4. swaps the refunded 34.46 WBNB back into WSM on the cheap pool, receiving **4,797,438 WSM**;
5. repays the flash (5,000,000 + 0.5% = 5,050,000 WSM): net **+2,517,438 WSM (≈$18K)**, zero net BNB cost.

**Loss: ~2,517,438 WSM (≈$18K).** Bug class: **manipulable spot-AMM oracle (price taken from a single Uniswap V3 pool the attacker can swap in the same tx)**.

| Field | Value |
|---|---|
| Date | Apr 4, 2024 (block **37,569,860**) |
| Chain / block | BSC |
| Vulnerable contract | `PresaleBSCV5` `0xc0afd0E40Bb3DCAeBd9451aa5c319B745bF792B4` (v0.8.9) |
| Victim pool (oracle) | WSM/WBNB V3 0.3% `0xf420603317a0996A3fCe1b1A80993Eaef6f7AE1a` |
| Flash source | WSM/WBNB V3 1% `0x84F3cA9B7a1579fF74059Bd0e8929424D3FA330E` |
| Attacker | EOA `0x3026C464…Ce32` / contract `0x014eE3c3…B114` |
| Attack tx | `0x5a475a73343519f899527fdb9850f68f8fc73168073c72a3cff8c0c7b8a1e520` |
| Loss | **+2,517,438 WSM** |
| Bug class | Spot-oracle price manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WSM_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WSM_exp" (rewrite)

Flash 5M WSM → crash 0.3% pool → `buyWithBNB` at ~2.88 WBNB for 2.77M WSM → rebuy cheap → **+2,517,438 WSM**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-WSM_exp` forks BSC at block **37,569,860**:

- PoC: flash 5,000,000 WSM; net **+2,517,438 WSM**, net BNB 0 (tx `0x5a475a73…e520`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/governance/flash-loan-attack`.
