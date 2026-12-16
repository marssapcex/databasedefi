# 2025-01 — UniLend V2 (ETH): the two one-sided health-factor checks don't cover the combined position — `checkHealthFactorLtv1` guards a token1 (stETH) borrow against token0 (USDC) lend, but `redeemUnderlying(+stETH)` runs `checkHealthFactorLtv0` (which only looks at token0 debt = none) and `redeemUnderlying(-60M USDC)` still passes on a residual USDC lend: the pool's whole 60.67 stETH

**Incident summary:** UniLend V2 is an isolated-pair money market — pool `0x4E34DD25Dbd367B1bF82E1B5527DBbE799fAD0d0` (impl `0xc86D2555F8c360D3C5E8e4364F42c1f2d169330E`, `^0.8.2`; `UnilendV2Core` `0x7f2E24D2394f2bdabb464B888cb02EbA6d15B958`, position NFT `UnilendV2Position` `0xc45e4aE09c772D143677280f0a764f34F497677a`, tokenId **115**). Each pool holds two assets (here token0 = USDC, token1 = stETH); a position can lend one as collateral and borrow the other. Solvency is enforced by two one-sided health-factor checks — `checkHealthFactorLtv0` (guards a **token0** borrow, valuing the token1 lend) and `checkHealthFactorLtv1` (guards a **token1** borrow, valuing the token0 lend) (contracts_pool.sol:187-195) — and that's the flaw: broken collateral/health-factor accounting in a 2-asset isolated lending pool. `Core` routes `lend(pool, amount)` (461-491), `borrow(pool, amount, …)` (526-564), `redeemUnderlying(...)`.

Attack (Ethereum mainnet, fork block **21,608,003** (attack tx in **21,608,004**), **Jan 12, 2025**, tx `0x44037ffc0993327176975e08789b71c1058318f48ddeff25890a577d6555b6ba`; attacker EOA `0x55f5f8058816d5376df310770ca3a2e294089c33`, contract `0x3f814e5fae74cd73a70a0ea38d85971dfa6fda21`; position NFT #115 pre-loaded with USDC lend collateral):
1. lends **60M USDC** (flash-loaned from Morpho) into the pool — added to position #115's USDC collateral;
2. lends **54.5 stETH** (flash-loaned, unwrapped wstETH) so the pool has stETH to lend;
3. **borrows the pool's entire stETH balance — 60.67 stETH** — against the USDC collateral; `checkHealthFactorLtv1` passes easily;
4. **`redeemUnderlying(+54.5 stETH)`** — withdraws the stETH it just lent; this path runs `checkHealthFactorLtv0`, which only inspects the position's **token0 borrow** (none) and returns `type(uint256).max`;
5. **`redeemUnderlying(-60M USDC)`** — withdraws all USDC collateral; `checkHealthFactorLtv1` still passes thanks to a residual USDC lend balance vs the stETH debt;
6. net **+60.6729 stETH (~$200K)** — the pool's entire stETH side.

**Loss: ~$200K (60.67 stETH).** Bug class: **broken collateral / health-factor accounting in a 2-asset isolated lending pool**.

| Field | Value |
|---|---|
| Date | Jan 12, 2025 (block **21,608,004**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `UnilendV2Pool` `0xc86D2555F8c360D3C5E8e4364F42c1f2d169330E` (proxy `0x4E34DD25…d0d0`) |
| Core | `UnilendV2Core` `0x7f2E24D2394f2bdabb464B888cb02EbA6d15B958` |
| Position NFT | `UnilendV2Position` `0xc45e4aE0…677a`, #115 |
| Attacker | EOA `0x55f5f805…9c33` / contract `0x3f814e5f…da21` |
| Attack tx | `0x44037ffc0993327176975e08789b71c1058318f48ddeff25890a577d6555b6ba` |
| Loss | **60.6729 stETH (~$200K)** |
| Bug class | Health-factor accounting bypass |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Unilend_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Unilend_exp" (rewrite)

Lend 60M USDC + 54.5 stETH → borrow 60.67 stETH → redeem stETH via Ltv0 guard → redeem 60M USDC via Ltv1 residual.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-Unilend_exp` forks Ethereum at block **21,608,003**:

- PoC: **+60.6729 stETH** (≈$200K), pool loses its entire stETH side (tx `0x44037ffc…b6ba`).
- Registry notes: classes `vuln/logic/liquidation-logic · vuln/logic/incorrect-state-transition`.
