# 2026-04 — BlockchainBets: Blockchain Bets ERC-1155 stake/transform inflates redeemable BCB → UniV2 dump

**Incident summary:** 1. Attacker CREATE-deploys a nested factory at nonce 0 that flash-swaps 4_000_000_000 raw BCB (9 decimals) from the UniV2 BCB/WETH pair. 2. Flash funds are split across helper contracts that call the unverified ERC-1155 staking module. 3. Each helper stakes → transforms → unstakes. The transform/unstake accounting inflates redeemable BCB far above the BCB locked in. 4. Inflated BCB is dumped back into the pair; the flash is repaid; leftover WETH is unwrapped to 17.568954659981801955 ETH and forwarded to the attacker EOA. Blockchain Bets (BCB) is an ERC-20 (9 decimals) with a Uniswap V2 BCB/WETH pool and an associated ERC-1155 “stake / transform” module at 0x3331…4f52. The module is not verified on Etherscan. On-chain behavior and the attack trace show it: - Accepts BCB deposits and mints ERC-1155 position ids (stake, selector 0x48c35d46) - Converts positions across ids (transform, selector 0x9a3c6467) - Redeems positions back to BCB (unstake / withdraw, selector 0xa2bc66be) - Tracks per-id supply via ERC-1155Supply-style totalSupply(uint256) (0xbd85b039) The economic bug is that the

**Loss: 17.568954659981801955 ETH (exact wei: 17568954659981801955).** Bug class: **vuln/logic/incorrect-calculation · vuln/logic/missing-check · vuln/logic/reward-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 24979555 (attack in 24979556) / ~2026-04-28 |
| Chain / block | Ethereum mainnet / fork 24979555 (attack in 24979556) / ~2026-04-28 |
| Vulnerable contract | BCB ERC-1155 stake / transform module — 0x3331F6359Ff4B118Ee8a68Ed2A1edFF0238A4f52 (unverified) |
| Victim / pool | 0x3beEab9d5624e487045e01d12332975204a04a8A (Uniswap V2 BCB/WETH) |
| Attacker | 0x1Cc99aaC09AB1Fe81cb71aA9BE8A84606c24544E |
| Attack tx | 0x879b365b169dbf79c7f6fc7c2f7fd57eb1e53f0be8cf97ed817a7ff3d2e0ba69 |
| Loss | 17.568954659981801955 ETH (exact wei: 17568954659981801955) |
| Bug class | vuln/logic/incorrect-calculation · vuln/logic/missing-check · vuln/logic/reward-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-04-BlockchainBets_exp/BlockchainBets_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-04-BlockchainBets_exp" (rewrite)

1. Attacker CREATE-deploys a nested factory at nonce 0 that flash-swaps 4_000_000_000 raw BCB (9 decimals) from the UniV2 BCB/WETH pair. 2. Flash funds are split across helper contracts that call the unverified ERC-1155 staking module. 3. Each helper stakes → transforms → unstakes. The transform/unstake accounting inflates redeemable BCB far above the BCB locked in. 4. Inflated BCB is dumped back into the pair; the flash is repaid; leftover WETH is unwrapped to 17.568954659981801955 ETH and forwarded to the attacker EOA. Blockchain Bets (BCB) is an ERC-20 (9 decimals) with a Uniswap V2 BCB/WETH pool and an associated ERC-1155 “stake / transform” module at 0x3331…4f52. The module is not verified on Etherscan. On-chain behavior and the attack trace show it: - Accepts BCB deposits and mints ERC-1155 position ids (stake, selector 0x48c35d46) - Converts positions across ids (transform, selector 0x9a3c6467) - Redeems positions back to BCB (unstake / withdraw, selector 0xa2bc66be) - Tracks per-id supply via ERC-1155Supply-style totalSupply(uint256) (0xbd85b039) The economic bug is that the

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-04-BlockchainBets_exp`: loss 17.568954659981801955 ETH (exact wei: 17568954659981801955); date Ethereum mainnet / fork 24979555 (attack in 24979556) / ~2026-04-28.
- Registry classes: `vuln/logic/incorrect-calculation · vuln/logic/missing-check · vuln/logic/reward-calculation`.
