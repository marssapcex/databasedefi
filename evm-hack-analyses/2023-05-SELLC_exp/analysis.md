# 2023-05 — SELLC / StakingRewards (variant 1): `addLiquidity()` adds any caller-supplied token to the allow-list and `sell()` prices it via `getTokenPriceSellc` on a self-made token/SellQILP pair — seed 1,100,318 SellQILP : 1e-12 token, `sell()` hands out the contract's staked LP, loop ~33× to drain 24.4M LP → 70.70M QIQI + 8.45M SELLC → 332.58 WBNB

**Incident summary:** **`StakingRewards`** (`0x274b3e185c9c8f4ddEF79cb9A8dC0D94f73A7675`, Solidity v0.8.4, Ownable) custodies stakers' **SELLC/QIQI LP tokens** (`SellQILP` `0x4cd4Bf5079Fc09d6989B4b5B42b113377AD8d565`; SELLC `0xa645…BADe4`, QIQI `0x8121…f9C9`, WBNB `0xbb4C…095c`). It exposes two functions with no meaningful access control: **`addLiquidity(_token, token1, amount1)`** unconditionally adds any caller-supplied `_token` to `listToken`; and **`sell(token, token1, amount)`** for any listed token pays the caller `_sellc = getTokenPriceSellc(token, token1, amount/2)` units of `token1` out of the contract's holdings, quoting through PancakeSwap `getAmountsOut`.

Attack (BSC, block **28,092,673**, May 2023, txs `0x59ed06fd…05f3`, `0x904e48cc…02bf`, `0x247e61bd…b46d`; attacker EOA `0xc67af66b8a72d33dedd8179e1360631cf5169160`, contract `0xf635fea87f0a8a444ede1dbb698d875dbb417829`):
1. registers a worthless token via `addLiquidity`;
2. fabricates a private `customLP` pair — attacker's `token` / **`SellQILP`** — with a wildly skewed ratio **1,100,318 SellQILP : 0.000000000001 token**;
3. `sell(token, SellQILP, …)` then quotes a tiny amount of the attacker's token as worth ~1,089 real `SellQILP`, and transfers those LP tokens out of StakingRewards to the attacker;
4. repeats the **`sell → re-seed fake pair → sell`** loop ~33×, draining **24.4M SellQILP**;
5. **burns** the stolen LP to redeem the underlying real assets — **70.70M QIQI + 8.45M SELLC** — swaps SELLC for **332.58 WBNB**; starting capital 3 WBNB, net **+329.58 WBNB** (≈$95K).

**Loss: ~$95K (+329.58 WBNB net; 3 → 332.58 WBNB).** Bug class: **permissionless reward function + attacker-controlled price oracle → theft of protocol-held LP collateral**.

| Field | Value |
|---|---|
| Date | May 2023 (fork block **28,092,673**) |
| Chain / block | BSC |
| Vulnerable contract | `StakingRewards` `0x274b3e185c9c8f4ddEF79cb9A8dC0D94f73A7675` (v0.8.4) |
| Drained asset | `SellQILP` `0x4cd4Bf5079Fc09d6989B4b5B42b113377AD8d565` (24.4M LP) |
| Tokens involved | SELLC `0xa645995e…BADe4`, QIQI `0x8121D345…f9C9`, WBNB |
| Attacker | EOA `0xc67af66b…9160` / contract `0xf635fea8…7829` |
| Attack txs | `0x59ed06fd…05f3`, `0x904e48cc…02bf`, `0x247e61bd…b46d` |
| Loss | **≈ +329.58 WBNB (~$95K)** |
| Bug class | Permissionless `addLiquidity`/`sell` with attacker-made oracle |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SELLC_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SELLC_exp" (rewrite)

`addLiquidity` allow-lists any token; `sell` pays out `SellQILP` per `getAmountsOut` on the attacker's fake pair. Seed 1,100,318:1e-12, loop 33× → 24.4M LP → burn → 70.70M QIQI + 8.45M SELLC → **332.58 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-SELLC_exp` forks BSC at block **28,092,673**:

- PoC: fake pair → 33× sell loop → 24.4M SellQILP → burn → **+329.58 WBNB** (final 332.58).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
