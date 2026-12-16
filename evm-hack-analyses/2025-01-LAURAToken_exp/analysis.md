# 2025-01 — LAURA `PumpToken` (ETH): the public, unprotected `removeLiquidityWhenKIncreases()` **deletes LAURA straight out of the pair's balance and calls `pair.sync()`** whenever `currentK > 105% × INITIAL_UNISWAP_K` — an un-compensated reserve burn: deposit liquidity to trip the threshold, then redeem: +12.34 WETH

**Incident summary:** **`LAURA`** (`0x05641e33fd15baf819729df55500b07b82eb8e89`, Ethereum, Solidity v0.8.27, optimizer 200) is a pump.fun-style `PumpToken` (bonding-curve launch token, `handleCurveBuy`/`handleCurveSell` 229-267, hard-coded launch constants 36-48). It exposes a public, unprotected **`removeLiquidityWhenKIncreases()`** (contracts_PumpToken.sol:217-227): it reads the LAURA/WETH pair's reserves, computes `currentK = tokenReserve · wethReserve`, and if `currentK` exceeds 105% of a hard-coded `INITIAL_UNISWAP_K` it **deletes LAURA tokens directly out of the pair's balance and then calls `pair.sync()`**: `_balances[uniswapV2Pair] -= tokenReserve * (currentK - INITIAL_UNISWAP_K) / currentK; pair.sync();`. That is an *un-compensated* removal of one side of the pool — LAURA destroyed, no WETH leaves — breaking `x·y=k` in whoever holds LAURA's favor.

Attack (Ethereum mainnet, block **21,529,888**, **Jan 1, 2025**, tx `0xef34f4fdf03e403e3c94e96539354fb4fe0b79a5ec927eacc63bc04108dbf420`; attacker EOA `0x25869347f7993c50410a9b9b9c48f37d79e12a36`, contracts `0x2cad84c3d2e31bc6d630229901f421e6da5557ef` and `0x55877cf2f24286dba2acb64311beca39728fbd10`; PoC author rotcivegaf):
1. flash-borrows **30,000 WETH** from Balancer Vault;
2. buys **6.09M LAURA** from the thin LAURA/WETH Uniswap-V2 pool `0xb292678438245Ec863F9FEa64AFfcEA887144240` (only 16.47 WETH liquidity), draining its LAURA reserve;
3. adds liquidity (≈8,715 LAURA + 11,526 WETH), pushing K far above the 105% threshold;
4. calls `removeLiquidityWhenKIncreases()` — the contract burns **13,107.5 LAURA** out of the pair (token reserve 17,442 → 4,335) while WETH stays at 23,069;
5. removes its liquidity and dumps all LAURA back, pulling WETH out of the now-overpriced pool;
6. repays the 30,000 WETH flash loan; net **+12.340357077284305206 WETH (~$41.2K)**.

**Loss: 12.34 ETH (~$41.2K).** Bug class: **broken AMM invariant via a permissionless, un-compensated reserve burn (`_balances[pair] -= …; pair.sync()`)**.

| Field | Value |
|---|---|
| Date | Jan 1, 2025 (block **21,529,888**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `LAURA` (`PumpToken`) `0x05641e33fd15baf819729df55500b07b82eb8e89` (v0.8.27) |
| Victim pool | LAURA/WETH pair `0xb292678438245Ec863F9FEa64AFfcEA887144240` |
| Attacker | EOA `0x25869347…2a36` / contracts `0x2cad84c3…57ef`, `0x55877cf2…bd10` |
| Attack tx | `0xef34f4fdf03e403e3c94e96539354fb4fe0b79a5ec927eacc63bc04108dbf420` |
| Loss | **+12.340357077284305206 ETH (~$41.2K)** |
| Bug class | Permissionless reserve burn + sync |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LAURAToken_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LAURAToken_exp" (rewrite)

Buy 6.09M LAURA → add liquidity to trip 105% K gate → `removeLiquidityWhenKIncreases()` burns 13,107.5 LAURA from pair → remove & dump.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-LAURAToken_exp` forks Ethereum at block **21,529,888**:

- PoC: 30,000 WETH Balancer flash; burn 13,107.5 LAURA; **+12.340357077284305206 ETH** (tx `0xef34f4fd…f420`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition`.
