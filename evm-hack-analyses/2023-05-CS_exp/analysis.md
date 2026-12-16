# 2023-05 — CS token: a stale global `sellAmount` is consumed on the **next ordinary transfer** — anyone's 2-wei self-transfer fires `sync()`, which burns `sellAmount × 80%` of CS straight out of the pair and re-syncs reserves — pump the pool to make CS scarce, then loop sell + 2-wei transfer ~163× to extract 684,175.11 BSC-USD

**Incident summary:** **CS** (`0x8BC6Ce23E5e2c4f0A96429E3C9d482d74171215e`, Solidity v0.8.18, optimizer 500 runs) is a fee-on-transfer token whose "deflation" feature **burns CS directly out of its own liquidity pool** (`0x6BC2823De2c3718D3669C2E7036E1D888C4107a1`, token0 BSC-USD, token1 CS). The burn amount is read from a **global `sellAmount`** written during a sell and later consumed inside `sync()`; the burn-and-`pair.sync()` is triggered by **the next ordinary transfer** — including a trivial self-transfer anyone can make. `sync()` removes `sellAmount × 80%` CS from the pair and force-syncs the reserves — an **un-compensated** deletion of one side of the pool that no swap pays for, breaking `x·y = k`.

Attack (BSC, block **28,466,976**, May 2023, tx `0x906394b2ee093720955a7d55bff1666f6cf6239e46bea8af99d6352b9687baa4`; flash-borrow 80,000,000 BSC-USD from pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00`; PoC `CSExp`):
1. **pumps the CS/BSC-USD pool**: buys CS 99× then dumps the remaining ~79.6M BSC-USD for CS into a throwaway address, leaving the pool holding **~81.77M BSC-USD against only ~61,289 CS**;
2. **sells 3,000 CS, then self-transfers 2 wei**, looping ~163 times: each sell sets `sellAmount = 3,000 CS`; each 2-wei self-transfer fires `sync()`, which **burns 2,400 CS straight out of the pool** and re-syncs — CS already scarce, each burn inflates the price further so each successive 3,000-CS sell pulls out a large slug of BSC-USD;
3. repays 80,240,000 BSC-USD and keeps the difference: from 0.01 BSC-USD to **684,175.12 BSC-USD**.

**Loss: ~684,175 BSC-USD (≈$684K).** Bug class: **outdated/uncleared global accounting variable (`sellAmount`) feeding an attacker-triggerable, un-compensated pool burn — broken AMM `x·y = k`**.

| Field | Value |
|---|---|
| Date | May 2023 (fork block **28,466,976**) |
| Chain / block | BSC |
| Vulnerable contract | `CS` `0x8BC6Ce23E5e2c4f0A96429E3C9d482d74171215e` (v0.8.18, opt 500) |
| Victim pool | CS / BSC-USD pair `0x6BC2823De2c3718D3669C2E7036E1D888C4107a1` |
| Flash pool | BSC-USD pair `0x7EFaEf62fDdCCa950418312c6C91Aef321375A00` (80M) |
| Attack tx | `0x906394b2ee093720955a7d55bff1666f6cf6239e46bea8af99d6352b9687baa4` |
| Loss | **~684,175.11 BSC-USD** |
| Bug class | Stale `sellAmount` + public transfer-triggered pool burn → `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *CS_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "CS_exp" (rewrite)

Every sell writes `sellAmount`; the next transfer triggers `sync()`, burning 80% of it out of the pair. 80M BSC-USD flash → pump pool to ~81.77M BSC-USD / 61,289 CS → loop (3,000 CS sell + 2-wei self-transfer) ~163× → **+684,175.11 BSC-USD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-CS_exp` forks BSC at block **28,466,976**:

- PoC: 80M BSC-USD flash → pump → 163× (sell 3,000 CS + burn via self-transfer) → **+684,175.11 BSC-USD** (tx `0x906394b2…baa4`).
- Registry notes: CS v0.8.18 opt 500; classes `vuln/logic/state-update · vuln/logic/incorrect-state-transition · vuln/defi/slippage`.
