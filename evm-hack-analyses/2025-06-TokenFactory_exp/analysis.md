# 2025-06 — TokenFactory (BSC): `createTokenAndAddLiquidity(..., swapRouter, swapFactory, weth)` accepts **caller-supplied swap infrastructure** and stores `getPair()` from that factory without checking it belongs to the new token — point it at the live HODOGE/WBNB pair and drain a stuck LP balance: 1.006 WBNB

**Incident summary:** `TokenFactory` (`0xe4997f98E84C1891e7b57069e177fcCF5f4F6094`, BSC, verified `^0.8.0`) is a token launchpad: anyone pays a `fee` and calls **`createTokenAndAddLiquidity(TokenInfo, ethAmount, swapRouter, swapFactory, weth)`** (:493-546). It requires `msg.value >= ethAmount + fee`, sends the fee, CREATE2-deploys an `ERC20Token`, mints `initialSupply` to the factory, approves the **caller-supplied `swapRouter`** for `type(uint256).max`, calls `router.addLiquidityETH{value: ethAmount}(..., to = address(this))` (so LP lands in the factory) — **then resolves `pairAddress = IUniswapV2Factory(swapFactory).getPair(...)` from the caller-supplied factory and stores it as the new token's LP pair, without verifying the returned pair belongs to the new token or that the router/factory are canonical**. The attacker pointed `swapFactory` at the live **HODOGE/WBNB pair** (`0xda4f…4F5d`), which TokenFactory had an unrelated stuck LP balance of (**31,622.78 LP units**, worth the pair's reserves), then had the factory redeem/route those LP → the pair's reserves (broken logic / missing validation / unchecked return value).

Attack (BSC, block **51,101,790**, **2025-06**, tx `0xf74bf7f41c8ca380d439dd94eab95d1bbb1f6fc934e69f2e42eb3325def8514a`; attacker EOA `0xc49F2938327aa2cDc3F2f89Ed17b54B3671F05DE`, contract `0xC427866DcFa3dEc145B97ba73D1073a186A59769`):
1. calls `createTokenAndAddLiquidity` with fake `swapRouter` and `swapFactory = the HODOGE pair` so the factory records that pair as its own new token's LP;
2. the factory's stuck 31,622.78 LP is treated as the new token's liquidity and removed/swapped;
3. attacker WBNB 1.921686798824852706 → 2.927969211251839167 — profit **1.006282412426986461 WBNB (~$657.17)**, plus ~9.94e26 HODOGE dust.

**Loss: ~$657.17 (1.006 WBNB).** Bug class: **caller-supplied swap infrastructure trusted without verifying the returned pair belongs to the new token**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **51,101,790**) |
| Chain / block | BSC |
| Vulnerable contract | TokenFactory `0xe4997f98E84C1891e7b57069e177fcCF5f4F6094` (`^0.8.0`) |
| Attacker | EOA `0xc49F2938…05DE` / contract `0xC427866D…9769` |
| Attack tx | `0xf74bf7f41c8ca380d439dd94eab95d1bbb1f6fc934e69f2e42eb3325def8514a` |
| Loss | **1.006 WBNB (~$657.17)** |
| Bug class | Fake swapFactory pair confusion |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-TokenFactory_exp/TokenFactory_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "TokenFactory_exp" (rewrite)

Pass `swapFactory` = HODOGE pair → factory stores it as new token's pair → stuck LP drained → 1.006 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-TokenFactory_exp` forks BSC at block **51,101,790**:

- PoC: WBNB 1.921686798824852706 → 2.927969211251839167; **+1.006282412426986461 WBNB**.
- Registry notes: classes `vuln/access-control/broken-logic · vuln/logic/missing-validation · vuln/dependency/unchecked-return-value`.
