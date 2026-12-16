# 2023-01 — BRA: `_transfer` charges both buy-tax and sell-tax to the pair on a pair→pair transfer and never calls `sync()` — each `skim(pair)` leaves ~3% extra BRA in the pair, 101 loops inflate 10,539 BRA to 208,628 BRA, sold for 458,917.996 USDT (≈675 WBNB in tx; ~819 BNB across two txs)

**Incident summary:** **`BRAToken`** (`0x449FEA37d339a11EfE1B181e5D5462464bBa3752`, Solidity v0.8.17, optimizer disabled, 200 runs) applies a buy tax when `sender == uniswapV2Pair` and a sell tax when `recipient == uniswapV2Pair` — the two checks are **two independent `if`s, not `if/else`**, so a pair→pair transfer pays **both** taxes. The on-chain `ConfigBRA` sets `BuyTaxTo == SellTaxTo == the BRA/USDT pair itself` (`0x8F4BA1832611f0c364dE7114bbff92ba676AdF0E`), and because the tax destination is the pair and the recipient is also the pair, one `skim()` (`token.transfer(pair, pair, excess)`) leaves the pair holding `excess + buyTax + sellTax` instead of just `excess` — its BRA balance grows by the tax amount each call. `BRAToken._transfer` **never calls `pair.sync()`**, so the pair's cached `reserve0` stays frozen at **8,591 BRA** while the live balance balloons; each subsequent `skim()` re-reads the (larger) `balanceOf(pair)` and re-skims the surplus — a self-amplifying loop.

Attack (BSC, block **24,655,771**, 10 Jan 2023, tx `0x6759db55a4edec4f6bedb5691fc42cf024be3a1a534ddcc7edd471ef205d4047`; DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` flash loan 1,400 WBNB; attacker EOA `0x67a909f2953fb1138bea4b60894b51291d2d0795`, contracts `0x1fae46b350c4a5f5c397dbf25ad042d3b9a5cb07` and `0x6066435edce9c2772f3f1184b33fc5f7826d03e7`):
1. flash-borrows **1,400 WBNB** from DODO;
2. routes **1,000 WBNB** through `WBNB→USDT→BRA` to obtain **10,539.35 BRA**;
3. transfers it to the pair (priming the surplus) and calls **`pair.skim(pair)` 101 times** — each call re-skims the growing surplus;
4. sells the **208,628 BRA "profit"** (`balance − original reserve`) via `pair.swap(0, usdtOut, …)` for **458,917.996 USDT**, routes that through `USDT→WBNB` for **675 WBNB**, repays the loan.

**Loss: ~819 BNB (~$224K) across two txs — `0x6759db55…` (675 WBNB, reproduced here) + `0x4e5b2efa…` (144 WBNB).** Bug class: **token-fee accounting flaw — `_transfer` credits both buy tax AND sell tax to the LP pair's own balance on a pair→pair transfer, without `sync()`; each `skim()` mints ~3% extra BRA into the pair and the inflated surplus is repeatable**.

| Field | Value |
|---|---|
| Date | Jan 10, 2023 (block **24,655,771**) |
| Chain / block | BSC |
| Vulnerable contract | `BRAToken` `0x449FEA37d339a11EfE1B181e5D5462464bBa3752` (v0.8.17, opt off) — `_transfer` double tax to pair |
| Victim pool | BRA/USDT pair `0x8F4BA1832611f0c364dE7114bbff92ba676AdF0E` |
| Flash-loan source | DODO `DPPAdvanced` `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` (1,400 WBNB) |
| Attacker EOA | `0x67a909f2953fb1138bea4b60894b51291d2d0795` |
| Attacker contracts | `0x1fae46b350c4a5f5c397dbf25ad042d3b9a5cb07`, `0x6066435edce9c2772f3f1184b33fc5f7826d03e7` |
| Attack tx (reproduced) | `0x6759db55a4edec4f6bedb5691fc42cf024be3a1a534ddcc7edd471ef205d4047` |
| Loss | **~819 BNB (~$224K)** across two txs (675 WBNB reproduced + 144 WBNB) |
| Bug class | Token-fee accounting — both taxes credited to pair, no `sync()`, repeatable `skim()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BRA_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BRA_exp" (rewrite)

`BRAToken._transfer` has two independent `if`s (buy tax on `sender == pair`, sell tax on `recipient == pair`), both routed to the pair itself (`BuyTaxTo == SellTaxTo == pair`). A pair→pair `transfer` (as inside `skim(pair)`) therefore adds `excess + buyTax + sellTax` to the pair. `_transfer` never calls `sync()`, so `reserve0` stays 8,591 BRA while the live balance grows; each `skim()` re-reads the larger balance and repeats. The attacker borrowed 1,400 WBNB from DODO (`DPPAdvanced`), got 10,539.35 BRA, ran `skim(pair)` **101 times**, and sold 208,628 BRA for 458,917.996 USDT → 675 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-BRA_exp` forks BSC at block **24,655,771**:

- PoC: DODO 1,400 WBNB → 10,539.35 BRA → 101× `skim(pair)` → 208,628 BRA → 458,917.996 USDT → 675 WBNB (tx `0x6759db55…4047`; second tx `0x4e5b2efa…` 144 WBNB).
- Registry notes: BRAToken v0.8.17 optimizer off; classes `vuln/defi/slippage · vuln/logic/state-update`.
