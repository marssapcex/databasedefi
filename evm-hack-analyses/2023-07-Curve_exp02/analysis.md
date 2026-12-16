# 2023-07 — Curve crv/ETH crypto-pool (Vyper 0.3.0): same mis-compiled `@nonreentrant` lock — `remove_liquidity`'s ETH `raw_call` re-enters `add_liquidity`/`exchange` against stale `balances` and `D`; loop 20× on a 10,000 WETH Balancer flash loan: +7,929.44 WETH

**Incident summary:** Curve's **crv/ETH crypto-pool** (`0x8301AE4fc9c624d1D396cbDAa1ed877821D7C511`, **Vyper 0.3.0**, coins ETH + CRV `0xD533a949…cd52`, LP `0xEd4064f3…5c4d`) guards `exchange`, `add_liquidity`, `remove_liquidity` and `remove_liquidity_one_coin` with `@nonreentrant('lock')` — but Vyper **0.2.15–0.3.0 mis-compiled the decorator**, so the lock did not hold across the call. `remove_liquidity` sends native ETH via a low-level `raw_call` **before** writing back `self.balances` and `self.D`; the attacker's `receive()` re-enters `add_liquidity`/`exchange` while the invariant is stale, so each cycle mints/extracts slightly more value than deposited.

Attack (Ethereum mainnet, fork block **17,807,829**, **30 July 2023**, tx `0x2e7dc8b2fb7e25fd00ed9565dcc0ad4546363171d5e00f196d48103983ae477c`; attacker EOA `0xb752dEF3a1fDEd45d6C4B9F4A8F18E645b41b324`, contract `0x83e056ba00beAE4D8aA83deB326a90a4e100D0C1`): wraps the cycle in a **10,000 WETH Balancer flash loan** (0 fee), **loops it 20 times**, repays, and walks away with **+7,929.44 WETH** of pool liquidity — at zero capital cost. Part of the wider July-30 Vyper incident (~$41M+).

**Loss: ~7,929.44 WETH from this pool.** Bug class: **compiler-level reentrancy-lock failure → cross-function reentrancy against AMM accounting (stale reserves & `D`)**.

| Field | Value |
|---|---|
| Date | July 30, 2023 (fork block **17,807,829**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | crv/ETH pool `0x8301AE4fc9c624d1D396cbDAa1ed877821D7C511` (Vyper 0.3.0, opt 1) |
| Victim asset / LP | CRV + ETH/WETH; LP `0xEd4064f3…5c4d` |
| Attacker | EOA `0xb752dEF3…b324` / contract `0x83e056ba…D0C1` |
| Attack tx | `0x2e7dc8b2fb7e25fd00ed9565dcc0ad4546363171d5e00f196d48103983ae477c` |
| Loss | **+7,929.44 WETH** |
| Bug class | Vyper 0.3.0 broken `@nonreentrant` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Curve_exp02* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Curve_exp02" (rewrite)

10K WETH flash → 20× [remove_liquidity ETH callback → re-enter add_liquidity/exchange on stale balances/D] → **+7,929.44 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Curve_exp02` forks Ethereum at block **17,807,829**:

- PoC: 10,000 WETH Balancer flash, 20 loops; attacker WETH after = **7,929.44** (tx `0x2e7dc8b2…477c`).
- Registry notes: bug class "Vyper 0.3.0 broken reentrancy lock".
