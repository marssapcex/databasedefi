# 2026-03 — DayContract: DayContract / Polarx — Spot Manip + Rigid Principal Guarantee

**Incident summary:** DayContract.deposit converts USDT → LP via Pancake spot reserves (no TWAP). withdraw always calls vault.settlePrincipal(user, fullPrincipal, 0), and the vault’s _ensureUSDTBalance redeems shared vault LP until it can pay that principal — regardless of the order’s own post-manipulation NAV. Attacker flow (atomic): 1. Flash/deal ~2.04M USDT; deploy 38 registered helpers. 2. Two fair deposits of 1,000 USDT. 3. Buy ~2M USDT of PSTAR → spike spot. 4. 36 more 1,000 USDT deposits at inflated spot (sandwich meat + overvalued LP receipts). 5. Dump PSTAR → ~2.01M USDT back (manip profit from deposit-side buys/liquidity). 6. Withdraw all 38 orders → each gets full 1,000 USDT principal paid by draining shared LP. PoC profit ~10,655 USDT (matches ExVul ~$10.6K). - ONLINE: BSC_RPC_URL=... forge test --match-contract DayContract_exp -vv --gas-limit 100000000 - Capital via deal (live: Moolah flash loan). - Referral sponsor: live depositor 0xB08d…bF58. - Offline anvil_state.json not shipped (large state; ONLINE only). - ExVul: https://x.com/exvulsec/status/2038606487581495329

**Loss: ~$10.6K attacker profit; ~$29.7K protocol insolvency.** Bug class: **vuln/oracle/price-manipulation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BSC / 89,610,264 (fork at 89,610,263) / Mar 30, 2026 |
| Chain / block | BSC / 89,610,264 (fork at 89,610,263) / Mar 30, 2026 |
| Vulnerable contract | DayContract — 0x587984549f7e61c0ed8131b1f6614f592573a43c |
| Victim / pool | 0xa0d94224e5434471638b82985af61b79109e09f5 |
| Attacker | 0xf25d6a026c7853829e7cd5e98cd958a5a41be5e8 |
| Attacker contract | 0x0e59d33cc16b5d660725869c29bc26562c9975f1 |
| Attack tx | 0xf3b8ceae…91755e7 |
| Loss | ~$10.6K attacker profit; ~$29.7K protocol insolvency |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-DayContract_exp/DayContract_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-DayContract_exp" (rewrite)

DayContract.deposit converts USDT → LP via Pancake spot reserves (no TWAP). withdraw always calls vault.settlePrincipal(user, fullPrincipal, 0), and the vault’s _ensureUSDTBalance redeems shared vault LP until it can pay that principal — regardless of the order’s own post-manipulation NAV. Attacker flow (atomic): 1. Flash/deal ~2.04M USDT; deploy 38 registered helpers. 2. Two fair deposits of 1,000 USDT. 3. Buy ~2M USDT of PSTAR → spike spot. 4. 36 more 1,000 USDT deposits at inflated spot (sandwich meat + overvalued LP receipts). 5. Dump PSTAR → ~2.01M USDT back (manip profit from deposit-side buys/liquidity). 6. Withdraw all 38 orders → each gets full 1,000 USDT principal paid by draining shared LP. PoC profit ~10,655 USDT (matches ExVul ~$10.6K). - ONLINE: BSC_RPC_URL=... forge test --match-contract DayContract_exp -vv --gas-limit 100000000 - Capital via deal (live: Moolah flash loan). - Referral sponsor: live depositor 0xB08d…bF58. - Offline anvil_state.json not shipped (large state; ONLINE only). - ExVul: https://x.com/exvulsec/status/2038606487581495329

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-DayContract_exp`: loss ~$10.6K attacker profit; ~$29.7K protocol insolvency; date BSC / 89,610,264 (fork at 89,610,263) / Mar 30, 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/missing-check`.
