# 2026-01 — futureswap: FutureSwap Perpetual Drain — Fee Unit-Mismatch (addFee token-units interpreted as bps/share)

**Incident summary:** FutureSwap is a perpetual-swap engine. A user calls changePosition(deltaAsset, deltaStable, stableBound) to open/close/resize a position; the engine swaps the asset leg against a Uniswap V3 pool, books the stable leg, takes a fee, and lets the user withdraw stable by passing a negative deltaStable. The engine computes its fee in token units — proportional to the trade size, e.g. 99.438237 USDC.e for the main 68-WETH trade (seen in the trace as addFee(attacker, 99438237)). It then forwards that number unchanged into the FeeManager.addFee(account, value) accounting layer, which treats value not as “USDC owed” but as a basis-point / share weight. A normal fee value (99,438,237 raw = 99.4 USDC.e, but ~10^8 as a “bps”) is an absurd share weight, so the FeeManager mis-accounts the position, crediting the attacker’s stable position far beyond what they actually deposited or earned. The attack, all inside one flash-loaned transaction: 1. Seed the engine with three small positions (helper contracts) so the internal accounting buckets are non-zero and the price/funding state is warmed (updateF

**Loss: ~394,742.852305 USDC.e net attacker profit; victim drained of 197,436.748947 USDC.e of stable inventory + 67.5743 WETH of asset inventory.** Bug class: **vuln/arithmetic/decimal-mismatch · vuln/logic/fee-calculation**.

| Field | Value |
|---|---|
| Date | Arbitrum One / 419,829,771 (fork at 419,829,770) / Jan 2026 (block.timestamp 1,768,033,835) |
| Chain / block | Arbitrum One / 419,829,771 (fork at 419,829,770) / Jan 2026 (block.timestamp 1,768,033,835) |
| Vulnerable contract | FutureSwap perpetual engine (proxy) — 0xF7CA7384cc6619866749955065f17beDD3ED80bC → impl 0x010659727AD7716c239e206Acd3EBeE0FDc9e207 (unverified) |
| Victim / pool | proxy 0xb309bf4e2747B885D8C3ee2e078E6EAADFcdaB83 → impl 0x8E18a3cBB70006ad31a56837ace4cE2A7872d258 (unverified) |
| Attacker | 0xbf6ec059f519b668a309e1b6ecb9a8ea62832d95 |
| Attacker contract | 0x348df930e825da25552d8b3dc44e871c67846cb5 (PoC re-deploys an equivalent at runtime) |
| Attack tx | 0xe1e6aa5332deaf0fa0a3584113c17bedc906148730cbbc73efae16306121687b (Arbitrum) |
| Loss | ~394,742.852305 USDC.e net attacker profit; victim drained of 197,436.748947 USDC.e of stable inventory + 67.5743 WETH of asset inventory |
| Bug class | vuln/arithmetic/decimal-mismatch · vuln/logic/fee-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-futureswap_exp/futureswap_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-futureswap_exp" (rewrite)

FutureSwap is a perpetual-swap engine. A user calls changePosition(deltaAsset, deltaStable, stableBound) to open/close/resize a position; the engine swaps the asset leg against a Uniswap V3 pool, books the stable leg, takes a fee, and lets the user withdraw stable by passing a negative deltaStable. The engine computes its fee in token units — proportional to the trade size, e.g. 99.438237 USDC.e for the main 68-WETH trade (seen in the trace as addFee(attacker, 99438237)). It then forwards that number unchanged into the FeeManager.addFee(account, value) accounting layer, which treats value not as “USDC owed” but as a basis-point / share weight. A normal fee value (99,438,237 raw = 99.4 USDC.e, but ~10^8 as a “bps”) is an absurd share weight, so the FeeManager mis-accounts the position, crediting the attacker’s stable position far beyond what they actually deposited or earned. The attack, all inside one flash-loaned transaction: 1. Seed the engine with three small positions (helper contracts) so the internal accounting buckets are non-zero and the price/funding state is warmed (updateF

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-futureswap_exp`: loss ~394,742.852305 USDC.e net attacker profit; victim drained of 197,436.748947 USDC.e of stable inventory + 67.5743 WETH of asset inventory; date Arbitrum One / 419,829,771 (fork at 419,829,770) / Jan 2026 (block.timestamp 1,768,033,835).
- Registry classes: `vuln/arithmetic/decimal-mismatch · vuln/logic/fee-calculation`.
