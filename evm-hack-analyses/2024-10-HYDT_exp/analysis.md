# 2024-10 — HYDT Protocol (BSC): `InitialMintV2.initialMint()` values your BNB at "current BNB/USD rate" read by `DataFetcher.quote(...)` — just the **instantaneous reserve ratio** of the PancakeSwap V2 WBNB/USDT pair `(amountA * reserveB) / reserveA` — flash 11,000,000 USDT, crash the WBNB reserve (~8.6× BNB price), send 11 BNB → minted 54,257.9 HYDT instead of ~6,280: +5,702.55 USDT

**Incident summary:** HYDT (`0x9810512Be701801954449408966c630595D0cD51`, BSC; `mint` is `CALLER_ROLE`-gated, HYDT.sol:69-71) is the USD-pegged stablecoin of the "Hydro Protocol" family. **`InitialMintV2`** (`0xA2268Fcc2FE7A2Bb755FbE5A7B3Ac346ddFeDB9B`, 0.8.19) is its bootstrap sale: send BNB → HYDT equal to the **USD value** of your BNB at "1 HYDT = 1 USD" (caps: `INITIAL_MINT_LIMIT = 30,000,000`, `DAILY_INITIAL_MINT_LIMIT = 700,000`); the `Reserve` (`0xc5161aE3437C08036B98bDb58cfE6bBfF876c177`) has the same deposit-pricing bug. The "current BNB/USD rate" is read with `DataFetcher.quote(...)`, which is just the **instantaneous reserve ratio** of the PancakeSwap V2 WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`: `amountB = (amountA * reserveB) / reserveA` (contracts_libraries_DataFetcher.sol:33-42) — spot price, no TWAP, no slippage, no manipulation guard.

Attack (BSC, block **42,985,310**, **October 10, 2024**, tx `0xa9df1bd97cf6d4d1d58d3adfbdde719e46a1548db724c2e76b4cd4c3222f22b3`; credit @TenArmorAlert; flash source PancakeSwap V3 USDT pool `0x92b7807bF19b7DDdf89b706143896d05228f3121`, 11,000,000 USDT + 1,100 USDT fee):
1. flash-borrows **11,000,000 USDT** and dumps it into the WBNB/USDT pair, crashing the WBNB reserve so one BNB looks **~8.6× more expensive**;
2. calls `initialMint()` with a tiny **11 BNB** — the protocol values it at **54,257.9 USD** instead of the honest ~6,280 and mints **54,257.9 HYDT**;
3. sells the over-minted HYDT across PancakeSwap V2/V3, unwinds the manipulation, repays the flash loan;
4. **net +5,702.55 USDT** (~$5,800 per TenArmor/BlockSec).

**Loss: ~$5,800 (5,702.55 USDT net).** Bug class: **oracle / price manipulation — spot AMM reserve ratio used as a trusted price feed**.

| Field | Value |
|---|---|
| Date | October 10, 2024 (block **42,985,310**) |
| Chain / block | BSC |
| Vulnerable contract | `InitialMintV2` `0xA2268Fcc2FE7A2Bb755FbE5A7B3Ac346ddFeDB9B` (0.8.19) |
| Same-bug contract | `Reserve` `0xc5161aE3437C08036B98bDb58cfE6bBfF876c177` |
| Minted asset | HYDT `0x9810512Be701801954449408966c630595D0cD51` |
| Manipulated pool | WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` |
| Flash source | V3 USDT pool `0x92b7807b…3121` (11M USDT) |
| Attack tx | `0xa9df1bd97cf6d4d1d58d3adfbdde719e46a1548db724c2e76b4cd4c3222f22b3` |
| Loss | **+5,702.55 USDT** |
| Bug class | Spot-reserve oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HYDT_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HYDT_exp" (rewrite)

Flash USDT → crash WBNB reserve → `initialMint()` mints 8.6× HYDT for 11 BNB → sell HYDT → +5,702.55 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-HYDT_exp` forks BSC at block **42,985,310**:

- PoC: 11 BNB → 54,257.9 HYDT; flash 11,000,000 USDT + 1,100 fee; net **+5,702.55 USDT** (tx `0xa9df1bd9…22b3`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/oracle/single-source`.
