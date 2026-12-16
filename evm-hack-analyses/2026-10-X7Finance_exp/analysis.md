# 2026-10 — X7Finance: X7 Finance (X7Pioneer) — empty-array claimRewards([]) re-accrues the same donated ETH without advancing the watermark, inflating the per-tok…

**Incident summary:** X7Pioneer is an airdropped ERC-721 whose holders share any ETH sent to the contract. claimRewards(uint256[]) first accrues address(this).balance - lastETHBalance into totalRewards, then pays each supplied token its pro-rata slice and — only if something was actually paid — advances lastETHBalance to the post-payout balance. Passing an empty tokenIds array makes claimable == 0, so the watermark is never advanced, yet the accrual line has already fired. Every empty call therefore re-adds the *same* balance delta to totalRewards. The attacker flash-loaned 26.96317 WETH from Aave, unwrapped it, and donated the 26.96317 ETH to X7Pioneer so the delta was large. They then called claimRewards([]) 799 times — each adding 26.96317 ETH to totalRewards — and finished with claimRewards([300]) on a token they owned. By then totalRewards / totalSupply() (≈ 33.77 ETH per token, over 639 tokens) exceeded the whole contract balance (≈ 33.78 ETH), so the single claim drained essentially the entire pool. After repaying the flash loan + 0.05% premium the attacker netted 6.780267629238261652 ETH output.tx

**Loss: 6.780267629238261652 ETH on the attacker after repaying a 26.96317 WETH Aave V3 flash loan (+0.05% premium) output.txt:7, output.txt:3303. Matches the asserted on-chain figure within 1% output.txt:4 and the ~6.78 ETH rep.** Bug class: **vuln/logic/missing-state-update · vuln/logic/incorrect-order-of-operations · vuln/defi/reward-accounting**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chainId 1) / fork parent 26,146,921, attack block 26,146,922, block.timestamp 1,791,453,359 = 2026-10-08 09:55:59 UTC |
| Chain / block | Ethereum mainnet (chainId 1) / fork parent 26,146,921, attack block 26,146,922, block.timestamp 1,791,453,359 = 2026-10-08 09:55:59 UTC |
| Vulnerable contract | X7Pioneer 0x70000299ee8910ccacd97b1bb560e34f49c9e4f7. VERIFIED (X7Pioneer.sol, solc 0.8.15). ERC-721 with a native-ETH reward pool. Bug in claimRewards(uint256[]) selector 0x5eac6239 |
| Attacker | 0xc79352119a7cf6efbfabbd7e6b013b79687bacf2 (nonce 2; held X7Pioneer token #300, already transfer-unlocked) |
| Attacker contract | deployer 0x021F832b9ce6685B1135F4A3B55F2b317F95f55c, child/exploiter 0xaA0cad88Ac3F76BeB9a0F1Ba661916D7716d5F4A (both UNVERIFIED; their orchestration is reconstructed, see below) |
| Attack tx | 0xc98056d6ab55ef898189da5fa1fb08b968cb84ca99528d171f8240836b21766d (block 26,146,922) |
| Loss | 6.780267629238261652 ETH on the attacker after repaying a 26.96317 WETH Aave V3 flash loan (+0.05% premium) output.txt:7, output.txt:3303. Matches the asserted on-chain figure within 1% output.txt:4 and the ~6.78 ETH reported by SlowMist |
| Bug class | vuln/logic/missing-state-update · vuln/logic/incorrect-order-of-operations · vuln/defi/reward-accounting |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-X7Finance_exp/X7Finance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-X7Finance_exp" (rewrite)

X7Pioneer is an airdropped ERC-721 whose holders share any ETH sent to the contract. claimRewards(uint256[]) first accrues address(this).balance - lastETHBalance into totalRewards, then pays each supplied token its pro-rata slice and — only if something was actually paid — advances lastETHBalance to the post-payout balance. Passing an empty tokenIds array makes claimable == 0, so the watermark is never advanced, yet the accrual line has already fired. Every empty call therefore re-adds the *same* balance delta to totalRewards. The attacker flash-loaned 26.96317 WETH from Aave, unwrapped it, and donated the 26.96317 ETH to X7Pioneer so the delta was large. They then called claimRewards([]) 799 times — each adding 26.96317 ETH to totalRewards — and finished with claimRewards([300]) on a token they owned. By then totalRewards / totalSupply() (≈ 33.77 ETH per token, over 639 tokens) exceeded the whole contract balance (≈ 33.78 ETH), so the single claim drained essentially the entire pool. After repaying the flash loan + 0.05% premium the attacker netted 6.780267629238261652 ETH output.tx

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-X7Finance_exp`: loss 6.780267629238261652 ETH on the attacker after repaying a 26.96317 WETH Aave V3 flash loan (+0.05% premium) output.txt:7, output.txt:3303. Matches the asserted on-chain figure within 1% output.txt:4 and the ~6.78 ETH reported by SlowMist; date Ethereum mainnet (chainId 1) / fork parent 26,146,921, attack block 26,146,922, block.timestamp 1,791,453,359 = 2026-10-08 09:55:59 UTC.
- Registry classes: `vuln/logic/missing-state-update · vuln/logic/incorrect-order-of-operations · vuln/defi/reward-accounting`.
