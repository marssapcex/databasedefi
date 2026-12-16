# 2022-12 — APC (ArenaPlay): the internal APC↔MUSD `swap()` values tokens with PancakeSwap's spot `getAmountOut(1e18, reserve0, reserve1)`, so a 500,000 USDT flash pump/dump round-trip is paid the difference in MUSD/APC

**Incident summary:** The **ArenaPlay (APC)** project ships an internal **`swap(fromToken, toToken, amount)`** contract behind a `TransparentUpgradeableProxy` at `0x5a88114F02bfFb04a9A13a776f592547B3080237` (impl `0xc6Fc79db585BF2cC613913F3c24B999a676944Ac` at the fork block; v0.8.2, optimizer 1, 200 runs) that lets users trade **APC** (`0x2AA504586d6CaB3C59Fa629f74c586d78b93A025`, v0.6.12, optimizer off) ↔ **MUSD** (`0x473C33C55bE10bB53D81fe45173fcc444143a13e`). Instead of a pool or a fixed peg, it **prices each side of the trade by calling PancakeSwap's `getAmountOut(1e18, reserve0, reserve1)` on the APC/USDT pair** `0x3DE032D5D11c94d2d79dBa0c34D7851FFAA05DD8` at the instant of execution — i.e. it treats the **spot AMM price** as ground truth, trivially manipulable with a same-block flash loan.

Attack (BSC, fork block **23,527,906**, ~1–2 December 2022; live txs `0xbcaecea2044101c80f186ce5327bec796cd9e054f0c240ddce93e2aead337370` and `0xf2d4559aeb945fb8e4304da5320ce6a2a96415aa70286715c9fcaf5dbd9d7ed2`):
1. borrows **500,000 USDT** from a DODO flash-loan pool;
2. **pumps** — buys APC on PancakeSwap with the whole 500k USDT, pushing APC's spot price up;
3. calls the project **`swap(APC → MUSD, 100k APC)`** — the contract reads the *inflated* spot price and hands back **~112,565 MUSD** for 100,000 APC (≈1.13 USDT per APC);
4. **dumps** — sells APC back to USDT, crashing APC's spot price to ~0.82 USDT;
5. calls **`swap(MUSD → APC)`** with the 112,565 MUSD — the contract reads the *deflated* price and returns **~135,561 APC**;
6. sells the net extra APC on PancakeSwap and repays the flash loan — **+35,561 "free" APC → 7,626.99 USDT** pure profit in the PoC; the project swap ate the loss on both legs.

**Loss:** the PoC reproduces **+7,626.99 USDT** in one cycle; the two live txs drained substantially more of the project's APC/MUSD reserves. Bug class: **insecure price oracle — using a manipulable spot AMM `getAmountOut` to value tokens in an OTC-style swap; no TWAP, no freshness check, flash-loan-pumpable**.

| Field | Value |
|---|---|
| Date | ~1–2 December 2022 (fork block **23,527,906**) |
| Chain / block | BSC |
| Vulnerable contract | APC internal swap `TransparentUpgradeableProxy` `0x5a88114F02bfFb04a9A13a776f592547B3080237` (impl `0xc6Fc79db…44Ac`) |
| Price oracle | PancakeSwap APC/USDT pair `0x3DE032D5D11c94d2d79dBa0c34D7851FFAA05DD8` (token0 = APC, token1 = USDT) |
| Victim token | APC `0x2AA504586d6CaB3C59Fa629f74c586d78b93A025`; MUSD `0x473C33C55bE10bB53D81fe45173fcc444143a13e` |
| Attacker | live EOA/contract per BlockSec; PoC `ContractTest` `0x7FA9385b…1496` |
| Attack txs (live) | `0xbcaecea2044101c80f186ce5327bec796cd9e054f0c240ddce93e2aead337370`, `0xf2d4559aeb945fb8e4304da5320ce6a2a96415aa70286715c9fcaf5dbd9d7ed2` |
| Loss | **+7,626.99 USDT PoC per cycle**; live attacks drained substantially more |
| Bug class | Insecure price oracle — manipulable spot AMM `getAmountOut` in an OTC-style swap |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *APC_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **BlockSec** — APC incident analysis (live txs) — <https://phalcon.blocksec.com/tx/bsc/0xbcaecea2044101c80f186ce5327bec796cd9e054f0c240ddce93e2aead337370>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "APC_exp" (rewrite)

The ArenaPlay (APC) project ships an internal `swap(fromToken, toToken, amount)` contract (behind a `TransparentUpgradeableProxy`) letting users trade APC ↔ MUSD. Instead of maintaining its own pool or a fixed peg, it prices each side by calling PancakeSwap's **`getAmountOut(1e18, reserve0, reserve1)`** on the APC/USDT pair at the instant the trade executes — treating the spot AMM price as ground truth. Spot AMM prices are trivially manipulable with a same-block flash loan:

1. Borrow **500,000 USDT** from DODO.
2. **Pump** — buy APC on PancakeSwap with the 500k USDT.
3. Call the project `swap(APC → MUSD, 100k APC)` — the contract reads the inflated price and returns ~**112,565 MUSD** (≈1.13 USDT/APC).
4. **Dump** — sell APC back to USDT, crashing the price to ~0.82 USDT.
5. Call `swap(MUSD → APC)` for the 112,565 MUSD — returns ~**135,561 APC**.
6. Sell the extra APC and repay the loan → **35,561 free APC → 7,626.99 USDT**.

`APCToken` is a taxed ERC20 (burn/fund/LP fee on AMM trades) and token0 of the APC/USDT pair.

---

## 2. BlockSec — APC incident analysis (rewrite)

BlockSec's transaction traces for the two live attacks (`0xbcaecea2…3370`, `0xf2d4559a…7ed2`) show the same pattern at scale: flash-loan pump of the APC/USDT pair price, then repeated internal `swap()` calls pricing APC/MUSD off the manipulated spot rate.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-APC_exp` forks BSC at block **23,527,906**:

- PoC: 500,000 USDT DODO flash loan → pump APC → project `swap(APC→MUSD, 100k)` → 112,565 MUSD → dump APC → `swap(MUSD→APC)` → 135,561 APC → sell → **+7,626.99 USDT** (txs `0xbcaecea2…3370`, `0xf2d4559a…7ed2` live).
- Registry notes: APC v0.6.12 optimizer off; swap proxy v0.8.2 optimizer 1; bug class "insecure price oracle — using a manipulable spot AMM `getAmountOut` to value tokens in an OTC-style swap".
