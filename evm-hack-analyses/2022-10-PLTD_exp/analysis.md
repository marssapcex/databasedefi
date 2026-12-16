# 2022-10 — PLTD (Plantworld): every sell accumulates `_bron = 50%` of the sold amount, and the next plain transfer burns that much PLTD *out of the pair* and `sync()`s — the pool collapses and 24,497.86 USDT drains

**Incident summary:** **`PLTD`** ("Plantworld", `0x29b2525e11BC0B0E9E59f705F318601eA6756645`, Solidity v0.8.7, optimizer off) is a "reflection"/fee-on-transfer token with a homegrown deflation gimmick: on **every sell** it silently accumulates a counter **`_bron` equal to 50% of the sold amount**; on the **next ordinary transfer**, if `_bron > 0`, it **burns that many PLTD directly out of the liquidity pair** and calls **`pair.sync()`**. This is an *un-compensated* removal of one side of the pool's reserves — PLTD is deleted from the pair, no USDT leaves, and `sync()` forces the pair to accept the shrunken PLTD balance as its new reserve. Because **anyone can drive `_bron` by selling** and **anyone can trigger the burn with a plain transfer**, the whole thing is permissionless.

On **17 October 2022** (BSC block **22,252,045**, tx `0x8385625e9d8011f4ad5d023d64dc7985f0315b6a4be37424c7212fe4c10dafe0`) the attacker (EOA/tx.origin `0xD7B7218D778338Ea05f5Ecce82f86D365E25dBCE`-funded):
1. **flash-borrows 660,000 USDT** from two DODO pools (`DPPAdvanced` `0xD7B7218D…dBCE` + `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A`);
2. **buys** PLTD, shrinking the pool's PLTD reserve **1,631,450 → 58,529.94** while pushing USDT up to **684,497.86**;
3. **sells back** `2 × 58,529.94 − 1 wei = 117,059.89 PLTD` purely to set **`_bron = 58,529.94`**;
4. **`skim()`s** the excess PLTD back out (a buy-side transfer leaves `_bron` intact);
5. **triggers the burn** with a 1 PLTD transfer to `tx.origin` — `_bron` (58,529.94 PLTD) is burned **from the pair** and `sync()`ed, crashing the pair's PLTD reserve to **1 wei**;
6. **dumps** ~48,784 PLTD into the degenerate pool and pulls out **all 684,497.86 USDT**;
7. repays the 660,000 USDT flash loans and keeps **24,497.86 USDT** — the pool's original USDT liquidity, to the wei.

Victim pool: PancakePair PLTD/USDT `0x4397C76088db8f16C15455eB943Dd11F2DF56545`. **Loss: 24,497.86 USDT (~$24.5K) — the entire honest USDT reserve of the PLTD/USDT pool.** Bug class: **reflection-token deflation logic burning tokens out of the AMM pair + `sync()`, breaking the constant-product invariant**.

| Field | Value |
|---|---|
| Date | 17 October 2022 (block **22,252,045**) |
| Chain / block | BSC |
| Vulnerable contract | `PLTD` ("Plantworld") `0x29b2525e11BC0B0E9E59f705F318601eA6756645` (v0.8.7, optimizer off) — `_bron` burn-from-pair + `sync()` |
| Victim pool | PancakePair PLTD/USDT `0x4397C76088db8f16C15455eB943Dd11F2DF56545` |
| Flash-loan sources | DODO `DPPAdvanced` `0xD7B7218D778338Ea05f5Ecce82f86D365E25dBCE` + DODO `DPPOracle` `0x9ad32e3054268B849b84a8dBcC7c8f7c52E4e69A` |
| Attacker | EOA/tx.origin `0xD7B7218D778338Ea05f5Ecce82f86D365E25dBCE`-funded EOA |
| Attack tx | `0x8385625e9d8011f4ad5d023d64dc7985f0315b6a4be37424c7212fe4c10dafe0` |
| Loss | **24,497.86 USDT (~$24.5K)** — pool's entire honest USDT reserve |
| Bug class | Reflection-token deflation burning tokens out of the AMM pair + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *PLTD_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Beosin Alert** — disclosure tweet, 17 Oct 2022 — <https://twitter.com/BeosinAlert/status/1582181583343484928>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "PLTD_exp" (rewrite)

`PLTD` is a reflection/fee-on-transfer token. On **every sell** it silently accumulates a counter `_bron` equal to **50% of the sold amount**. On the **next ordinary transfer** (`_tokenTransfer` branch), if `_bron > 0` it **burns that many PLTD directly out of the liquidity pair** and calls `pair.sync()`. That is an un-compensated removal of one side of the pool: PLTD is deleted from the pair, no USDT leaves, and `sync()` forces the pair to accept the shrunken PLTD balance as its new reserve. A single such operation collapses `k` and makes PLTD almost free to acquire against the untouched USDT side. Because anyone can drive `_bron` by selling and anyone can trigger the burn by doing a plain transfer, the whole thing is permissionless.

1. Flash-borrow **660,000 USDT** from two DODO pools.
2. **Buy** PLTD, shrinking the pool's PLTD reserve 1,631,450 → **58,529.94** while pushing USDT up to **684,497.86**.
3. **Sell back** `2×58,529.94 − 1 wei = 117,059.89 PLTD` to set `_bron = 58,529.94`.
4. **`skim()`** the excess PLTD back out (leaves `_bron` intact).
5. **Trigger the burn** with a 1 PLTD transfer to `tx.origin` → `_bron` burned from the pair and `sync()`ed, crashing the pair's PLTD reserve to **1 wei**.
6. **Dump** ~48,784 PLTD into the degenerate pool and pull out **all 684,497.86 USDT**.
7. Repay the 660,000 USDT flash loans and keep **24,497.86 USDT** — exactly the pool's original USDT liquidity.

**Background.** `PLTD` is a classic BSC "reflection + fee-on-transfer" token with a homegrown deflation gimmick; the pair is registered the first time a large `transferFrom` is seen (`uniswapV2Pair`), and `_transfer` routes every transfer into one of three branches.

---

## 2. Beosin Alert — disclosure (rewrite)

Beosin's alert flags the PLTD/USDT pool drain on BSC on 17 Oct 2022 (reference disclosure for the reproduction above).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-PLTD_exp` forks BSC at block **22,252,045**:

- PoC: DODO flash loans 660,000 USDT → buy → sell 117,059.89 PLTD to set `_bron = 58,529.94` → `skim()` → 1 PLTD transfer burns `_bron` from pair `0x4397…6545` + `sync()` → dump ~48,784 PLTD → 684,497.86 USDT out → repay → **24,497.86 USDT** (tx `0x8385625e…afe0`).
- Registry notes: PLTD Solidity v0.8.7, optimizer off; bug class "reflection-token deflation logic burning tokens out of the AMM pair + `sync()`, breaking the constant-product invariant".
