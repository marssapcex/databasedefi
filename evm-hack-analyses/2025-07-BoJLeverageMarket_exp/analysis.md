# 2025-07 — BoJ Leverage Market (Base): the flash-loan fee is divided by the aToken **`scaledTotalSupply`** to bump the `liquidityIndex` — with the cbBTC reserve's supply near-empty (~1 unit), fee compounding inflates the index astronomically, giving a giant collateral value to borrow 6 listed assets: ~$7,227.59

**Incident summary:** BoJ Pool (`0x0B326E95e6EA0b50284b3e44b750fda4b4364E82`, Base, Aave-v3 fork proxy → impl `0xF441a52f…`, v0.8.10 optimizer 100,000 runs) is an Aave-v3-derived lending market. As in Aave v3, a flash loan's LP fee portion is distributed to suppliers instantly by bumping the reserve's `liquidityIndex` via `ReserveLogic.cumulateToLiquidityIndex`; a supplier's balance is `scaledBalance × liquidityIndex / 1e27`. **The attacker broke the invariant: cbBTC was listed but its aToken supply was effectively empty** (PoC asserts `scaledTotalSupply == 0`, `liquidityIndex == 1e27` at fork). Since the fee is divided by `scaledTotalSupply` to compute the next index, driving the supply to ~1 scaled unit lets flash-loan fee compounding **inflate the liquidity index to an enormous value** — oracle/price manipulation, fee manipulation, incorrect state transition.

Attack (Base, block **33,136,655**, **2025-07**, tx `0x591567aed3ef606b3ad41f1ee6dfb1e9589aeff52d17c6c2c6f8dbdb8d238afd`; attacker EOA `0xdf4089d9845C87ed8FD109bD724f30339C2d0B7B`, contract `0x1B7cDeE38912c679C9E496e8035B4bd1a5D3aEE0`):
1. takes/creates a tiny cbBTC scaled supply position and executes flash loans whose LP fee compounds into the index;
2. the cbBTC collateral's value (scaled balance × inflated index) becomes huge;
3. calls `borrow` for six listed assets — **WETH, USDC, AERO, MORPHO, DEGEN, VIRTUAL** — draining them to the EOA: **~7,227.59 USD** across the mixed assets.

**Loss: ~$7,227.59.** Bug class: **flash-loan fee divided by the aToken total supply inflates the liquidity index when the reserve's scaled supply is driven to ~1 unit**.

| Field | Value |
|---|---|
| Date | 2025-07 (block **33,136,655**) |
| Chain / block | Base |
| Vulnerable contract | BoJ Pool proxy `0x0B326E95e6EA0b50284b3e44b750fda4b4364E82` (impl `0xF441a52f…`) |
| Attacker | EOA `0xdf4089d9…0B7B` / contract `0x1B7cDeE3…aEE0` |
| Attack tx | `0x591567aed3ef606b3ad41f1ee6dfb1e9589aeff52d17c6c2c6f8dbdb8d238afd` |
| Loss | **~7,227.59 USD (mixed assets)** |
| Bug class | Liquidity-index inflation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-BoJLeverageMarket_exp/BoJLeverageMarket_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BoJLeverageMarket_exp" (rewrite)

Near-empty cbBTC supply → flash fee compounds liquidityIndex → huge cbBTC collateral → borrow WETH/USDC/AERO/MORPHO/DEGEN/VIRTUAL.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-BoJLeverageMarket_exp` forks Base at block **33,136,655**:

- PoC: scaledTotalSupply == 0, liquidityIndex == 1e27; **~7,227.59 USD** borrowed across 6 assets (tx `0x591567ae…8afd`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition`.
