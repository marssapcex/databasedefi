# 2026-07 — CrowdRingCircle: CrowdRingCircle Exploit — Premature sync() Turns a Sell-Tax Burn into a Free Reserve Drain

**Incident summary:** CRC is a BEP-20 token with a "sell tax + sell destroy" mechanism: every transfer that lands on a registered DEX pair first skims a 10% fee, then additionally burns up to the full transferred amount directly out of the pair's own CRC balance, and immediately calls the pair's sync() to lock in the new (lower) reserve — all of this happening before the transfer's own principal is credited back to the pair a few lines later in the same call. That ordering is the bug. Because sync() fires while the pair's real CRC balance has been reduced to near-dust but *before* the incoming principal restores it, the pair's cached reserve1 (used by PancakeSwap's constant-product swap() invariant) is left drastically understated relative to the pair's real, about-to-rise CRC balance. The attacker exploits the gap in the very same transaction: right after the tax-burn-and-sync fires, they call the pair's swap() directly and ask for almost its entire USDT reserve — the invariant check, computed against the stale near-zero CRC reserve, is trivially satisfied. The PoC (a single BSC transaction, replayed her

**Loss: 201,359.443861203526776802 USDT (~$201.36K) extracted from the CRC/USDT PancakeSwap pair in this single reproduction transaction.** Bug class: **vuln/logic/incorrect-state-transition · vuln/oracle/spot-price · vuln/defi/price-manipulation · vuln/logic/wrong-order**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / block 110,301,524 / 2026-07-16 |
| Chain / block | BSC (chainId 56) / block 110,301,524 / 2026-07-16 |
| Vulnerable contract | CrowdRingCircle (CRC) token — 0x8581433150f2C48ff2efE5A22b17c7D405054509 |
| Victim / pool | CRC/USDT PancakeSwap V2 pair — 0xd8799A644850c065388c22DF4eE0C28472922526 |
| Attacker | 0x34579eA92a07a88F5505dFaA4D99Ab94b2784087 |
| Attacker contract | Deployed via a raw CREATE inside the attacker's own transaction — outer wrapper 0xc5940D118f9C2070478545bA80a780Aa8F86d133, inner exploit contract 0x2eadBCDCd4Ab4bb7F8b01610794Ea09A64CD5DA1 |
| Attack tx | 0xeaef22325e02ac65a8e1f2e1a3a43f7b7ac8d2323ce6f698a90813e77017c834 |
| Loss | 201,359.443861203526776802 USDT (~$201.36K) extracted from the CRC/USDT PancakeSwap pair in this single reproduction transaction |
| Bug class | vuln/logic/incorrect-state-transition · vuln/oracle/spot-price · vuln/defi/price-manipulation · vuln/logic/wrong-order |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-CrowdRingCircle_exp/CrowdRingCircle_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-CrowdRingCircle_exp" (rewrite)

CRC is a BEP-20 token with a "sell tax + sell destroy" mechanism: every transfer that lands on a registered DEX pair first skims a 10% fee, then additionally burns up to the full transferred amount directly out of the pair's own CRC balance, and immediately calls the pair's sync() to lock in the new (lower) reserve — all of this happening before the transfer's own principal is credited back to the pair a few lines later in the same call. That ordering is the bug. Because sync() fires while the pair's real CRC balance has been reduced to near-dust but *before* the incoming principal restores it, the pair's cached reserve1 (used by PancakeSwap's constant-product swap() invariant) is left drastically understated relative to the pair's real, about-to-rise CRC balance. The attacker exploits the gap in the very same transaction: right after the tax-burn-and-sync fires, they call the pair's swap() directly and ask for almost its entire USDT reserve — the invariant check, computed against the stale near-zero CRC reserve, is trivially satisfied. The PoC (a single BSC transaction, replayed her

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-CrowdRingCircle_exp`: loss 201,359.443861203526776802 USDT (~$201.36K) extracted from the CRC/USDT PancakeSwap pair in this single reproduction transaction; date BSC (chainId 56) / block 110,301,524 / 2026-07-16.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/oracle/spot-price · vuln/defi/price-manipulation · vuln/logic/wrong-order`.
