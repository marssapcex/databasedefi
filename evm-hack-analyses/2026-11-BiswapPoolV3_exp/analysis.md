# 2026-11 — BiswapPoolV3: zero-rounding burns leave phantom active liquidity

**Incident summary:** burn always deletes the liquidity from the position. It only subtracts that liquidity from the pool's active liquidity when the current-point withdrawal is non-zero. A position minted on the current point can be burned in slices small enough that both withdrawal amounts round to zero. After ten such slices the position is empty and state.liquidity is unchanged. The next swap treats that leftover figure as real liquidity and sells the pool's WBNB for dust. The reproduction borrows 11,283 WBNB, sells it into the pool, mints 4,847,000,000 liquidity over [-400050, -400000], burns it in ten slices of 484,700,000, and buys the WBNB back. The seedless Playground keeps 50159.241217964610283528 BUSD. The Foundry suite logs 10,000 wei more because its unspent BUSD seed is still in the balance. The pool's burn path, in the liquidity module the pool delegatecalls, always removes the burned amount from the position and from the per-point deltas. The active-liquidity write is guarded: yc and xc are the amounts owed at the current point. At point -400001 the position's X liquidity is zero, and with

**Loss: ~$51K (SlowMist). Seedless reproduction: 50159.241217964610283528 BUSD. Suite log, including a 10,000 wei unspent seed: 50159.241217964610293528 BUSD..** Bug class: **vuln/defi/liquidity-accounting · vuln/arithmetic/rounding**.

| Field | Value |
|---|---|
| Date | BNB Chain, block 135526419 (one block before the transaction), 2026-11-24 |
| Chain / block | BNB Chain, block 135526419 (one block before the transaction), 2026-11-24 |
| Vulnerable contract | BiswapPoolV3 WBNB/BUSD 0xc83F96f87f586A858a14C89e16434460BAc0B643 |
| Victim / pool | BiswapPoolV3 WBNB/BUSD 0xc83F96f87f586A858a14C89e16434460BAc0B643 |
| Attack tx | https://bscscan.com/tx/0x13b8310513cc7ff91ad24a966f6ced99aa535d2aef8a231e38737401c8e7f78c |
| Loss | ~$51K (SlowMist). Seedless reproduction: 50159.241217964610283528 BUSD. Suite log, including a 10,000 wei unspent seed: 50159.241217964610293528 BUSD. |
| Bug class | vuln/defi/liquidity-accounting · vuln/arithmetic/rounding |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-BiswapPoolV3_exp/BiswapPoolV3_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-BiswapPoolV3_exp" (rewrite)

burn always deletes the liquidity from the position. It only subtracts that liquidity from the pool's active liquidity when the current-point withdrawal is non-zero. A position minted on the current point can be burned in slices small enough that both withdrawal amounts round to zero. After ten such slices the position is empty and state.liquidity is unchanged. The next swap treats that leftover figure as real liquidity and sells the pool's WBNB for dust. The reproduction borrows 11,283 WBNB, sells it into the pool, mints 4,847,000,000 liquidity over [-400050, -400000], burns it in ten slices of 484,700,000, and buys the WBNB back. The seedless Playground keeps 50159.241217964610283528 BUSD. The Foundry suite logs 10,000 wei more because its unspent BUSD seed is still in the balance. The pool's burn path, in the liquidity module the pool delegatecalls, always removes the burned amount from the position and from the per-point deltas. The active-liquidity write is guarded: yc and xc are the amounts owed at the current point. At point -400001 the position's X liquidity is zero, and with

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-BiswapPoolV3_exp`: loss ~$51K (SlowMist). Seedless reproduction: 50159.241217964610283528 BUSD. Suite log, including a 10,000 wei unspent seed: 50159.241217964610293528 BUSD.; date BNB Chain, block 135526419 (one block before the transaction), 2026-11-24.
- Registry classes: `vuln/defi/liquidity-accounting · vuln/arithmetic/rounding`.
