# 2026-07 — ProjektRewardVault: Projekt Reward Vault: fake-purchase allocation from an unverified balance delta

**Incident summary:** The reward vault exposes a permissionless trackPurchase(buyer) that credits an ETH allocation sized from the buyer's memecoin token-balance DELTA, but never checks that any real ETH was spent to acquire those tokens. The attacker manufactures a large balance delta for free (flash-borrow WETH, push it through Uniswap V2 memecoin pairs and skim the tokens back), calls trackPurchase to register the inflated allocation, then massWithdraw() pays it out - draining 301.70468 ETH from the vault's reward pool. The reward vault exposes a permissionless trackPurchase(buyer) that credits an ETH allocation sized from the buyer's memecoin token-balance DELTA, but never checks that any real ETH was spent to acquire those tokens. The attacker manufactures a large balance delta for free (flash-borrow WETH, push it through Uniswap V2 memecoin pairs and skim the tokens back), calls trackPurchase to register the inflated allocation, then massWithdraw() pays it out - draining 301.70468 ETH from the vault's reward pool. The EVM Playground pins each step to the exact executed source line: 1. L54 — Allocati

**Loss: ~301.7 ETH.** Bug class: **vuln/logic · vuln/access-control**.

| Field | Value |
|---|---|
| Date | Jul 2026 (Ethereum) |
| Chain / block | Ethereum |
| Vulnerable contract | 0xce01759b… (Finding #2026: RewardVault) |
| Loss | ~301.7 ETH |
| Bug class | vuln/logic · vuln/access-control |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-ProjektRewardVault_exp/2026-07-ProjektRewardVault_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-ProjektRewardVault_exp" (rewrite)

The reward vault exposes a permissionless trackPurchase(buyer) that credits an ETH allocation sized from the buyer's memecoin token-balance DELTA, but never checks that any real ETH was spent to acquire those tokens. The attacker manufactures a large balance delta for free (flash-borrow WETH, push it through Uniswap V2 memecoin pairs and skim the tokens back), calls trackPurchase to register the inflated allocation, then massWithdraw() pays it out - draining 301.70468 ETH from the vault's reward pool. The reward vault exposes a permissionless trackPurchase(buyer) that credits an ETH allocation sized from the buyer's memecoin token-balance DELTA, but never checks that any real ETH was spent to acquire those tokens. The attacker manufactures a large balance delta for free (flash-borrow WETH, push it through Uniswap V2 memecoin pairs and skim the tokens back), calls trackPurchase to register the inflated allocation, then massWithdraw() pays it out - draining 301.70468 ETH from the vault's reward pool. The EVM Playground pins each step to the exact executed source line: 1. L54 — Allocati

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-ProjektRewardVault_exp`: loss ~301.7 ETH; date Ethereum.
- Registry classes: `vuln/logic · vuln/access-control`.
