# 2023-05 — GPT token: every transfer to/from the pair fires a hook that `removeLiquidity`s the token's own LP, sells/burns GPT, and leaves unsynced surplus — a 50× loop of `0.5 GPT` in + `pair.skim(self)` destroys the GPT reserve (96.56 → 47.93) and the accumulated 21.20 GPT sells for 119,989.31 BUSD: +19,989.31 BUSD

**Incident summary:** **`GPT`** (`0xa1679abEF5Cd376cC9A1C4c2868Acf52e08ec1B3`) is a "reflection + auto-liquidity + buy-back-and-burn" token. Its transfer logic — triggered whenever GPT moves **to/from the pair** (`0x77a684943aA033e2E9330f12D4a1334986bCa3ef`, BUSD/GPT, token0 BUSD, token1 GPT) — does three AMM-touching things in one call: (1) pulls its own protocol-owned LP out via `PancakeRouter.removeLiquidity(...)` (which calls `pair.burn()`); (2) pushes BUSD back into the pair and sells/burns GPT through a direct `pair.swap(...)`; (3) charges a 5% transfer tax. All of that mutates the pair's balances **without preserving `k`** and leaves *unsynced surplus* in the pair, which anyone can sweep with PancakeSwap's permissionless **`skim(to)`**.

Attack (BSC, block **28,494,868**, ~24 May 2023, tx `0xb77cb34cd01204bdad930d8c172af12462eef58dea16199185b77147d6533391`; Phalcon analysis; flash-borrow ~2,625,146 BUSD across five chained DODO `DPPOracle` pools; PoC `CSExp` `0x7FA9385b…1496`):
1. flash-borrows **~2,625,146 BUSD** across 5 DODO `DPPOracle` pools;
2. buys **22.45 GPT** with 100,000 BUSD;
3. runs a **50× loop**: send `0.5 GPT` into the pair (firing the transfer hook: `removeLiquidity` + sell/burn GPT, BUSD moved around) → **`pair.skim(self)`** to sweep the surplus back out;
4. each round shrinks the pair's **GPT reserve** (token1 from **96.56 → 47.93 GPT**) while the BUSD reserve stays ~390–407k — GPT becomes wildly scarce inside the pool, and the attacker accumulates GPT (ends with **21.20 GPT**);
5. **sells the accumulated 21.20 GPT** in one swap for **119,989.31 BUSD**;
6. repays all five flash loans; keeps **+19,989.31 BUSD**.

**Loss: ~19,989.31 BUSD.** Bug class: **deflationary-token transfer hook performs AMM-mutating actions; combined with permissionless `skim()` → constant-product invariant manipulation/pool drain**.

| Field | Value |
|---|---|
| Date | ~2023-05-24 (fork block **28,494,868**) |
| Chain / block | BSC |
| Vulnerable contract | `GPT` `0xa1679abEF5Cd376cC9A1C4c2868Acf52e08ec1B3` |
| Victim pool | BUSD/GPT pair `0x77a684943aA033e2E9330f12D4a1334986bCa3ef` (Pair v0.5.16) |
| Flash source | 5 DODO `DPPOracle` pools (v0.6.9) — ~2,625,146 BUSD |
| Attack tx | `0xb77cb34cd01204bdad930d8c172af12462eef58dea16199185b77147d6533391` |
| Loss | **+19,989.31 BUSD** |
| Bug class | Transfer hook + `skim()` pool invariant manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GPT_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (reference: Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GPT_exp" (rewrite)

GPT's transfer hook `removeLiquidity`s its own LP, sells/burns GPT, and leaves surplus in the pair. 5 DODO flash loans (~2.625M BUSD) → buy 22.45 GPT → 50× (send 0.5 GPT + `skim`) → reserve1 96.56 → 47.93 GPT → sell 21.20 GPT for 119,989.31 BUSD → **+19,989.31 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-GPT_exp` forks BSC at block **28,494,868**:

- PoC: ~2,625,146 BUSD flash → 50× loop + `skim` → **+19,989.31 BUSD** (tx `0xb77cb34c…3391`).
- Registry notes: classes `vuln/defi/slippage · vuln/defi/sandwich-attack · vuln/logic/incorrect-order-of-operations`.
