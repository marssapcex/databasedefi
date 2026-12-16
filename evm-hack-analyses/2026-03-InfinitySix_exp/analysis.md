# 2026-03 — InfinitySix: InfinitySix — Stale 1-min TWAP + Instant Referral Bonus Over-Mint

**Incident summary:** invest() immediately credits the sponsor with directBonus += 5% of the invest amount. withdraw() pays that USDT-denominated bonus in i6 tokens priced by twapPrice, but updateTwap() refuses to update more than once per minute. Inside one transaction the attacker: 1. Does a small self-invest under GENESIS_USER (locks TWAP ≈ 1.05 USDT/i6). 2. Routes ~$124M USDT through a helper that invests with the attacker as referrer → ~$6.2M directBonus + floods the LP (spot ≈ 15,528). 3. Calls withdraw() — TWAP still ~1.05 → mints ~5.6M i6 from the project reserve (fair amount at spot would be ~399 i6). 4. Dumps i6 into the USDT-heavy LP for ~$125.2M, repays capital, keeps ~$274K. The sponsor’s 7× payout cap is sized so sponsorInvest * 7 ≈ referralInvest * 5% (885,815.60 × 7 = 6,200,709.20 = 5% of 124,014,184.40). - ONLINE fork via BSC_RPC_URL (default https://bsc-mainnet.public.blastapi.io). - Capital is deal’d USDT (live attack used Moolah WBNB flash → Venus → PancakeV3 flash). - Run: BSC_RPC_URL=... forge test --match-contract InfinitySix_exp -vv - Expected: [PASS], net profit > 100k USDT (obser

**Loss: ~$273.8K USDT attacker profit (PoC net ~$277.2K without flash fees).** Bug class: **vuln/oracle/price-manipulation · vuln/logic/incorrect-calculation**.

| Field | Value |
|---|---|
| Date | BSC / 89,703,286 (fork at 89,703,285) / Mar 31, 2026 |
| Chain / block | BSC / 89,703,286 (fork at 89,703,285) / Mar 31, 2026 |
| Vulnerable contract | InfinitySix (direct) — 0x1cb36b0f1efd9b738997da3d5525364c7e82a18a |
| Victim / pool | 0xd7684971afe4c231fa9af6b53e18eaf86438a0e6 |
| Attacker | 0x6d1cafc890cc7dd6bf3718453367f8e0fd9851e4 |
| Attacker contract | 0xb38cba2562b70309fc19d06b6b0468c8fd89b025 |
| Attack tx | 0xc1b9a237…ab2f16 |
| Loss | ~$273.8K USDT attacker profit (PoC net ~$277.2K without flash fees) |
| Bug class | vuln/oracle/price-manipulation · vuln/logic/incorrect-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-InfinitySix_exp/InfinitySix_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-InfinitySix_exp" (rewrite)

invest() immediately credits the sponsor with directBonus += 5% of the invest amount. withdraw() pays that USDT-denominated bonus in i6 tokens priced by twapPrice, but updateTwap() refuses to update more than once per minute. Inside one transaction the attacker: 1. Does a small self-invest under GENESIS_USER (locks TWAP ≈ 1.05 USDT/i6). 2. Routes ~$124M USDT through a helper that invests with the attacker as referrer → ~$6.2M directBonus + floods the LP (spot ≈ 15,528). 3. Calls withdraw() — TWAP still ~1.05 → mints ~5.6M i6 from the project reserve (fair amount at spot would be ~399 i6). 4. Dumps i6 into the USDT-heavy LP for ~$125.2M, repays capital, keeps ~$274K. The sponsor’s 7× payout cap is sized so sponsorInvest * 7 ≈ referralInvest * 5% (885,815.60 × 7 = 6,200,709.20 = 5% of 124,014,184.40). - ONLINE fork via BSC_RPC_URL (default https://bsc-mainnet.public.blastapi.io). - Capital is deal’d USDT (live attack used Moolah WBNB flash → Venus → PancakeV3 flash). - Run: BSC_RPC_URL=... forge test --match-contract InfinitySix_exp -vv - Expected: [PASS], net profit > 100k USDT (obser

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-InfinitySix_exp`: loss ~$273.8K USDT attacker profit (PoC net ~$277.2K without flash fees); date BSC / 89,703,286 (fork at 89,703,285) / Mar 31, 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/logic/incorrect-calculation`.
