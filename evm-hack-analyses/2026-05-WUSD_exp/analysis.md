# 2026-05 — WUSD: WUSD Exploit — Sybil-Farmable _englove() Reward Mint + Thin-Pool GLO Drain

**Incident summary:** WUSD.wrap() mints WUSD against a stablecoin (USDT/USDC) and, as a reward, calls the internal _englove() routine to mint free GLOVE (contracts_WUSD.sol:309-318). Eligibility for the GLOVE reward depends only on the caller's *current* GLOVE balance and the size of the wrap: There is no per-address claim record, no cooldown, no KYC/identity binding, no nonce, and no global rate-limit. A brand-new address always holds 0 GLOVE < _MAX_GLOVE (2e18), so it *always* qualifies. Wrapping >= 100,000 WUSD (where (2e18 * 100_000e18)/100_000e18 = 2e18) max-caps the reward at the full 2 GLOVE per fresh address, every time. The minted GLOVE is "creditless" (soulbound) and only becomes transferable via unwrap()→_deglove(), proportional to how many global epochs elapsed since the wrap. Each 100,000-WUSD wrap advances the global epoch by one (_snap), and full vesting needs 100 epochs. So the attacker batches Sybil wraps, then runs a short loop of extra wrap/unwrap "pump" cycles to advance ≥100 epochs, then unwraps every Sybil in full — vesting all the free GLOVE. Each helper then dumps its 2 GLOVE into

**Loss: Reported ~$200K-class incident (free GLOVE emissions + LP drain across the on-chain campaign). Per 80-address batch reproduced on-fork: 27,858 stablecoins drained (13,891 USDC + 13,967 USDT) + 160 GLOVE (~$30K of incenti.** Bug class: **vuln/logic/reward-calculation · vuln/access-control/missing-auth · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,170,426 / May 25, 2026 |
| Chain / block | Ethereum mainnet / 25,170,426 / May 25, 2026 |
| Vulnerable contract | WUSD (Wrapped USD) — 0x068E3563b1c19590F822c0e13445c4FA1b9EEFa5 (_englove reward path) |
| Victim / pool | Uniswap V3 GLO/USDC 0xB89F65D6c7d33A35Da7C01934e310a6f40E18A1f (1% fee) and GLO/USDT 0xa2Bd1A142ff49131B8CC70A332bdA0125018c324 (1% fee) |
| Attacker | 0x88329A09428778F62BC0C8BAac0997864E5a57f8 |
| Attacker contract | CREATE2 helper "Wrapper" clones, ~80 per tx (e.g. 0x7ec5a4dc…, 0xa5f28cc3…) |
| Attack tx | 0x2051c1f8d43730c41cc353b5dffd8cc59f96cb1ca56fdce4b28fb127bdb37712 |
| Loss | Reported ~$200K-class incident (free GLOVE emissions + LP drain across the on-chain campaign). Per 80-address batch reproduced on-fork: 27,858 stablecoins drained (13,891 USDC + 13,967 USDT) + 160 GLOVE (~$30K of incentives) minted for free |
| Bug class | vuln/logic/reward-calculation · vuln/access-control/missing-auth · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-WUSD_exp/WUSD_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-WUSD_exp" (rewrite)

WUSD.wrap() mints WUSD against a stablecoin (USDT/USDC) and, as a reward, calls the internal _englove() routine to mint free GLOVE (contracts_WUSD.sol:309-318). Eligibility for the GLOVE reward depends only on the caller's *current* GLOVE balance and the size of the wrap: There is no per-address claim record, no cooldown, no KYC/identity binding, no nonce, and no global rate-limit. A brand-new address always holds 0 GLOVE < _MAX_GLOVE (2e18), so it *always* qualifies. Wrapping >= 100,000 WUSD (where (2e18 * 100_000e18)/100_000e18 = 2e18) max-caps the reward at the full 2 GLOVE per fresh address, every time. The minted GLOVE is "creditless" (soulbound) and only becomes transferable via unwrap()→_deglove(), proportional to how many global epochs elapsed since the wrap. Each 100,000-WUSD wrap advances the global epoch by one (_snap), and full vesting needs 100 epochs. So the attacker batches Sybil wraps, then runs a short loop of extra wrap/unwrap "pump" cycles to advance ≥100 epochs, then unwraps every Sybil in full — vesting all the free GLOVE. Each helper then dumps its 2 GLOVE into

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-WUSD_exp`: loss Reported ~$200K-class incident (free GLOVE emissions + LP drain across the on-chain campaign). Per 80-address batch reproduced on-fork: 27,858 stablecoins drained (13,891 USDC + 13,967 USDT) + 160 GLOVE (~$30K of incentives) minted for free; date Ethereum mainnet / 25,170,426 / May 25, 2026.
- Registry classes: `vuln/logic/reward-calculation · vuln/access-control/missing-auth · vuln/oracle/spot-price`.
