# 2026-04 — JUDAO: JUDAO sell-hook reserve drain — token transfer hook burns liquidity directly from its own DEX pair, desyncing the AMM reserves the attacker…

**Incident summary:** JUDAOToken overrides _update (ERC-20 transfer) to install a buy-mining / sell-deflation economy on top of its PancakeSwap JUDAO/USDT pair. The sell branch, entered when the destination of a transfer is basePair, computes a flag isBurnPair from the pair's *current* reserves-vs-yesterday ratio and, when true, calls super._update(basePair, 0xDead, amount - fundAmount) and super._update(basePair, address(this), fundAmount) followed by ISwapPair(basePair).sync(). That burn pulls JUDAO directly out of the pair's real balance (the OZ _update literally moves tokens from from = basePair), then sync() resets the pair's internal reserve1 *downward* to match the new (smaller) balance. Crucially, the *outer* transfer(sender → basePair, amount) that triggered the hook has already deposited the seller's amount of JUDAO into the pair before the hook fires — so after the burn+sync the pair holds originalReserve + amount - burned, but reserve1 was just re-synced to originalReserve + amount - burned... *minus* the seller's own amount, which the hook never reconciles. The net effect is that the pair's t

**Loss: 205,259.49 USDT + 36 BNB (≈ $62k at the time).** Bug class: **vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | BNB Smart Chain / 95,070,973 / 2026-04 |
| Chain / block | BNB Smart Chain / 95,070,973 / 2026-04 |
| Vulnerable contract | JUDAOToken — 0xf55DFF7898930a2D28cDbC39D615b1624ac86888 |
| Attacker | 0x5384B34C74024d6563B323351a4bBFA18432161B |
| Attacker contract | 0x530904b5b5ec86cca0528a682614f57f87e7f079 |
| Attack tx | 0x956e38b8ddb40ba080c8042c685ae52ee5c1b096f1d7f0c4a6c59be3eb4265bd |
| Loss | 205,259.49 USDT + 36 BNB (≈ $62k at the time) |
| Bug class | vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-JUDAO_exp/JUDAO_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-JUDAO_exp" (rewrite)

JUDAOToken overrides _update (ERC-20 transfer) to install a buy-mining / sell-deflation economy on top of its PancakeSwap JUDAO/USDT pair. The sell branch, entered when the destination of a transfer is basePair, computes a flag isBurnPair from the pair's *current* reserves-vs-yesterday ratio and, when true, calls super._update(basePair, 0xDead, amount - fundAmount) and super._update(basePair, address(this), fundAmount) followed by ISwapPair(basePair).sync(). That burn pulls JUDAO directly out of the pair's real balance (the OZ _update literally moves tokens from from = basePair), then sync() resets the pair's internal reserve1 *downward* to match the new (smaller) balance. Crucially, the *outer* transfer(sender → basePair, amount) that triggered the hook has already deposited the seller's amount of JUDAO into the pair before the hook fires — so after the burn+sync the pair holds originalReserve + amount - burned, but reserve1 was just re-synced to originalReserve + amount - burned... *minus* the seller's own amount, which the hook never reconciles. The net effect is that the pair's t

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-JUDAO_exp`: loss 205,259.49 USDT + 36 BNB (≈ $62k at the time); date BNB Smart Chain / 95,070,973 / 2026-04.
- Registry classes: `vuln/defi/fee-manipulation · vuln/logic/incorrect-order-of-operations · vuln/oracle/price-manipulation`.
