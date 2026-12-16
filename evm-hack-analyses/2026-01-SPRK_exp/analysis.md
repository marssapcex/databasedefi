# 2026-01 — SPRK: Sparkle! (SPRK) Tobin-tax self-transfer inflation

**Incident summary:** Sparkle! (2019 activist experiment) maintains: - Fixed mint/sell price: COST_PER_TOKEN = 1e14 (10,000 SPRK ↔ 1 ETH gross). - 2% Tobin tax on transfers, tracked as _tobinsCollected and paid out virtually via balanceOf: transfer realizes balanceOf into hard _balances before updating _tobinsClaimed, then does the same for the recipient: On self-transfer (to == msg.sender): 1. First write stores realized balance minus value/tax, but leaves _tobinsClaimed stale. 2. Second balanceOf(self) re-applies the same unclaimed factor on the already-realized residual. 3. Tax is only then appended to _tobinsCollected, so a residual unclaimed share remains for the next hop. Repeating self-transfer (optionally interleaved with zero-value transfers, matching the live attack logs) compounds the balance far above the economically minted amount. sellSparkle then pays ETH from the contract reserve at the fixed rate. 1. Flashloan WETH → ETH into MEV bot. 2. Fund mint into SPRK. 3. ~100+ self-Transfer events on the MEV address with steadily increasing amounts, alternating with zero-value transfers. 4. sellSpa

**Loss: ~$14.6K (alerter); PoC ~4.5 ETH net at attack-block reserve.** Bug class: **vuln/logic/incorrect-calculation · vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition |**.

| Field | Value |
|---|---|
| Date | 2025-12-27 (TenArmor linked as “~13 days before” 2026-01-09 alert) |
| Chain / block | Ethereum |
| Vulnerable contract | 0x286ae10228C274a9396a05A56B9E3B8f42D1cE14 |
| Attacker | 0x6C8EC8f14bE7C01672d31CFa5f2CEfeAB2562b50 |
| Attack tx | 0xa3d09b92d29c60dcd2056077d5e8995334ec278fec93fc30bc60eddd5e002f53 |
| Loss | ~$14.6K (alerter); PoC ~4.5 ETH net at attack-block reserve |
| Bug class | vuln/logic/incorrect-calculation · vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition / |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-SPRK_exp/SPRK_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-SPRK_exp" (rewrite)

Sparkle! (2019 activist experiment) maintains: - Fixed mint/sell price: COST_PER_TOKEN = 1e14 (10,000 SPRK ↔ 1 ETH gross). - 2% Tobin tax on transfers, tracked as _tobinsCollected and paid out virtually via balanceOf: transfer realizes balanceOf into hard _balances before updating _tobinsClaimed, then does the same for the recipient: On self-transfer (to == msg.sender): 1. First write stores realized balance minus value/tax, but leaves _tobinsClaimed stale. 2. Second balanceOf(self) re-applies the same unclaimed factor on the already-realized residual. 3. Tax is only then appended to _tobinsCollected, so a residual unclaimed share remains for the next hop. Repeating self-transfer (optionally interleaved with zero-value transfers, matching the live attack logs) compounds the balance far above the economically minted amount. sellSparkle then pays ETH from the contract reserve at the fixed rate. 1. Flashloan WETH → ETH into MEV bot. 2. Fund mint into SPRK. 3. ~100+ self-Transfer events on the MEV address with steadily increasing amounts, alternating with zero-value transfers. 4. sellSpa

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-SPRK_exp`: loss ~$14.6K (alerter); PoC ~4.5 ETH net at attack-block reserve; date 2025-12-27 (TenArmor linked as “~13 days before” 2026-01-09 alert).
- Registry classes: `vuln/logic/incorrect-calculation · vuln/defi/fee-manipulation · vuln/logic/incorrect-state-transition |`.
