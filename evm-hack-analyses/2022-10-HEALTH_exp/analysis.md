# 2022-10 — HEALTH token: every non-pair transfer burns `burnFee/1000` of the pair's HEALTH balance and calls `sync()`, so 1,000 zero-value self-transfers erase 19M HEALTH and a 40 WBNB flash loan nets 16.64 WBNB

**Incident summary:** **HEALTH** (`0x32B166e082993Af6598a89397E82e123ca44e74E`, Solidity v0.6.12, optimizer 200 runs) is a fee/deflation token whose `_transfer()` contains a "drip burn" feature: once a per-pair timer (`pairStartTime` + `jgTime` = 15 min) has elapsed, **every transfer made by any non-pair address burns `burnFee/1000` of the pair's HEALTH balance and then calls `pair.sync()`**. The trigger has **no access control and no per-caller rate limit**: a `transfer(self, 0)` — a no-op zero-value self-transfer — still passes the `from != uniswapV2Pair` branch and fires the pool burn. On **20 October 2022** (BSC block **22,337,425**, tx `0xae8ca9dc8258ae32899fe641985739c3fa53ab1f603973ac74b424e165c66ccf`) attacker EOA `0xDE78112FF006f166E4ccfe1dfE4181C9619D3b5D` (contract `0x80e5FC0d72e4814cb52C16A18c2F2B87eF1Ea2d4`):
1. **flash-loans 40 WBNB** from DODO DVM `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4`;
2. **buys HEALTH** with the 40 WBNB (30.57M HEALTH out);
3. **spams 1,000 zero-value self-transfers** — each burns **0.1%** of the pair's HEALTH reserve and `sync()`s, dropping the pair's HEALTH from ~30.7M to **~11.3M** while WBNB stays at 78.5 → HEALTH becomes ~2.7× more valuable in pool terms;
4. **sells its HEALTH back** into the mispriced pool, pulling out **56.64 WBNB**;
5. **repays 40 WBNB**, keeping **16.64 WBNB** profit.

Parameters at the fork block: `_totalSupply` 100,000,000 HEALTH; `burnFee` **1** (0.1% of pair balance per qualifying transfer); `devFee` 30 (3%), `bFee` 10 (1%) of transfer value; `jgTime` 900 s; `pairStartTime` elapsed; pair reserves 62,563,539 HEALTH / **38.50 WBNB** (prize) — note the source's constructor initialises fees to 0 and the deployer raised them via `onlyOwner setFee()`. Victim pool: WBNB/HEALTH PancakeSwap V2 pair `0xF375709DbdE84D800642168c2e8bA751368e8D32`. **Loss: 16.64 WBNB (~$3.7K) net profit to the attacker** — the pool's genuine WBNB liquidity was siphoned out. Bug class: **broken AMM invariant — token `_transfer` burns from the pair on *every* transfer and `sync()`s, deflating one reserve uncompensated**.

| Field | Value |
|---|---|
| Date | 20 October 2022 (block **22,337,425**) |
| Chain / block | BSC |
| Vulnerable contract | `HEALTH` token `0x32B166e082993Af6598a89397E82e123ca44e74E` (v0.6.12, optimizer 200) — `_transfer` drip-burn from the pair + `sync()` |
| Victim pool | WBNB/HEALTH PancakeSwap V2 pair `0xF375709DbdE84D800642168c2e8bA751368e8D32` |
| Flash-loan source | DODO DVM (`DPPAdvanced`) `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` |
| Attacker | EOA `0xDE78112FF006f166E4ccfe1dfE4181C9619D3b5D`; contract `0x80e5FC0d72e4814cb52C16A18c2F2B87eF1Ea2d4` |
| Attack tx | `0xae8ca9dc8258ae32899fe641985739c3fa53ab1f603973ac74b424e165c66ccf` |
| Loss | **16.64 WBNB** (~$3.7K) net profit — pool WBNB liquidity siphoned |
| Bug class | Broken AMM invariant — token `_transfer` burns from the pair on every transfer and `sync()`s |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HEALTH_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Poor4ever** — *Some-defivuln-exp* (HEALTH exploit notes) — <https://github.com/Poor4ever/Some-defivuln-exp>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "HEALTH_exp" (rewrite)

`HEALTH` is a fee/deflation token. Its `_transfer()` contains a "drip burn": once a per-pair timer has elapsed, **every transfer made by any non-pair address burns `burnFee/1000` of the pair's HEALTH balance and then calls `pair.sync()`**. The burn deletes HEALTH from the pool. The trigger has **no access control and no rate limit per caller**: a `transfer(self, 0)` still passes the `from != uniswapV2Pair` branch and fires the pool burn. The attacker:

1. **flash-loans 40 WBNB** from DODO DVM;
2. **buys HEALTH** with it (30.57M HEALTH out);
3. **spams 1,000 zero-value self-transfers** — each burns 0.1% of the pair's HEALTH reserve and `sync()`s, dropping the pair's HEALTH ~30.7M → ~11.3M while WBNB stays at 78.5;
4. **sells its HEALTH back** into the mispriced pool, pulling out **56.64 WBNB**;
5. **repays 40 WBNB**, keeping **16.64 WBNB** profit.

**Background.** `HEALTH` is a standard Solidity-0.6 ERC20 with `swapAndLiquify` and configurable fees plus a drip burn: `devFee` 30 (3%) and `bFee` 10 (1%) on every transfer's value, set via `setFee()`; the drip burn is keyed on `pairStartTime`/`jgTime` (15 min), burns `burnFee/1000` of the pair's balance then advances the timer and calls `pair.sync()`. Note that in the constructor the fees are 0 and the deployer raised them via `onlyOwner setFee()`. The vulnerability is the mechanism, not the values.

---

## 2. Poor4ever — HEALTH exploit notes (rewrite)

Each `transfer()` burns **0.1%** of the HEALTH tokens in the pool (`burnValue = _balances[uniswapV2Pair].mul(burnFee).div(1000)`); calling `transfer()` repeatedly consumes the pool's HEALTH, then the attacker sells the HEALTH obtained beforehand by swapping the flash-loaned WBNB, receiving WBNB and profiting.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-HEALTH_exp` forks BSC at block **22,337,425**:

- PoC: DODO DVM flash loan 40 WBNB → buy 30.57M HEALTH → 1,000× `transfer(self, 0)` each burning 0.1% of the pair's HEALTH (`0xF375…8D32`, reserve 62.56M HEALTH / 38.50 WBNB) + `sync()` → pair HEALTH falls to ~11.3M → sell HEALTH for **56.64 WBNB** → repay 40 → **+16.64 WBNB** (tx `0xae8ca9dc…ccf`).
- Registry notes: v0.6.12 optimizer 200; `burnFee` 1, `devFee` 30, `bFee` 10, `jgTime` 900 s; bug class "broken AMM invariant — token `_transfer` burns from the pair on every transfer and `sync()`s".
