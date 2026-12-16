# 2026-03 — EST: EST / BNBDeposit Exploit — skim()-Fed Proportional Reward Drain + AMM Reserve Manipulation

**Incident summary:** BNBDeposit is a referral/LP-staking contract for the EST token. When a user transfers exactly 1 EST to it, the EST token calls back BNBDeposit.onTokenReceived(), which pays the user a reward of The payout is proportional to the contract's current EST balance, with no accounting of where that EST came from. An attacker can therefore inflate ESTToken.balanceOf(BNBDeposit) with EST it pushes in from the outside (router swaps with recipient = BNBDeposit, and repeated PancakeSwap skim(BNBDeposit) calls) and then trigger a single claim that hands the attacker a huge, almost-free pile of EST — bounded only by a soft 5× USD value cap that the attacker satisfies with a tiny real deposit. Wrapped around this is a classic AMM drain: the attacker first floods the EST/WBNB pool with 20,000 WBNB (flash-loaned), uses the inflated-balance reward path to obtain ~17M EST nearly for free, and finally dumps 6.46M EST back into the pool to pull out the entire 20,150 WBNB reserve. After repaying the 20,000 WBNB flash loan, the attacker keeps 150.16 WBNB — precisely the pool's original honest liquidity. Th

**Loss: 150.16 WBNB (~150.2 WBNB per the incident header) — the entire WBNB reserve of the EST/WBNB PancakeSwap pair.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | BSC / fork at block 89,060,336 (attack tx in block 89,060,337) / ~2026-03-27 |
| Chain / block | BSC / fork at block 89,060,336 (attack tx in block 89,060,337) / ~2026-03-27 |
| Vulnerable contract | BNBDeposit — 0xE71547170c5ad5120992B85Cf1288FAb23d29A61 (proportional reward payout) and ESTToken — 0xD4524Be41cd452576aB9FF7b68a0b89aF8498a91 (LP-burn / pendingSellBurn) |
| Victim / pool | EST/WBNB pair — 0x74986cD86CAf54961dd70eEdcAF7cB3FE813c0B9 (token0 = WBNB, token1 = EST) |
| Attacker | 0xCF300DE6F177ec10DB0d7f756ced3Ae2D2203BFd (the PoC reproduces with an EIP-7702-delegated EOA) |
| Attack tx | 0x2f1c33eaaaace728f6101ff527793387341021ef465a4a33f53a0037f5bd1626 |
| Loss | 150.16 WBNB (~150.2 WBNB per the incident header) — the entire WBNB reserve of the EST/WBNB PancakeSwap pair |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-EST_exp/EST_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-EST_exp" (rewrite)

BNBDeposit is a referral/LP-staking contract for the EST token. When a user transfers exactly 1 EST to it, the EST token calls back BNBDeposit.onTokenReceived(), which pays the user a reward of The payout is proportional to the contract's current EST balance, with no accounting of where that EST came from. An attacker can therefore inflate ESTToken.balanceOf(BNBDeposit) with EST it pushes in from the outside (router swaps with recipient = BNBDeposit, and repeated PancakeSwap skim(BNBDeposit) calls) and then trigger a single claim that hands the attacker a huge, almost-free pile of EST — bounded only by a soft 5× USD value cap that the attacker satisfies with a tiny real deposit. Wrapped around this is a classic AMM drain: the attacker first floods the EST/WBNB pool with 20,000 WBNB (flash-loaned), uses the inflated-balance reward path to obtain ~17M EST nearly for free, and finally dumps 6.46M EST back into the pool to pull out the entire 20,150 WBNB reserve. After repaying the 20,000 WBNB flash loan, the attacker keeps 150.16 WBNB — precisely the pool's original honest liquidity. Th

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-EST_exp`: loss 150.16 WBNB (~150.2 WBNB per the incident header) — the entire WBNB reserve of the EST/WBNB PancakeSwap pair; date BSC / fork at block 89,060,336 (attack tx in block 89,060,337) / ~2026-03-27.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price`.
