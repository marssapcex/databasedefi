# 2023-03 — BIGFI: `burn()` decrements `_rOwned` and `_tTotal` but **never `_rTotal`** — `rate = _rTotal / _tTotal` explodes, collapsing the pair's `balanceOf` to 1 wei, `sync()` writes reserve 1 and a 200,000 USDT flash-buy is sold back for 30,306.10 USDT

**Incident summary:** **BIGFI** (`DxBurnToken` `0xd3d4B46Db01C006Fb165879f343fc13174a1cEeB`, Solidity v0.8.7, optimizer 200 runs) is a reflection/deflation ERC20 (`RDeflationERC20`): balances live in a reflection space (`_rOwned`, summed by `_rTotal`) and a real space (`_tOwned`/`_tTotal`), with `balanceOf = _rOwned[holder] / rate`, `rate = _rTotal / _tTotal`. Its public **`burn(uint256 amount)`** decrements `_rOwned[msg.sender]` and **`_tTotal` — but never decrements `_rTotal`**. Burning supply while leaving the reflection space unchanged makes **`rate = _rTotal / _tTotal` explode**, so every *other* holder's `balanceOf` is re-scaled downward — for free.

Attack (BSC, block **26,685,503**, Mar 2023, tx `0x9fe19093a62a7037d04617b3ac4fbf5cb2d75d8cb6057e7e1b3c75cbbd5a5adc`; Saddle-style `SwapFlashLoan` `0x28ec0B36F0819ecB5005cAB836F4ED5a2eCa4D13` 200,000 USDT; PoC `ContractTest` `0x7FA9385b…1496`):
1. flashes **200,000 USDT**, swaps it all to BIGFI through the BIGFI/USDT pair `0xA269556EdC45581F355742e46D2d722c5F3f551a`, ending with ~5.87e21 BIGFI (pair reserve ~3.26e21 BIGFI, total supply before = 20,999,908,387,034,241,742,907,242 wei, pair reserve before = 9,310,990,259,680,030,849,404 wei);
2. calls **`BIGFI.burn(burnAmount)`** with `burnAmount = totalSupply() − 2 * (totalSupply() / balanceOf(Pair))` — the exact amount that drives the pair's `balanceOf` to **1 wei** (burn = 20,999,908,387,034,241,742,894,360 BIGFI);
3. **`Pair.sync()`** forces the pair to re-read `balanceOf(pair)`: BIGFI reserve `3,259,991,215,302,060,148,662` → **1**, USDT reserve untouched; `k` is now ~307e21 · 1 — BIGFI priced as priceless;
4. swaps back and repays the loan, keeping **30,306.103328283570349973 USDT** (`30,306,103,328,283,570,349,973`).

**Loss: 30,306.103328283570349973 USDT drained from the BIGFI/USDT pair.** Bug class: **reflection-token `burn()` desynchronizes `_tTotal` from `_rTotal`, so a holder can collapse every other holder's `balanceOf` (and hence a PancakeSwap pair's reserve) to ~1 wei without moving any tokens — then `sync()` + `swap()` drains the pool**.

| Field | Value |
|---|---|
| Date | Mar 2023 (block **26,685,503**) |
| Chain / block | BSC |
| Vulnerable contract | BIGFI `DxBurnToken` `0xd3d4B46Db01C006Fb165879f343fc13174a1cEeB` (v0.8.7, opt 200) — `burn()` |
| Victim pool | BIGFI/USDT pair `0xA269556EdC45581F355742e46D2d722c5F3f551a` |
| Flash source | Saddle `SwapFlashLoan` `0x28ec0B36F0819ecB5005cAB836F4ED5a2eCa4D13` (200,000 USDT) |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` |
| Attack tx | `0x9fe19093a62a7037d04617b3ac4fbf5cb2d75d8cb6057e7e1b3c75cbbd5a5adc` |
| Loss | **30,306.103328283570349973 USDT** |
| Bug class | Reflection `burn()` leaves `_rTotal` → pair balance collapses to 1 wei |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BIGFI_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BIGFI_exp" (rewrite)

`BIGFI.burn` decrements `_rOwned[msg.sender]` and `_tTotal` but not `_rTotal`; `rate = _rTotal/_tTotal` explodes and every other holder's `balanceOf` shrinks. After a 200,000 USDT flash-buy, the attacker burns `totalSupply() − 2*(totalSupply()/balanceOf(pair))`, pushing the pair's `balanceOf` to 1 wei; `sync()` locks reserve1 = 1 while USDT stays; the position is then cashed out for **30,306.103328283570349973 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-BIGFI_exp` forks BSC at block **26,685,503**:

- PoC: Saddle 200,000 USDT → buy BIGFI → `burn(20.9999e24)` → pair reserve 3.26e21 → 1 wei → `sync()` → swap → **30,306.103328283570349973 USDT** (tx `0x9fe19093…5adc`).
- Registry notes: DxBurnToken v0.8.7 opt 200; classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
