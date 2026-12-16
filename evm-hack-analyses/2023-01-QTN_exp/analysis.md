# 2023-01 — QTN (QUATERNION): any transfer *from* the pair counts as a "buy" and calls `rebasePlus()` which mints `amount/5` into `_totalSupply` and shrinks `_gonsPerFragment` — 40 helper contracts each `skim()` one chunk, inflating their gon balances, then re-aggregate for ~0.131 WETH

**Incident summary:** **`QUATERNION` (QTN)** (`0xC9fa8F4CFd11559b50c5C7F6672B9eEa2757e1bd`, Solidity v0.6.12, optimizer disabled, 200 runs) is a reflection-style ERC20 keeping balances as "gons" (`_gonBalances[addr]`) converted to user-facing QTN via `_gonsPerFragment = TOTAL_GONS / _totalSupply`. Whenever a transfer has **`from == uniswapV2Pair`** (i.e. looks like a *buy*), `_transfer` calls **`rebasePlus(amount)`**, which **mints `amount/5` into `_totalSupply`** and recomputes `_gonsPerFragment = TOTAL_GONS / _totalSupply` — a smaller number. Because every existing gon balance is divided by that smaller `_gonsPerFragment`, each "buy" **inflates the QTN-equivalent value of every holder's gon balance**, including the attacker's helpers. The pair's own balance is tracked by a separate `uniswapV2PairAmount` accumulator that is *not* revalued, so the pair does not get the same uplift.

Attack (Ethereum mainnet, block **16,430,212**, 17 Jan 2023, tx `0x37cb8626e45f0749296ef080acb218e5ccc7efb2ae4d39c952566dc378ca1c4c` plus second leg `0xfde10ad92566f369b23ed5135289630b7a6453887c77088794552c2a3d1c…`; PoC `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` deploying 40 throwaway `QTNContract` helpers):
1. swaps **2 WETH → 10,192 QTN** out of the pair `0xA8208dA95869060cfD40a23eb11F2158639c829B` and splits it into **40 equal chunks** of ~254.81 QTN;
2. for each chunk: transfers the QTN **directly to the pair**, then calls **`pair.skim(helper)`** — `skim` ships the excess via `QTN.transfer(pair → helper)`, whose `from` is the pair, so it is classified as a buy and fires **`rebasePlus()` 40 times**, each minting `amount/5` and revaluing all gon balances upward;
3. re-aggregates the inflated balances back to the attacker and sells for **~0.131 WETH** (`+131,376,640,477,927,235` wei) — the entire WETH side drained from the pair.

**Loss: ~0.131 WETH net (PoC); pair WETH drained 131,376,640,477,927,235 wei.** Bug class: **reflection/rebase token — `_gonsPerFragment`-denominated balances inflated by repeatedly triggering the buy-path `rebasePlus()` through the pair's permissionless `skim()`, then re-aggregating**.

| Field | Value |
|---|---|
| Date | Jan 17, 2023 (block **16,430,212**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `QUATERNION` `0xC9fa8F4CFd11559b50c5C7F6672B9eEa2757e1bd` (v0.6.12, opt off, 200) — `rebasePlus()` on pair-sourced transfer |
| Victim pool | QTN/WETH pair `0xA8208dA95869060cfD40a23eb11F2158639c829B` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` + 40 `QTNContract` helpers |
| Attack tx | `0x37cb8626e45f0749296ef080acb218e5ccc7efb2ae4d39c952566dc378ca1c4c` (+ `0xfde10ad9…`) |
| Loss | **~0.131 WETH** |
| Bug class | Reflection/rebase `_gonsPerFragment` inflation via buy-path trigger from `skim()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *QTN_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "QTN_exp" (rewrite)

`QUATERNION` stores balances as gons with `_gonsPerFragment = TOTAL_GONS / _totalSupply`. Any transfer with `from == pair` calls `rebasePlus(amount)`: mints `amount/5` to `_totalSupply`, shrinking `_gonsPerFragment` and inflating every holder's QTN-equivalent gon balance. The attacker buys 10,192 QTN with 2 WETH, splits into 40 chunks, and for each sends it to the pair then `skim(helper)` — 40 pair-sourced transfers → 40 `rebasePlus()` calls. Re-aggregated and sold for **~0.131 WETH** (pair WETH drained).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-QTN_exp` forks Ethereum at block **16,430,212**:

- PoC: 2 WETH → 10,192 QTN → 40 chunks → 40× (`transfer` to pair + `skim`) → `rebasePlus` ×40 → sell → **+0.131 WETH** (tx `0x37cb8626…1c4c`).
- Registry notes: Solidity v0.6.12 optimizer off; bug class "reflection/rebase token — `_gonsPerFragment`-denominated balances inflated by the buy-path `rebasePlus()`".
