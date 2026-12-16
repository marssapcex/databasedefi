# 2026-08 — FalconHeavy: Falcon Heavy (FH) — Sell Path Burns FH From the Pancake Pair

**Incident summary:** 1. FH is a fee-on-transfer / “deflationary” BSC token paired with USDT on PancakeSwap V2. 2. On a sell (to == pair), after taking a dynamic sell fee from the seller, the token burns 80% of netAmount from the pair’s balance and transfers 20% from the pair to the treasury, then calls pair.sync(). 3. Those pair-side burns are not the seller’s tokens — they deplete LP inventory and lock a lower FH reserve via sync() *before* the seller’s net FH is credited. 4. An unprivileged attacker flash-borrows ~26k USDT from Moolah, runs 25 buy–burn–sell cycles against the FH/USDT pair, repays the flash loan, and walks away with ~19,999 USDT. Pair USDT falls from ~19,999.5 → ~0.48. 5. This is a classic pair-burn / reserve-desync token bug — not OpSec, not a router double-transfer (contrast NEX/AIC FoT skim). Bug: on every sell, netAmount worth of FH is removed from the pair (80% burn + 20% treasury) and sync() freezes that lower FH reserve before the seller’s netAmount is transferred in. The subsequent pair.swap therefore sells against an artificially thin FH reserve and extracts excess USDT. 1. Fla

**Loss: ~19,999 USDT (~$20K) — exact PoC match 19999018106552928530404 wei (~19,999.018 USDT).** Bug class: **vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/pair-reserve-desync**.

| Field | Value |
|---|---|
| Date | BSC / fork 117,979,401 (attack mined in 117,979,402) / 2026-08-26 |
| Chain / block | BSC / fork 117,979,401 (attack mined in 117,979,402) / 2026-08-26 |
| Vulnerable contract | FHToken — 0xdCf0DFe0053677A67610c6d08EA1f5c78DF8cA37 |
| Victim / pool | PancakeV2 FH/USDT — 0x8f2d1A3992856a860304f1B86534B6B129Cc4df7 |
| Attacker | 0x7FA3bC0d5667fFd14d7ACD6Ce5f2432AC13a6FDA |
| Attacker contract | 0x727Fb666E3F2531e807E987532C6e2C22ADC45aD (unverified) |
| Attack tx | 0x7a3cadc2f33e000b0091307df62db2f5cc79ab8e0b022fd84de9e1c2c0745bd2 |
| Loss | ~19,999 USDT (~$20K) — exact PoC match 19999018106552928530404 wei (~19,999.018 USDT) |
| Bug class | vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/pair-reserve-desync |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-FalconHeavy_exp/2026-08-FalconHeavy_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-FalconHeavy_exp" (rewrite)

1. FH is a fee-on-transfer / “deflationary” BSC token paired with USDT on PancakeSwap V2. 2. On a sell (to == pair), after taking a dynamic sell fee from the seller, the token burns 80% of netAmount from the pair’s balance and transfers 20% from the pair to the treasury, then calls pair.sync(). 3. Those pair-side burns are not the seller’s tokens — they deplete LP inventory and lock a lower FH reserve via sync() *before* the seller’s net FH is credited. 4. An unprivileged attacker flash-borrows ~26k USDT from Moolah, runs 25 buy–burn–sell cycles against the FH/USDT pair, repays the flash loan, and walks away with ~19,999 USDT. Pair USDT falls from ~19,999.5 → ~0.48. 5. This is a classic pair-burn / reserve-desync token bug — not OpSec, not a router double-transfer (contrast NEX/AIC FoT skim). Bug: on every sell, netAmount worth of FH is removed from the pair (80% burn + 20% treasury) and sync() freezes that lower FH reserve before the seller’s netAmount is transferred in. The subsequent pair.swap therefore sells against an artificially thin FH reserve and extracts excess USDT. 1. Fla

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-FalconHeavy_exp`: loss ~19,999 USDT (~$20K) — exact PoC match 19999018106552928530404 wei (~19,999.018 USDT); date BSC / fork 117,979,401 (attack mined in 117,979,402) / 2026-08-26.
- Registry classes: `vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition · vuln/defi/pair-reserve-desync`.
