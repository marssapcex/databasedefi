# 2022-10 — RES token: the permissionless `thisAToB()` swaps the parked RES fee through the RES/USDT pair, then burns that same amount *from the pair* and `sync()`s — real USDT out, RES reserve unchanged — ~$290,671

**Registry note:** this incident is recorded in the registry as **two entries for the same two attack txs** — `2022-10-RES_exp` (this folder) and `2022-10-RES_exp2` (the `thisAToB()` variant reproduction); both are covered here.

**Incident summary:** **`RES`** (`BEP20TokenA` `0xecCD8B08Ac3B587B7175D40Fb9C60a20990F8D21`, Solidity v0.5.16, optimizer off) is a fee-on-transfer "DeFi" token. Every buy/sell skims a fee and a slice of it is parked in the **token contract's own balance** (`_distSellFee` / `_distBuyFee` → `_distB(…, address(this))`). A routine called **`_thisAToB()`** — reachable through the **permissionless wrapper `thisAToB()`** — is meant to convert that parked RES into the sister token `ALL` and "burn the equivalent RES from the LP". Its implementation:

```solidity
function _thisAToB() internal{
    if (_balances[address(this)] > _minAToB){
        uint256 burnNumber = _balances[address(this)];
        _approve(address(this),_pancakeRouterToken, _balances[address(this)]);
        IPancakeRouter(_pancakeRouterToken).swapExactTokensForTokensSupportingFeeOnTransferTokens(
            _balances[address(this)], 0, _pathAToB, address(this), block.timestamp);  // RES → USDT → ALL
        _burn(_swapV2Pair, burnNumber);          // deletes RES from the USDT/RES pair
        IPancakePair(_swapV2Pair).sync();         // forces the smaller balance to be the reserve
    }
}
```

It does **two** value-destroying things at once: (1) it swaps the contract's RES through the USDT/RES pool (`_pathAToB = [RES, USDT, ALL]`) — RES goes in, **USDT comes out**; (2) it then **burns `burnNumber` RES straight out of the pair's balance** and `sync()`s. `burnNumber` is the *pre-swap* contract balance — exactly the amount the swap just deposited — so the burn **erases the RES the swap added back to the pool**, leaving the pair's RES reserve effectively unchanged but its **USDT reserve permanently drained**.

On **6 October 2022** (BSC, fork block **21,948,016**; attacker EOA `0x986b2e2a1cf303536138d8ac762447500fd781c6`, contract `0xFf333DE02129AF88aAe101ab777d3f5D709FeC6f`; txs `0xe59fa48212c4ee716c03e648e04f0ca390f4a4fc921a890fded0e01afa4ba96d` and `0xef19a4dfd69874d5efda3e38b5a19cae4e0b0bdc95769760bd85ede4d15609ac`):
1. with stacked DODO flash loans of USDT, **buys RES four times**, pumping the contract's RES self-balance (each buy's fee parks 5/15 of the fee into `address(this)`) and **cornering the pool** — draining the USDT/RES pair's RES reserve 1,106,138 → 31,174 RES while loading it with **9,270,740 USDT**;
2. **calls `thisAToB()`** — the routine swaps the parked **118,383 RES** out (pulling **7,334,496 USDT** out of the USDT/RES pair into the USDT/ALL pair), then **burns 118,383 RES from the pair** and `sync()`s;
3. the pool prices RES at ~nothing, so the attacker dumps the remaining RES for the rest of the USDT, repays the flash loans, and nets **180,757.72 USDT** in the reproduced tx (195,442.92 in the second reproduction, `RES_exp`; the two txs total **~$290,671**).

Victim pools: USDT/RES pair `0x05ba2c512788bd95cd6D61D3109c53a14b01c82A`; the USDT/ALL pair `0x1B214e38C5e861c56e12a69b6BAA0B45eFe5C8Eb` is collateral damage. **Loss: ~$290,671 USDT across both attack txs.** Bug class: **broken AMM invariant — a token's `_burn(pool, …)` + `pair.sync()` deletes one side of the reserves with no compensating outflow**.

| Field | Value |
|---|---|
| Date | 6 October 2022 (fork block **21,948,016**) |
| Chain / block | BSC |
| Vulnerable contract | `RES` (`BEP20TokenA`) `0xecCD8B08Ac3B587B7175D40Fb9C60a20990F8D21` (v0.5.16, optimizer off) — permissionless `thisAToB()` |
| Victim pools | USDT/RES `0x05ba2c512788bd95cd6D61D3109c53a14b01c82A`; USDT/ALL `0x1B214e38C5e861c56e12a69b6BAA0B45eFe5C8Eb` |
| Attacker | EOA `0x986b2e2a1cf303536138d8ac762447500fd781c6`; contract `0xFf333DE02129AF88aAe101ab777d3f5D709FeC6f` |
| Attack txs | `0xe59fa48212…ba96d`, `0xef19a4dfd6…609ac` |
| Loss | **~$290,671 USDT** (this single-tx PoC reproduces 195,442.92 USDT net; `RES_exp` 180,757.72) |
| Bug class | Broken AMM invariant — token `_burn(pool, …)` + `pair.sync()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RES_exp2* (and *RES_exp*) reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RES_exp2" (rewrite)

`RES` is a fee-on-transfer "DeFi" token. Every buy/sell skims a fee, and a slice of that fee is parked in the **token contract's own balance** (`_distSellFee` / `_distBuyFee` → `_distB(…, address(this))`). A routine called **`_thisAToB()`** is meant to periodically convert that parked RES into the sister token `ALL` and "burn the equivalent RES from the LP". Its implementation is catastrophically wrong: it (1) **swaps the contract's RES through the USDT/RES pool** (`_pathAToB = [RES, USDT, ALL]`) — RES in, USDT out; then (2) **burns `burnNumber` RES straight out of the pair's balance** and `sync()`s. `burnNumber` is the pre-swap contract balance — exactly what the swap just deposited — so the burn **erases the RES the swap added back to the pool**, leaving the pair's RES reserve unchanged but its USDT reserve permanently drained; `k` collapses in the attacker's favour.

Worst of all, `_thisAToB()` is reachable through the **permissionless** wrapper `thisAToB()` — anyone can call it at any time.

1. Pump the contract's RES self-balance by buying RES four times (each buy's fee parks 5/15 of the fee into `address(this)`), simultaneously **cornering the pool** — the USDT/RES pair's RES reserve goes 1,106,138 → 31,174 RES while loading it with **9,270,740 USDT**.
2. **Call `thisAToB()`** — the routine swaps the parked **118,383 RES** out (pulling **7,334,496 USDT** out of the USDT/RES pair into the USDT/ALL pair), then **burns 118,383 RES from the pair** and `sync()`s.
3. Dump the remaining RES for the rest of the USDT; repay the flash loans.

---

## Addendum — the registry reproduction in numbers

The registry entries `2022-10-RES_exp` and `2022-10-RES_exp2` fork BSC at block **21,948,016**:

- PoC: DODO flash-loaned USDT → 4× buy RES → `thisAToB()` swaps 118,383 RES for **7,334,496 USDT** and burns 118,383 RES from pair `0x05ba…c82A` + `sync()` → dump the rest → **195,442.92 USDT net** in this tx; the paired reproduction (`RES_exp`) shows **180,757.72 USDT net**; combined loss **~$290,671** across both txs.
- Registry notes: RES/ALL/Pair Solidity v0.5.16 optimizer off, PoC Solc 0.8.34; bug class "broken AMM invariant — a token's `_burn(pool, …)` + `pair.sync()` deletes one side of the reserves with no compensating outflow".
