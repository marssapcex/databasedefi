# 2023-04 — OceanLife (OLIFE): a permissionless `deliver()` burns the caller's reflected balance from global `_rTotal`, collapsing `currentRate = rSupply/tSupply` and inflating the non-excluded AMM pair's derived OLIFE balance from 5.58M to 2.18e20 — then sell the phantom tokens for the whole 32.286 WBNB reserve

**Incident summary:** **`OceanLife`** (`0xb5a0Ce3Acd6eC557d39aFDcbC93B07a1e1a9e3fa`, Solidity v0.8.2 optimizer 200 runs) is a Reflect.Finance-style reflection token: a holder's balance is **derived**, `balanceOf(account) = _rOwned[account] / currentRate`, with `currentRate = rSupply / tSupply`. It exposes a **permissionless `deliver()`** that lets anyone burn their own reflected balance "back to all holders" — `deliver()` subtracts the caller's `rAmount` from the **global `_rTotal`**, shrinking `currentRate` for everyone. Because the AMM pair is an ordinary **non-excluded** holder, lowering `currentRate` makes `_rOwned[pair] / currentRate` go **up** — the pool's OLIFE balance inflates with no tokens sent to it.

Attack (BSC, block **27,470,678**, ~19 April 2023, tx `0xa21692ffb561767a74a4cbd1b78ad48151d710efab723b1efa5f1e0147caab0a`; DODO DVM `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` flash loan 969 WBNB; victim pair OLIFE/WBNB `0x915C2DFc34e773DC3415Fe7045bB1540F8BDAE84`):
1. flash-loans 969 WBNB and buys OLIFE on Pancake — loading the attacker with a large `_rOwned` and shrinking the pool's OLIFE reserve;
2. **`loopTransfer(19)`** — self-transfer the whole balance 19 times; each transfer burns 2% of supply (reducing `tSupply`) and reflects 3% (reducing `rSupply`), driving `currentRate` down and concentrating supply into the attacker's `_rOwned`;
3. **`deliver(66,859,267 OLIFE)`** — burns a large slice of the now-tiny `_rTotal`; the pair's reported OLIFE balance explodes from **5,583,143 OLIFE → 217,839,506,118,721,725,361 OLIFE** (~3.9 × 10¹³×), while `getReserves()` still reports the old tiny reserve;
4. **sells the phantom OLIFE** into the pair via raw `swap()` for the formula-derived amount, draining **1,001.28 WBNB** out, repays the 969 flash loan, keeps **+32.286 WBNB** — exactly the pool's original WBNB reserve.

**Loss: 32.286 WBNB (≈$9.7K) — the entire WBNB side of the pair.** Bug class: **reflection-token accounting flaw — caller-driven `currentRate` collapse inflates an un-excluded holder's (the pool's) balance**.

| Field | Value |
|---|---|
| Date | ~2023-04-19 (block **27,470,678**) |
| Chain / block | BSC |
| Vulnerable contract | `OceanLife` OLIFE `0xb5a0Ce3Acd6eC557d39aFDcbC93B07a1e1a9e3fa` (v0.8.2, opt 200) |
| Victim pair | OLIFE/WBNB PancakePair `0x915C2DFc34e773DC3415Fe7045bB1540F8BDAE84` |
| Flash source | DODO DVM `0xFeAFe253802b77456B4627F8c2306a9CeBb5d681` (969 WBNB) |
| Attack tx | `0xa21692ffb561767a74a4cbd1b78ad48151d710efab723b1efa5f1e0147caab0a` |
| Loss | **32.286 WBNB (≈$9.7K)** |
| Bug class | Reflection-rate collapse inflates pair balance |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *OLIFE_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "OLIFE_exp" (rewrite)

`deliver()` shrinks global `_rTotal`; `balanceOf(pair) = _rOwned[pair]/currentRate` therefore rises. Flash 969 WBNB → buy OLIFE → `loopTransfer(19)` (self-transfers driving rate down) → `deliver(66,859,267 OLIFE)` → pair balance 5.58M → 2.18e20 → raw `swap()` out **1,001.28 WBNB** → repay 969 → **+32.286 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-OLIFE_exp` forks BSC at block **27,470,678**:

- PoC: DODO 969 WBNB → buy → `loopTransfer(19)` → `deliver(...)` → pair balance inflates → swap → **+32.286 WBNB** (tx `0xa21692ff…ab0a`).
- Registry notes: v0.8.2 opt 200; classes `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/defi/slippage`.
