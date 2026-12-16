# 2023-11 — XAI / CoinToken (reflection token): public `burn()` subtracts from `_tTotal` but **leaves `_rTotal` untouched** — `rate = _rTotal / _tTotal` explodes ~2.2e25× and every other holder's `balanceOf`, including the pair's, collapses to 1 wei; `pair.sync()` writes `reserve0 = 1` vs 2,563 WBNB reserve, then 4,594 wei of XAI buys out 2,562.53 WBNB

**Incident summary:** **`CoinToken`** (ticker "XAI", `0x570Ce7b89c67200721406525e1848bca6fF5A6F3`, Solidity v0.8.7, optimizer off) is an RFI/"SafeMoon-style" reflection token: visible balance is derived, `balanceOf = _rOwned[acct] / rate` where `rate = _rTotal / _tTotal` (lines 594-598, 801-804). The public `burn()` (628-630) forwards to `_burn()` (642-647), which subtracts the burned amount from the caller's `_rOwned` **and from `_tTotal`** — but **leaves `_rTotal` untouched**. Because `rate = _rTotal / _tTotal`, shrinking `_tTotal` at fixed `_rTotal` makes `rate` explode and every other account's `balanceOf` — including the XAI/WBNB pair — collapse toward zero.

Attack (BSC, fork **33,503,556**, **13 Nov 2023**, tx `0x2b251e456c434992b9ac7ec56dc166550c4cd7db3adefbf7eb3ab91cef55f9bf`; attacker EOA `0xea75aec151f968b8de3789ca201a2a3a7faeefba`, contract `0x7b11ae85f73b7ee6aa84cc91430581bd952d9ffa`; DODO oracle pool `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` flash of 2,562.00 WBNB; XAI/WBNB pair `0xe633c651e6B3F744e7DeD314CDb243cf606A5F5B`):
1. flash-loans **2,562.00 WBNB**;
2. **buys ~99.96% of the pool's XAI** (receives 9.9956e28 of the 1e29 supply), shrinking the pool's XAI reserve from 4.35e25;
3. calls `XAI.burn(totalSupply − 4596)` on its own balance: `_tTotal` crashes 1e29 → **4,596** while `_rTotal` unchanged → rate spikes ~2.2e25× → the **pool's** XAI `balanceOf` drops 4.35e25 → **1 wei**;
4. `pair.sync()`: reserve0 = **1**, reserve1 stays **2,563.09** WBNB — invariant shattered;
5. sells **4,594 wei** of XAI and pulls out **2,562.53 WBNB**, recovering the loan plus the residual liquidity; net kept **+0.5308 WBNB** (~$160 at the time, most value already sandwiched by competing bots).

**Loss: 2,562.53 WBNB of pool liquidity pulled; net +0.5308 WBNB for this attacker.** Bug class: **reflection-token accounting bug — public `burn()` decrements `_tTotal` but not `_rTotal`, inflating the reflection rate and collapsing other balances to ~0**.

| Field | Value |
|---|---|
| Date | Nov 13, 2023 (fork **33,503,556**) |
| Chain / block | BSC |
| Vulnerable contract | `CoinToken` (XAI) `0x570Ce7b89c67200721406525e1848bca6fF5A6F3` (v0.8.7, opt off) |
| Victim pool | XAI/WBNB pair `0xe633c651e6B3F744e7DeD314CDb243cf606A5F5B` |
| Flash-loan source | DODO pool `0xFeAFe253…d681` (2,562 WBNB) |
| Attacker | EOA `0xea75aec1…efba` / contract `0x7b11ae85…9ffa` |
| Attack tx | `0x2b251e456c434992b9ac7ec56dc166550c4cd7db3adefbf7eb3ab91cef55f9bf` |
| Loss | **2,562.53 WBNB pool drain; net +0.5308 WBNB** |
| Bug class | `burn()` doesn't reduce `_rTotal` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *XAI_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "XAI_exp" (rewrite)

`burn(totalSupply − 4596)` → rate ×2.2e25 → pool balance 1 wei → `sync()` → 4,594 wei XAI → **2,562.53 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-XAI_exp` forks BSC at block **33,503,556**:

- PoC: _tTotal 1e29 → 4,596; pool XAI 4.35e25 → 1; WBNB out 2,562.53; net **+0.5308** (tx `0x2b251e45…f9bf`).
- Registry notes: classes `vuln/logic/state-update · vuln/arithmetic/precision-loss`.
