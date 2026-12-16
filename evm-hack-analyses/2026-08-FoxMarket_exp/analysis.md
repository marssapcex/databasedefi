# 2026-08 — FoxMarket: Fox Market — LP-bond mint priced from a manipulable FOX/USDT spot

**Incident summary:** Fox Market is a two-week-old Olympus-style rebase/bond product on BSC. Its 540-day LP-bond path, FoxLpBondsPool.stake(), prices the mint from a manipulable AMM spot quote of the very pair it is about to trade, then pays a liquid 3% inviter FOX reward in the same transaction. An attacker aggregated ~half a billion USDT of flash liquidity (Lista, Venus, Aave, Pancake — all repaid in the same block), deposited it through stake(), and sold the mispriced inviter FOX back into the reserve-smashed pool. Net take: ~112,976 USDT (~$118.7K). Root cause, confirmed by SlowMist, TenArmor, DefimonAlerts, and ShiroCipher, and reproduced in DeFiHackLabs PR #1209: FoxLpBondsPool.stake() calculated and fixed _stakeAmount from a manipulable Pancake AMM spot quote before executing its own large USDT→FOX swap. That swap materially skewed the pair reserves, but _stakeAmount is never recomputed from the assets actually deposited or the fair value of the minted LP. The LP-bond treats a manipulable spot AMM as both a price oracle and the execution venue, in that order, inside one function: 1. Read getAmounts

**Loss: ~$118.7K (112,976.12 USDT net to the attack contract, per the on-chain trace / DeFiHackLabs PR #1209). This self-contained PoC nets 519,604.19 USDT from a 450M USDT war chest against the real pre-attack pool — the *same .** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | BSC / 116,169,049 (fork replay forks 116,169,048) / 2026-08-15 |
| Chain / block | BSC / 116,169,049 (fork replay forks 116,169,048) / 2026-08-15 |
| Vulnerable contract | FoxLpBondsPool proxy 0x9fa6D8a13b35E051BFc145918db0111dEc13D1A0 → impl 0x58E2A853BB14e46BefD3148bd4280370fEA4655A |
| Victim / pool | FOX/USDT PancakeV2 pair — 0xAAb18bCDEe287AEA288c0560612cAadf7c328803 |
| Attacker | 0x5670d36f00bc7F6860B6AfdDb288E3668efc0ef9 |
| Attacker contract | 0x3A82A2A77061017927e5331fFFd07c0308a1D2DA |
| Attack tx | 0x8e1775cbfd44db29744cc6687ff1822d2c47321de6e94062f789ad6181ad5514 |
| Loss | ~$118.7K (112,976.12 USDT net to the attack contract, per the on-chain trace / DeFiHackLabs PR #1209). This self-contained PoC nets 519,604.19 USDT from a 450M USDT war chest against the real pre-attack pool — the *same drain*, without the live attacker's flash-loan fee stack or the FOX 2.5% sell tax |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-FoxMarket_exp/2026-08-FoxMarket_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-FoxMarket_exp" (rewrite)

Fox Market is a two-week-old Olympus-style rebase/bond product on BSC. Its 540-day LP-bond path, FoxLpBondsPool.stake(), prices the mint from a manipulable AMM spot quote of the very pair it is about to trade, then pays a liquid 3% inviter FOX reward in the same transaction. An attacker aggregated ~half a billion USDT of flash liquidity (Lista, Venus, Aave, Pancake — all repaid in the same block), deposited it through stake(), and sold the mispriced inviter FOX back into the reserve-smashed pool. Net take: ~112,976 USDT (~$118.7K). Root cause, confirmed by SlowMist, TenArmor, DefimonAlerts, and ShiroCipher, and reproduced in DeFiHackLabs PR #1209: FoxLpBondsPool.stake() calculated and fixed _stakeAmount from a manipulable Pancake AMM spot quote before executing its own large USDT→FOX swap. That swap materially skewed the pair reserves, but _stakeAmount is never recomputed from the assets actually deposited or the fair value of the minted LP. The LP-bond treats a manipulable spot AMM as both a price oracle and the execution venue, in that order, inside one function: 1. Read getAmounts

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-FoxMarket_exp`: loss ~$118.7K (112,976.12 USDT net to the attack contract, per the on-chain trace / DeFiHackLabs PR #1209). This self-contained PoC nets 519,604.19 USDT from a 450M USDT war chest against the real pre-attack pool — the *same drain*, without the live attacker's flash-loan fee stack or the FOX 2.5% sell tax; date BSC / 116,169,049 (fork replay forks 116,169,048) / 2026-08-15.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation · vuln/governance/flash-loan-attack`.
