# 2023-09 — BankX / XSD: `Router.swapXSDForETH` ends with `XSD.burnpoolXSD(amountInMax / 10)` — a burn keyed off the attacker-supplied **`amountInMax` slippage ceiling**, not the actual swap — deleting ~the entire XSD side of the pool and `sync()`ing: reserve 3,963.9 → 7.31 XSD with 3,857 WBNB untouched, then dump a bag: 56.96 WBNB

**Incident summary:** BankX's **`Router.swapXSDForETH(amountOut, amountInMax)`** (router `0xfADDa925e10d07430f5d7461689fd90d3D81bB48`, Solidity v0.8.4, opt 100000) performs an XSD→ETH swap and then — the fatal bolt-on (Router.sol:199-201) — **burns `amountInMax / 10` worth of XSD directly out of the liquidity pool** via `XSD.burnpoolXSD(amountInMax/10)`. `burnpoolXSD` does `super._burn(address(xsdEthPool), _xsdamount)` then `xsdEthPool.sync()` (XSDStablecoin.sol:276-283). Two flaws compose: `amountInMax` is fully attacker-controlled and is **not** what was actually swapped, and the burn deletes one side of the reserves with `sync()` and **no matching WBNB outflow**, destroying `x·y = k`.

Attack (BSC, block **32,086,901** (fork at 32,086,900), **26 Sept 2023**, tx `0xbdf76f22c41fe212f07e24ca7266d436ef4517dc1395077fabf8125ebe304442`; attacker EOA `0x506eebd8d6061202a8e8fc600bb3d5d41f475ee1`, contract `0x202e059a16d29a2f6ae0307ae3d574746b2b6305`; pool `XSDWETHpool` `0xbfBcB8BDE20cc6886877DD551b337833F3e0d96d`; XSD `0x39400E67…e9F6`; DODO flash loans 3,000 + 1,000 WBNB):
1. flashes WBNB, manipulates the pool down to a thin XSD reserve;
2. passes a tiny `amountOut` (**9.84 WBNB**) with a huge `amountInMax` (**39,566 XSD**) → burns **3,956.6 XSD** — nearly the entire remaining reserve — for a near-zero swap; XSD reserve **3,963.9 → 7.31 XSD** with **3,857 WBNB** untouched;
3. dumps a pre-bought XSD bag into the degenerate pool → pulls **3,856.96 WBNB**;
4. repays both flash loans → **+56.96 WBNB (~$12.5K)**.

**Loss: ~$12.5K (56.96 WBNB).** Bug class: **broken AMM constant-product invariant via an attacker-sized, un-compensated reserve burn (`_burn(pool) + sync()`)**.

| Field | Value |
|---|---|
| Date | Sept 26, 2023 (block **32,086,901**) |
| Chain / block | BSC |
| Vulnerable contracts | `Router` `0xfADDa925e10d07430f5d7461689fd90d3D81bB48` + `XSDStablecoin` `0x39400E67820c88A9D67F4F9c1fbf86f3D688e9F6` (v0.8.4) |
| Victim pool | `XSDWETHpool` `0xbfBcB8BDE20cc6886877DD551b337833F3e0d96d` |
| Funding | DODO flash loans 3,000 + 1,000 WBNB |
| Attacker | EOA `0x506eebd8…5ee1` / contract `0x202e059a…6305` |
| Attack tx | `0xbdf76f22c41fe212f07e24ca7266d436ef4517dc1395077fabf8125ebe304442` |
| Loss | **+56.96 WBNB (~$12.5K)** |
| Bug class | `burnpoolXSD(amountInMax/10)` + sync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *XSDWETHpool_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "XSDWETHpool_exp" (rewrite)

9.84 WBNB out with 39,566 XSD `amountInMax` → burns 3,956.6 XSD → reserve 7.31 XSD / 3,857 WBNB → dump XSD → **56.96 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-XSDWETHpool_exp` forks BSC at block **32,086,900**:

- PoC: net **+56.96 WBNB** (out 3,856.96) (tx `0xbdf76f22…4442`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation · vuln/defi/slippage`.
