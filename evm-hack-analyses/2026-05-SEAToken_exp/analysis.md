# 2026-05 — SEAToken: MetaSea (SEA Token) Exploit — redeemPosition() Over-Pays From an Unguarded Reward Distributor

**Incident summary:** MetaSea is a USDT "IDO / staking round" product. A user calls openPosition(usdtAmount, …) to deposit USDT; the MetaSea Round contract buys SEA, records the position, and the user later calls redeemPosition() to take their payout. The payout is funded by the SEA Distributor (the protocol Treasury that holds 75% of the entire SEA supply) via two internal "top-up" hooks (fbec6d5e(...) seen repeatedly in the trace, transferring reward SEA from the Distributor into the Round). The flaw: redeemPosition() returns more value than the position cost, and the difference is paid out of the Distributor's shared reserve without any per-user cap, vesting, or solvency check. For a position opened with 3,000 USDT, redeem returns 2,000 USDT directly plus a large slug of reward SEA that the attacker immediately sells for another ~2,500 USDT. Each open→redeem cycle is net profitable and is bounded only by how much SEA remains in the Distributor. The attacker: 1. Flash-borrows 3,300 USDT from Aave V3 (SEAToken_exp.sol:87). 2. Runs the cycle 12 times (:101-103): buy a little SEA → openPosition(3,000 USDT)

**Loss: ~$110K total across the attacker campaign — this single tx nets 13,904.94 USDT and drains 245,547,600.9 SEA (245.5e6 SEA, 6-decimals) from the reward Distributor.** Bug class: **vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint**.

| Field | Value |
|---|---|
| Date | Arbitrum One / 2026-05-17 |
| Chain / block | Arbitrum One / 2026-05-17 |
| Vulnerable contract | MetaSea Round (proxy) — 0xA70F31c06F921019237Fc00B1417217Dae5c37C5 → impl 0x13dDE273B66323686bfb96cCe5a2a7190b40B264 (unverified) |
| Victim / pool | SEA/USDT pair — 0xEeb9c6B73a9Ba397FBEA320d9E4cCe7B8AC10513 (token0 = SEA, token1 = USDT) |
| Attacker | 0x352173FAbF0E67E1cB1fcdF15474D0477D5D3674 |
| Attacker contract | 0x32db518e84955739912b6257cc65e3e8374b60e4 (re-deployed as 0x5615…b72f in the PoC) |
| Attack tx | 0x001cb16e17c4c5a5c4d02423c9e9b2f2b11ab6b2a1baf2ba53b8fcaf06167716 |
| Loss | ~$110K total across the attacker campaign — this single tx nets 13,904.94 USDT and drains 245,547,600.9 SEA (245.5e6 SEA, 6-decimals) from the reward Distributor |
| Bug class | vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-SEAToken_exp/SEAToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-SEAToken_exp" (rewrite)

MetaSea is a USDT "IDO / staking round" product. A user calls openPosition(usdtAmount, …) to deposit USDT; the MetaSea Round contract buys SEA, records the position, and the user later calls redeemPosition() to take their payout. The payout is funded by the SEA Distributor (the protocol Treasury that holds 75% of the entire SEA supply) via two internal "top-up" hooks (fbec6d5e(...) seen repeatedly in the trace, transferring reward SEA from the Distributor into the Round). The flaw: redeemPosition() returns more value than the position cost, and the difference is paid out of the Distributor's shared reserve without any per-user cap, vesting, or solvency check. For a position opened with 3,000 USDT, redeem returns 2,000 USDT directly plus a large slug of reward SEA that the attacker immediately sells for another ~2,500 USDT. Each open→redeem cycle is net profitable and is bounded only by how much SEA remains in the Distributor. The attacker: 1. Flash-borrows 3,300 USDT from Aave V3 (SEAToken_exp.sol:87). 2. Runs the cycle 12 times (:101-103): buy a little SEA → openPosition(3,000 USDT)

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-SEAToken_exp`: loss ~$110K total across the attacker campaign — this single tx nets 13,904.94 USDT and drains 245,547,600.9 SEA (245.5e6 SEA, 6-decimals) from the reward Distributor; date Arbitrum One / 2026-05-17.
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/dos/init-constraint`.
