# 2025-12 — yETH weighted stableswap pool (ETH): incremental `vb_prod` updates with a rounded `_pow` drift away from the true product — tune add/remove cycles to drive the stored accumulator to exactly 0 and mint unbacked LP: ~$9M (2,587 ETH-equivalent)

**Incident summary:** The Yearn `yETH weighted stableswap pool` (`0xCcd04073f4BdC4510927ea9Ba350875C3c65BF81`, Vyper 0.3.10, optimizer 1 run) is a Curve-style **weighted** stableswap whose invariant `D` (supply) is solved iteratively in `_calc_supply()` and whose per-asset terms use a rounded `_pow_up`/`_pow_down` with a fixed `MAX_POW_REL_ERR = 1e-16` (:153). The pool maintains two packed accumulators — product `vb_prod` (Π) and sum `vb_sum` (Σ) — **updated incrementally** on every `add_liquidity`/`remove_liquidity` instead of recomputed from scratch. Because each incremental update applies a *rounded* power term, **the stored `vb_prod` drifts away from the true product**; hammering the pool with tuned balanced add/remove cycles, small single-asset deposits and `update_rates()` recomputations drives the stored `vb_prod` to **exactly `0`** (visible repeatedly in the trace) — a broken AMM invariant via accumulated rounding drift in the iterative D-invariant / `_pow` math → unbacked LP mint (rounding / precision loss).

Attack (Ethereum mainnet, block **23,914,085**, **December 2025**, tx `0x53fe7ef190c34d810c50fb66f0fc65a1ceedc10309cf4b4013d64042a0331156`; attacker EOA `0xfb63aa935cf0a003335dce9cca03c4f9c0fa4779`, contract `0xbb2789b418fa18f9526ba79fa7038d4e6d753f73`; LP token yETH `0x1BED97CBC3c24A4fb5C069C6E311a967386131f7`):
1. executes the tuned sequence of add/remove liquidity + `update_rates()` calls to drive `vb_prod` to 0;
2. with the invariant broken, mints LP (yETH) unbacked;
3. redeems it for the pool's entire LSD reserve: **~2,587 ETH-equivalent across 8 liquid-staking tokens (~$9M)**.

**Loss: ~$9M (2,587 ETH-equivalent).** Bug class: **broken AMM invariant via accumulated rounding drift in the iterative D-invariant / `_pow` math (unbacked LP mint)**.

| Field | Value |
|---|---|
| Date | December 2025 (block **23,914,085**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `yETH weighted stableswap pool` `0xCcd04073f4BdC4510927ea9Ba350875C3c65BF81` (Vyper 0.3.10) |
| LP token | yETH `0x1BED97CBC3c24A4fb5C069C6E311a967386131f7` |
| Attacker | EOA `0xfb63aa93…4779` / contract `0xbb2789b4…3f73` |
| Attack tx | `0x53fe7ef190c34d810c50fb66f0fc65a1ceedc10309cf4b4013d64042a0331156` |
| Loss | **~$9M (~2,587 ETH-equivalent)** |
| Bug class | Rounding drift in invariant accumulator |

## Sources (analysis articles)

1. **Registry write-up** — `2025-12-yETH_exp/yETH_exp.md` — <https://github.com/marssapcex/contracts>
2. banteg — yETH exploit report — <https://github.com/banteg/yeth-exploit/blob/main/report.pdf>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "yETH_exp" (rewrite)

Rounded `_pow` in incremental `vb_prod` update → tuned add/remove + `update_rates()` drives accumulator to 0 → unbacked LP → drain 2,587 ETH-equivalent.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-12-yETH_exp` forks Ethereum at block **23,914,085**:

- PoC: **~2,587 ETH-equivalent across 8 LSDs (~$9M)** (tx `0x53fe7ef1…1156`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
