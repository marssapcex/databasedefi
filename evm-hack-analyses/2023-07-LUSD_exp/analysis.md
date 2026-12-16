# 2023-07 — LUSD (LAYER3): `Loan.supply()` prices collateral via PancakeSwap `getAmountsOut` (spot reserves) — flash ~$2M USDT, skew USDT/BTCB reserves so BTCB reads 30,287 → 13.55M USDT, supply 0.001515 BTCB (~$46) → mint 10,000.41 LUSD → `LUSDPool.withdraw()` pays 9,700.40 real USDT: +9,464.72 USDT

**Incident summary:** LAYER3's **`Loan`** (`0xdeC12a1dCbC1F741cCD02dFd862ab226F6383003`, Solidity v0.8.17) decides how much LUSD to mint for a supplied token by asking the PancakeSwap router how much USDT it is worth **right now** — `router.getAmountsOut()` (line 133), which reads the pair's **instantaneous reserves**, a manipulable spot price. **`LUSDPool`** (`0x637De69F45F3b66D5389F305088A38109aA0cf7C`) redeems LUSD for USDT 1:1 unconditionally (minus nodeFee 2% and lpFee 1%), so a mispriced mint drains real USDT.

Attack (BSC, block **29,756,866**, July 2023, tx `0x1eeef7b9a12b13f82ba04a7951c163eb566aa048050d6e9318b725d7bcec6bfa`; attacker contract `0x21ad028c185ac004474c21ec5666189885f9e518`; LUSD `0x3cD632C2…A60d`; manipulated pair `0x3F803EC2b816Ea7F06EC76aA2B6f2532F9892d62`):
1. **flash-borrows ~$2M USDT** via five chained DODO `DPPOracle` loans + a PancakeSwap USDT/BTCB flash-swap of 800,000 USDT;
2. **skews the USDT/BTCB pool**: 800,000 USDT in, 1.247 BTCB out — reserves move 39,642 USDT / 1.309 BTCB → 839,642 USDT / 0.0619 BTCB; BTCB spot jumps **30,287 → 13.55M USDT**;
3. **supplies 0.001515 BTCB** (≈$46 real) to `Loan`: `getAmountsOut` says 20,000.82 USDT → at 50% `supplyRatio`, **10,000.41 LUSD** is minted;
4. **withdraws** through `LUSDPool.withdraw()` → **9,700.40 USDT** (2% node fee, 1% LP fee);
5. unwinds, repays all flash loans — **+9,464.72 USDT** (SlowMist totals the campaign at ~$16K).

**Loss: ~$9.46K this tx (~$16K campaign).** Bug class: **spot-price oracle manipulation (`getAmountsOut` as a price feed) + flash-loan-funded reserve skew**.

| Field | Value |
|---|---|
| Date | July 2023 (block **29,756,866**) |
| Chain / block | BSC |
| Vulnerable contract | `Loan` `0xdeC12a1dCbC1F741cCD02dFd862ab226F6383003` (v0.8.17) |
| Drained contract | `LUSDPool` `0x637De69F45F3b66D5389F305088A38109aA0cf7C` |
| Token / pool | LUSD `0x3cD632C2…A60d`; PancakeSwap USDT/BTCB `0x3F803EC2…2d62` |
| Attacker contract | `0x21ad028c185ac004474c21ec5666189885f9e518` |
| Attack tx | `0x1eeef7b9a12b13f82ba04a7951c163eb566aa048050d6e9318b725d7bcec6bfa` |
| Loss | **+9,464.72 USDT** |
| Bug class | `getAmountsOut` spot pricing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LUSD_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LUSD_exp" (rewrite)

Skew USDT/BTCB → supply $46 BTCB for 10,000.41 LUSD → withdraw 9,700.40 USDT → **+9,464.72 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-LUSD_exp` forks BSC at block **29,756,866**:

- PoC: 5× DODO + Pancake flash-swap → BTCB to 13.55M → mint 10,000.41 LUSD → withdraw → **+9,464.72 USDT**.
- Registry notes: classes `vuln/oracle/spot-price · vuln/governance/flash-loan-attack`.
