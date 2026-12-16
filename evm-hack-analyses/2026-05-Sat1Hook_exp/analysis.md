# 2026-05 — Sat1Hook: Sat1Hook Forensics — Grindable Hook Identity, but No Confirmed Protocol Loss

**Incident summary:** The initially supplied transaction is not a Sat1Hook drain. It is an MEV backrun placed immediately after a large, ordinary curve redemption. The backrun contract gained 0.006516037423174481 ETH before gas attribution, while Sat1Hook's native balance increased by 1.042328435113795974 ETH during that same transaction. The preceding seller did receive 11.670888368430349639 ETH from Sat1Hook for burning 172,796.820481397784 SAT1, but historical transfer and call traces show that address had paid 223 ETH across 48 earlier Sat1Hook buys to acquire that inventory. Treating the 11.67 ETH gross redemption as attacker profit would therefore be wrong. The source review did find a genuine design weakness: beforeSwap trusts an arbitrary swapper address decoded from hookData. That untrusted address feeds both the first-100-block entropy multiplier and the per-wallet cooldown. A caller can choose identities off-chain to grind the multiplier or evade identity-based state. The reviewed transactions, however, do not prove that this weakness produced protocol loss. Sat1Hook implements a Uniswap v4 hoo

**Loss: None demonstrated by the cited transactions.** Bug class: **vuln/input-validation/missing · vuln/logic/missing-validation · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | Ethereum · 25,050,731 · 2026-05-08 13:46:11 UTC |
| Chain / block | Ethereum · 25,050,731 · 2026-05-08 13:46:11 UTC |
| Vulnerable contract | Sat1Hook 0x2a0a30dd78af7698e6f40212b8b8324fce2ee888 |
| Victim / pool | 0x8f66337a0c2a02202fd91dd596c411cf977c6060 |
| Loss | None demonstrated by the cited transactions |
| Bug class | vuln/input-validation/missing · vuln/logic/missing-validation · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-Sat1Hook_exp/Sat1Hook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-Sat1Hook_exp" (rewrite)

The initially supplied transaction is not a Sat1Hook drain. It is an MEV backrun placed immediately after a large, ordinary curve redemption. The backrun contract gained 0.006516037423174481 ETH before gas attribution, while Sat1Hook's native balance increased by 1.042328435113795974 ETH during that same transaction. The preceding seller did receive 11.670888368430349639 ETH from Sat1Hook for burning 172,796.820481397784 SAT1, but historical transfer and call traces show that address had paid 223 ETH across 48 earlier Sat1Hook buys to acquire that inventory. Treating the 11.67 ETH gross redemption as attacker profit would therefore be wrong. The source review did find a genuine design weakness: beforeSwap trusts an arbitrary swapper address decoded from hookData. That untrusted address feeds both the first-100-block entropy multiplier and the per-wallet cooldown. A caller can choose identities off-chain to grind the multiplier or evade identity-based state. The reviewed transactions, however, do not prove that this weakness produced protocol loss. Sat1Hook implements a Uniswap v4 hoo

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-Sat1Hook_exp`: loss None demonstrated by the cited transactions; date Ethereum · 25,050,731 · 2026-05-08 13:46:11 UTC.
- Registry classes: `vuln/input-validation/missing · vuln/logic/missing-validation · vuln/logic/state-update`.
