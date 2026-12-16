# 2026-11 — ChainGames: Chain Games — ValidatorShare.restake mints a reward to a recipient whose baseline is still zero

**Incident summary:** Chain Games runs a fork of Polygon's ValidatorShare delegated staking for the CHAIN token. restake reinvests a delegator's accrued liquid rewards into new shares. The reward is the growth of rewardPerShare since that account's initialRewardPerShare. Shares moved by ERC20 transfer do not set the recipient's baseline. A contract created in the same transaction still has initialRewardPerShare of 0, while the validator's rewardPerShare is already large. restake therefore mints a reward that no new stake backed. Sending the whole balance through a new contract each round compounds at about 2.96% with no cap. The inflated shares are then sold into an unbond, and after the withdrawal delay unstakeClaimTokens pays them from the delegator pool. The claim path itself still requires a matured unbond. testControl_noInflationNoClaim calls unstakeClaimTokens with no unbond and reverts Incomplete withdrawal period. The bug is the mint in restake, not a missing check on the claim. The 1,000 CHAIN stake is bought on the real USDC/CHAIN pool. Only the USDC seed is a deal. The incident loop is about 22

**Loss: 36,007,148.334503496028863428 CHAIN pulled from the StakeManager, matching the exploit transfer to the wei. Reported about $20K. A 1,000 CHAIN voucher was the real stake.** Bug class: **vuln/logic/reward-calculation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Polygon / fork block 97,338,783 / 2026-11-15 |
| Chain / block | Polygon / fork block 97,338,783 / 2026-11-15 |
| Vulnerable contract | CHAIN / StakeManager (Polygon) 0xd55fce7cdab84d84f2ef3f99816d765a2a94a509 |
| Victim / pool | 0xa4e9cff312f719bf663cd88d2118aaa16a0b574f, Uniswap V3, 0.3% |
| Attacker | 0x571d0ec17d84fdee89f5c9cf6b2fd930205e776f |
| Attacker contract | 0xc11dce2b74ce1717909c4c8d95e32b4cec5691fe |
| Attack tx | 0x3705970a2eb947041640522d36d34822fc6a0eed3d0a9f05fff986da273019b4 |
| Loss | 36,007,148.334503496028863428 CHAIN pulled from the StakeManager, matching the exploit transfer to the wei. Reported about $20K. A 1,000 CHAIN voucher was the real stake |
| Bug class | vuln/logic/reward-calculation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-ChainGames_exp/ChainGames_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-ChainGames_exp" (rewrite)

Chain Games runs a fork of Polygon's ValidatorShare delegated staking for the CHAIN token. restake reinvests a delegator's accrued liquid rewards into new shares. The reward is the growth of rewardPerShare since that account's initialRewardPerShare. Shares moved by ERC20 transfer do not set the recipient's baseline. A contract created in the same transaction still has initialRewardPerShare of 0, while the validator's rewardPerShare is already large. restake therefore mints a reward that no new stake backed. Sending the whole balance through a new contract each round compounds at about 2.96% with no cap. The inflated shares are then sold into an unbond, and after the withdrawal delay unstakeClaimTokens pays them from the delegator pool. The claim path itself still requires a matured unbond. testControl_noInflationNoClaim calls unstakeClaimTokens with no unbond and reverts Incomplete withdrawal period. The bug is the mint in restake, not a missing check on the claim. The 1,000 CHAIN stake is bought on the real USDC/CHAIN pool. Only the USDC seed is a deal. The incident loop is about 22

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-ChainGames_exp`: loss 36,007,148.334503496028863428 CHAIN pulled from the StakeManager, matching the exploit transfer to the wei. Reported about $20K. A 1,000 CHAIN voucher was the real stake; date Polygon / fork block 97,338,783 / 2026-11-15.
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/missing-check`.
