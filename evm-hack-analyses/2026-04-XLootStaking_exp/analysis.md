# 2026-04 — XLootStaking: xLOOT Staking Exploit — Duplicate NFT IDs in redeem(uint256[]) Claim the Same Epoch Reward Repeatedly

**Incident summary:** 1. xLOOT stakers earn a weekly epoch reward. Each xLOOT NFT can claim a fixed *earning-per-NFT* (epn) for every epoch it has not yet redeemed. A per-NFT cursor xloot.nextRedeem[id] records the last epoch each token already claimed, so an NFT cannot double-claim the same epoch across separate calls. 2. The flaw is that the cursor is only written after the reward total is fully computed. Staking.redeem(uint256[]) → _redeemLoot → _redeemable (contracts_Staking.sol:234-431) loops over the entire supplied id array, accumulating epn for each entry, and only checks ownerOf(id) == account. The cursor nextRedeem[id] is advanced in a *separate* loop in _redeemLoot (:317-321) that runs *after* the payout — and only once per id list, not once per array entry. 3. Consequently the same owned NFT can appear many times in a single redeem call. Every duplicate entry reads the *same un-advanced* nextRedeem[id] and adds the full epoch reward again. There is no nonReentrant, no in-call dedup, and no per-id claimed-this-epoch flag. 4. To make the reward worth stealing, the attacker first commits a fresh

**Loss: 6.21 ETH total in the live incident; the extracted PoC nets 4.110409994732514492 ETH profit (output.txt:8) — redeem paid out 6.209832973184461320 ETH (output.txt:4562) against a 2.1 WETH flash-loan repayment.** Bug class: **vuln/logic/reward-calculation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 24,885,767 / Apr 2026 |
| Chain / block | Ethereum mainnet / fork block 24,885,767 / Apr 2026 |
| Vulnerable contract | Staking implementation — 0xf3A3648bB1Da9D3aeA107da77E6f5bA9Cf313127 |
| Victim / pool | xLOOT Staking TransparentUpgradeableProxy — 0x9d87Ff196646A99BDdb16876066aA863900118b4 |
| Attacker | 0xAcDcD2e9787E889305200900d6Cf6C0548578630 |
| Attacker contract | 0xd8A948b2ee03165a3c6b8940837bab664BC5CF4d (PoC redeploys an equivalent helper) |
| Attack tx | 0xab19752a450a205ccaca9afb8505e2d8b79593ee2edab1f67bdec27a4f14871f |
| Loss | 6.21 ETH total in the live incident; the extracted PoC nets 4.110409994732514492 ETH profit (output.txt:8) — redeem paid out 6.209832973184461320 ETH (output.txt:4562) against a 2.1 WETH flash-loan repayment |
| Bug class | vuln/logic/reward-calculation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-XLootStaking_exp/XLootStaking_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-XLootStaking_exp" (rewrite)

1. xLOOT stakers earn a weekly epoch reward. Each xLOOT NFT can claim a fixed *earning-per-NFT* (epn) for every epoch it has not yet redeemed. A per-NFT cursor xloot.nextRedeem[id] records the last epoch each token already claimed, so an NFT cannot double-claim the same epoch across separate calls. 2. The flaw is that the cursor is only written after the reward total is fully computed. Staking.redeem(uint256[]) → _redeemLoot → _redeemable (contracts_Staking.sol:234-431) loops over the entire supplied id array, accumulating epn for each entry, and only checks ownerOf(id) == account. The cursor nextRedeem[id] is advanced in a *separate* loop in _redeemLoot (:317-321) that runs *after* the payout — and only once per id list, not once per array entry. 3. Consequently the same owned NFT can appear many times in a single redeem call. Every duplicate entry reads the *same un-advanced* nextRedeem[id] and adds the full epoch reward again. There is no nonReentrant, no in-call dedup, and no per-id claimed-this-epoch flag. 4. To make the reward worth stealing, the attacker first commits a fresh

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-XLootStaking_exp`: loss 6.21 ETH total in the live incident; the extracted PoC nets 4.110409994732514492 ETH profit (output.txt:8) — redeem paid out 6.209832973184461320 ETH (output.txt:4562) against a 2.1 WETH flash-loan repayment; date Ethereum mainnet / fork block 24,885,767 / Apr 2026.
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/missing-check`.
