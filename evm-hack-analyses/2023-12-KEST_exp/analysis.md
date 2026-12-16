# 2023-12 — KEST (KEKESANTA): the 2% buy/sell fee is taken from the **recipient credit**, so on a sell the pair is credited `amount − fee` while the sender is debited in full — a permanent gap between cached `reserveKEST` and real balance; a 9-iteration loop of router buy → direct transfer + `skim()` → read stale reserve → `swap()` bleeds the WBNB side 9.461 → 0.166: +9.115 WBNB

**Incident summary:** **`KEKESANTA` (KEST)** (`0x7dda132dd57b773a94E27c5CAA97834A73510429`, Solidity v0.8.19, optimizer off, 1e30 supply) is a deflationary BEP-20 charging a **2% fee on every buy and sell** against its own PancakeSwap pair (`0x2D9fFa7ea5D1aAabA58e60168517b49F57E7f85b`), with fees routed to `marketWallet` (lines 725-727, 927-931). Crucially the fee is applied to the **recipient credit** of the transfer (KEKESANTA.sol:967-991): on a *sell* (`isMarket(to)`) the contract credits the pair only `amount − fee` while debiting the sender the full `amount` — so the 2% never lands in the pair. A PancakeSwap pair caches reserves separately from `balanceOf` and resyncs in `mint`/`burn`/`swap`/`skim`/`sync`; the fee opens a permanent, attacker-pumpable gap between cached `reserveKEST` and the real KEST balance.

Attack (BSC, block **34,402,343**, **December 16, 2023**, tx `0x2fcee04e64e54f3dd9c15db9ae44e4cbdd57ab4c6f01941a3acf470dc60bfc16`; attacker EOA `0x90c4c1aa895a086215765ec9639431309633b198`, contract `0xc25979956d6f6acfc3702c68dff7a4d871eee4aa`; Radiant `LendingPool` `0xd50Cf00b6e600Dd036Ba8eF475677d816d6c4281` flash of 200 WBNB at 0.09%):
1. flash-borrows **200 WBNB**, seeds the pair with KEST and mints LP;
2. runs a **9-iteration loop**: buys KEST with all its WBNB via the router; `transfer`s that KEST directly into the pair and calls `skim()` (the 2% fee keeps the pair's *balance* below a fair resync); reads the stale `reserveKEST`, computes `amountIn = balanceOf(pair) − reserveKEST`, and calls `swap()` **directly** to pull WBNB out at the manipulated price; recycles via `swapTokensForExactTokens` + `removeLiquidityETH`;
3. repays 200.18 WBNB → net **+9.115 WBNB**; pair WBNB reserve 9.461 → **0.166**, KEST reserve 4.77e29 → **2.96e31**.

**Loss: ~9.295 WBNB drained (net +9.115 WBNB).** Bug class: **fee-on-transfer token de-syncing AMM reserves from real balances, weaponized via `skim()` + direct `swap()`**.

| Field | Value |
|---|---|
| Date | Dec 16, 2023 (block **34,402,343**) |
| Chain / block | BSC |
| Vulnerable contract | `KEKESANTA` `0x7dda132dd57b773a94E27c5CAA97834A73510429` (v0.8.19, opt off) |
| Victim pool | KEST/WBNB pair `0x2D9fFa7ea5D1aAabA58e60168517b49F57E7f85b` |
| Flash-loan source | Radiant `LendingPool` `0xd50Cf00b…4281` (200 WBNB) |
| Attacker | EOA `0x90c4c1aa…b198` / contract `0xc2597995…e4aa` |
| Attack tx | `0x2fcee04e64e54f3dd9c15db9ae44e4cbdd57ab4c6f01941a3acf470dc60bfc16` |
| Loss | **+9.115 WBNB** |
| Bug class | FoT recipient-credit fee + skim/swap desync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *KEST_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "KEST_exp" (rewrite)

9× [router buy → transfer+skim → stale-reserve `swap()`] → WBNB reserve 9.461 → 0.166 → **+9.115 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-KEST_exp` forks BSC at block **34,402,343**:

- PoC: KEST reserve 4.77e29 → 2.96e31; net **+9.115 WBNB** (tx `0x2fcee04e…fc16`).
- Registry notes: classes `vuln/logic/state-update · vuln/defi/slippage`.
