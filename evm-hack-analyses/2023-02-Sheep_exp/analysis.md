# 2023-02 — SHEEP: `burn()` subtracts a *t-space* amount from an *r-space* balance, raising the reflection rate — ~280 burns inflate the pair's reported SHEEP until `sync()` writes reserve0 = 1 wei against 418.47 WBNB; +16.394 WBNB

**Incident summary:** **`SHEEP`** (`CoinToken`, RFI-style reflection token, `0x0025B42bfc22CbbA6c02d23d4Ec2aBFcf6E014d4`, Solidity v0.8.2, optimizer 200 runs) keeps a reflection supply `_rTotal` and a true supply `_tTotal`, with `balanceOf = _rOwned[acc] / currentRate`, `currentRate = rSupply / tSupply`. The public **`burn(uint256 _value)`** → `_burn` does **`_rOwned[msg.sender] -= _value; _tTotal -= _value;`** — it subtracts the *t-space* amount directly from an *r-space* balance. Because one t-unit equals `currentRate` r-units (astronomically large), each burn removes a negligible sliver of the burner's r-balance while shrinking `_tTotal` by a full t-unit — driving `currentRate` **up**, and **inflating every remaining holder's `balanceOf` for free**. The SHEEP/WBNB pair (`0x912DCfBf1105504fB4FF8ce351BEb4d929cE9c24`) is such a holder: its **cached** reserves stay put while its reported `balanceOf(pair)` climbs far above them.

Attack (BSC, block **25,543,755**, Feb 2023, tx `0x61293c6dd5211a98f1a26c9f6821146e12fb5e20c850ad3ed2528195c8d4c98e`; DODO DPP advanced `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` flash loan 380 WBNB; PoC `ContractTest` `0x7FA9385b…1496`):
1. swaps the **380 WBNB → SHEEP** via `swapExactTokensForTokensSupportingFeeOnTransferTokens`, receiving **~25.910 SHEEP**;
2. loops **`SHEEP.burn(balanceOf(this))`** while `SHEEP.balanceOf(pair) > 2` — **~280 iterations**; each burn shrinks `_tTotal` and inflates the pair's `balanceOf`; after the loop the pair's `balanceOf` reads **1 wei** while its cached SHEEP reserve is still ~2.797 and its WBNB reserve is the full **418.471 WBNB**;
3. calls **`Pair.sync()`** — commits the distorted balances: `Sync(reserve0: 1, reserve1: 418470984903412245858)`, collapsing `k`;
4. the attacker's position is then worth nearly the whole WBNB side: ends with **16,393,908,411,541,380,869 wei = 16.394 WBNB**.

**Loss: ~16.394 WBNB drained from the SHEEP/WBNB pair.** Bug class: **reflective (r-space / t-space) token whose public `burn()` mutates `_rOwned` and `_tTotal` in mismatched units, letting an arbitrary caller inflate the AMM pair's `balanceOf` and then `sync()` the distorted reserve to break `x·y = k`**.

| Field | Value |
|---|---|
| Date | Feb 2023 (block **25,543,755**) |
| Chain / block | BSC |
| Vulnerable contract | SHEEP `CoinToken` `0x0025B42bfc22CbbA6c02d23d4Ec2aBFcf6E014d4` (v0.8.2, opt 200) — `burn()` |
| Victim pool | SHEEP/WBNB pair `0x912DCfBf1105504fB4FF8ce351BEb4d929cE9c24` |
| Flash source | DODO DPP advanced `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` (380 WBNB) |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` |
| Attack tx | `0x61293c6dd5211a98f1a26c9f6821146e12fb5e20c850ad3ed2528195c8d4c98e` |
| Loss | **~16.394 WBNB** |
| Bug class | Reflective `burn()` unit mismatch → pair balance inflation → `sync()` breaks `k` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Sheep_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Sheep_exp" (rewrite)

`SHEEP`'s `burn(_value)` does `_rOwned[msg.sender] -= _value; _tTotal -= _value;` — mixing t-space and r-space. Each call raises `currentRate`, inflating every holder's `balanceOf` including the pair's.

1. Flash-borrow 380 WBNB (DODO) → swap to ~25.910 SHEEP.
2. ~280× `burn(balanceOf(this))` while pair `balanceOf > 2` → pair reports 1 wei SHEEP.
3. `Pair.sync()` → reserve0 = 1, reserve1 = 418.47 WBNB.
4. Ends with **16.393908411541380869 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-Sheep_exp` forks BSC at block **25,543,755**:

- PoC: DODO 380 WBNB → 25.91 SHEEP → ~280 burns → pair SHEEP balance 1 wei → `sync()` (1 wei / 418.47 WBNB) → **+16.393908 WBNB** (tx `0x61293c6d…c98e`).
- Registry notes: CoinToken v0.8.2 opt 200; classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
