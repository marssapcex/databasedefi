# 2023-07 — Bamboo AI: the token's `updatePool(amount)` hook deletes 1% of every sell-side transfer from the **pair's own BAMBOO balance** and `sync()`s — repeat a dust self→pair transfer 10,000 times and `skim()` it back, the BAMBOO reserve collapses 148.77B → 1.34B (−99.1%) while WBNB stays intact: +226.13 WBNB

**Incident summary:** **`BambooAI`** (`0xED56784bC8F2C036f6b0D8E04Cb83C253e4a6A94`, Solidity v0.8.19, optimizer 200 runs) is a fee-on-transfer memecoin whose `_transfer` invokes a private helper **`updatePool(amount)`** on every non-pair transfer once trading has started (line 1207). `updatePool` reaches into the **liquidity pair's** BAMBOO balance, **deletes 1% of the transferred amount from it**, credits that to a hidden hard-coded `Factory` address, then calls **`pair.sync()`** (lines 1240-1247) — an **uncompensated removal of one side of the pool's reserve** while no WBNB ever leaves the pair, nudging `k` downward in the BAMBOO direction on every call.

Attack (BSC, block **29,668,034**, July 2023, tx `0x88a6c2c3ce86d4e0b1356861b749175884293f4302dbfdbfb16a5e373ab58a10`; attacker EOA `0x00703face6621bd207d3b4ac9867058190c0bb09`, contract `0xcdf0eb202cfd1f502f3fdca9006a4b5729aadebc`; WBNB/BAMBOO pair `0x0557713d02A15a69Dea5DD4116047e50F521C1b1`; post-mortem Phalcon, PoC by @eugenioclrc):
1. repeats a tiny self→pair transfer **10,000 times** — each routes through `_transfer → updatePool → sync`, siphoning `amount/100` BAMBOO out of the reserve — and **`skim()`s its own transferred dust back** after each step;
2. over the loop the pool's BAMBOO reserve collapses **148.77B → 1.34B (−99.1%)** while the WBNB reserve is untouched;
3. swaps to drain the WBNB side: **+226.133480422706752470 WBNB** (≈226.13; the live incident reported ~200 BNB).

**Loss: ~226 WBNB (≈$200K+).** Bug class: **token-side AMM-reserve manipulation: a permissionless transfer hook that `_balances[pair] -= x` then `pair.sync()`, breaking the constant-product invariant**.

| Field | Value |
|---|---|
| Date | July 2023 (block **29,668,034**) |
| Chain / block | BSC |
| Vulnerable contract | `BambooAI` `0xED56784bC8F2C036f6b0D8E04Cb83C253e4a6A94` (v0.8.19, opt 200) — `updatePool` |
| Victim pool | WBNB/BAMBOO pair `0x0557713d02A15a69Dea5DD4116047e50F521C1b1` |
| Attacker | EOA `0x00703face…bb09` / contract `0xcdf0eb20…adeb` |
| Attack tx | `0x88a6c2c3ce86d4e0b1356861b749175884293f4302dbfdbfb16a5e373ab58a10` |
| Loss | **+226.133 WBNB** |
| Bug class | Sell hook shrinks pair balance + `sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bamboo_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon/@eugenioclrc)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bamboo_exp" (rewrite)

`updatePool` subtracts `amount/100` from `_balances[pair]` and syncs. 10,000 dust transfers + skims collapse BAMBOO reserve 148.77B → 1.34B; swap → **+226.133 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Bamboo_exp` forks BSC at block **29,668,034**:

- PoC: 10,000× transfer/skim → reserve −99.1% → swap → **+226.133480422706752470 WBNB** (tx `0x88a6c2c3…8a10`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/defi/slippage · vuln/logic/incorrect-order-of-operations`.
