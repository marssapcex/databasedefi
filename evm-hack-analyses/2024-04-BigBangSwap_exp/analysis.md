# 2024-04 — BigBangSwap: `sellRewardToken(amount)` burns your BGG and pays BUSD by **removing a slice of the protocol's own BUSD/BGG liquidity from its rich pair (~0.475 BUSD/BGG)** and rebalancing — but the same BGG is far cheaper on an external Pancake pair: buy cheap, sell to the protocol in batches: 5,084.65 BUSD out, +3,984.65 net

**Incident summary:** BigBangSwap lets BGG holders "sell" BGG to the protocol via **`sellRewardToken(amount)`** on the reward proxy (`0xa45D4359246DBD523Ab690Bef01Da06B07450030`, BSC). Internally the function pulls `amount` BGG from the caller and **burns** it, **removes a slice of the protocol's own BUSD/BGG liquidity** from BigBangSwap's pair (`0x68E465A8E65521631f36404D9fB0A6FaD62A3B37`, trading at ≈ **0.475 BUSD/BGG**), rebalances (swap + re-add liquidity) and pays the caller BUSD. The flaw is a **pricing-oracle mismatch**: the reward is priced on that self-contained, divergent AMM pool (rich), while the same BGG is much cheaper on an external PancakeSwap BUSD/BGG pair (`0x218674fc1df16B5d4F0227A59a2796f13FEbC5f2`) — so the arbitrage is simply to buy BGG cheap outside and redeem it at the protocol's richer price.

Attack (BSC, block **37,740,105** (forked at 37,740,104), **Apr 2024**, tx `0x94055664287a565d4867a97ba6d5d2e28c55d10846e3f83355ba84bd1b9280fc`; attacker EOA `0xc1b6f9898576d722dbf604aaa452cfea3a639c59`, contract `0xb22cf0e1672344f23f3126fbd35f856e961fd780`; BGG `0xaC4d2F229A3499F7E4E90A5932758A6829d69CFF`):
1. buys BGG on the cheaper Pancake pair;
2. calls `sellRewardToken` in **70 batches** — each burn triggers a pro-rata liquidity removal + rebalance payout at the rich in-protocol price;
3. receives **5,084.65 BUSD** in rewards for a buy cost of ~1,100 BUSD; net **+3,984.65 BUSD** (from a zero starting balance).

**Loss: ~5,085 BUSD (~$5,085); net attacker profit +3,984.65 BUSD.** Bug class: **economic/pricing-oracle mismatch — reward priced on a self-contained, divergent AMM pool cheaper to acquire elsewhere**.

| Field | Value |
|---|---|
| Date | Apr 2024 (block **37,740,105**) |
| Chain / block | BSC |
| Vulnerable contract | BigBangSwap reward proxy `0xa45D4359246DBD523Ab690Bef01Da06B07450030` |
| Victim pool | BigBangSwap BUSD/BGG pair `0x68E465A8E65521631f36404D9fB0A6FaD62A3B37` |
| Cheap source | Pancake BUSD/BGG pair `0x218674fc1df16B5d4F0227A59a2796f13FEbC5f2` |
| Attacker | EOA `0xc1b6f989…9c59` / contract `0xb22cf0e1…f780` |
| Attack tx | `0x94055664287a565d4867a97ba6d5d2e28c55d10846e3f83355ba84bd1b9280fc` |
| Loss | **~5,085 BUSD (net +3,984.65)** |
| Bug class | Cross-pool price mismatch |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BigBangSwap_exp* reproduction, 2024-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BigBangSwap_exp" (rewrite)

Buy BGG cheap on Pancake → 70× `sellRewardToken` at protocol's rich 0.475 BUSD price → **+3,984.65 BUSD net**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-04-BigBangSwap_exp` forks BSC at block **37,740,104**:

- PoC: 70 batches; rewards **+5,084.65 BUSD**; net **+3,984.65 BUSD** (tx `0x94055664…80fc`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/price-calculation`.
