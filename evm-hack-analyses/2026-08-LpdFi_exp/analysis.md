# 2026-08 — LpdFi: LpdFi — Spot-Oracle Price Manipulation Drains Protocol LP via claimInterest

**Incident summary:** 1. LpdFi is a staking product. Users deposit LPD, open an “order” denominated in a notional uAmount (USDC units), and earn 0.5%/day interest (capped at 50% of uAmount). Interest is paid by burning the protocol’s LPD/USDC LP tokens via removeLp and sending 99% of the USDC to the caller. 2. Lpd.price() is a naked spot read. It returns reserve_usdc * 1e18 / reserve_lpd from the Pancake LPD/USDC pair with no TWAP, no circuit breaker, no manipulation guard. 3. Buy-side: inflate spot → open a huge notional with tiny LPD. In block 113,613,923 (last second of issue 18) the attacker flash-borrowed tens of millions of USDC (Venus + multi-market), dumped ~43.7M USDC into the LPD/USDC pair, and called buy(uAmount ≈ 140.3M) while depositing only ~214,171 LPD. At the manipulated price that tiny deposit “paid for” a 140M notional and a 70.16M interest cap. 4. Claim-side: one second later, drain the LP. At the first second of issue 19 the order accrues one full day of interest: 0.5% × 140.3M ≈ 701,623.66 USDC. claimInterest(0) burns essentially all of LpdFi’s LP (~1.678e24 LP tokens) and pays ~693,5

**Loss: ~693,529.79 USDC (~$690K) drained from protocol LPD/USDC LP in the claim tx; public reports ~$690K.** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/single-source · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | BNB Chain (chainId 56) / PoC fork block 113,613,923 / 2026-08-02 |
| Chain / block | BNB Chain (chainId 56) / PoC fork block 113,613,923 / 2026-08-02 |
| Vulnerable contract | LpdFi 0xcE6A6e4413D85A136bBaC8AaE6fB46eAa77F295e |
| Victim / pool | 214,171.515 LPD |
| Attacker | 0x5d289266d85EF671561bA3F253FB79327C193f33 |
| Attacker contract | 0x7f5AD0A998Dcb3f5006F0D152BEBC055979EF711 (unverified) |
| Attack tx | 0x70bbe0aa3c7ef149ecb6128a06025885deaa8fef3f393a505d447d28ab3315d6 — block 113,613,924 (issue 19, first second) |
| Loss | ~693,529.79 USDC (~$690K) drained from protocol LPD/USDC LP in the claim tx; public reports ~$690K |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/single-source · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-LpdFi_exp/LpdFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-LpdFi_exp" (rewrite)

1. LpdFi is a staking product. Users deposit LPD, open an “order” denominated in a notional uAmount (USDC units), and earn 0.5%/day interest (capped at 50% of uAmount). Interest is paid by burning the protocol’s LPD/USDC LP tokens via removeLp and sending 99% of the USDC to the caller. 2. Lpd.price() is a naked spot read. It returns reserve_usdc * 1e18 / reserve_lpd from the Pancake LPD/USDC pair with no TWAP, no circuit breaker, no manipulation guard. 3. Buy-side: inflate spot → open a huge notional with tiny LPD. In block 113,613,923 (last second of issue 18) the attacker flash-borrowed tens of millions of USDC (Venus + multi-market), dumped ~43.7M USDC into the LPD/USDC pair, and called buy(uAmount ≈ 140.3M) while depositing only ~214,171 LPD. At the manipulated price that tiny deposit “paid for” a 140M notional and a 70.16M interest cap. 4. Claim-side: one second later, drain the LP. At the first second of issue 19 the order accrues one full day of interest: 0.5% × 140.3M ≈ 701,623.66 USDC. claimInterest(0) burns essentially all of LpdFi’s LP (~1.678e24 LP tokens) and pays ~693,5

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-LpdFi_exp`: loss ~693,529.79 USDC (~$690K) drained from protocol LPD/USDC LP in the claim tx; public reports ~$690K; date BNB Chain (chainId 56) / PoC fork block 113,613,923 / 2026-08-02.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/oracle/single-source · vuln/logic/price-calculation`.
