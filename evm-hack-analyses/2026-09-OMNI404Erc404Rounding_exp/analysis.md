# 2026-09 — OMNI404Erc404Rounding: OMNI404 (O404) — ERC-404 transfer(id≤50) + whitelist rounding drain

**Incident summary:** O404 is an ERC-404: one contract, ERC-20 balances in 1e18 units and up to 50 ERC-721 ids. transfer(to, valueOrId) guesses intent from the magnitude of the second argument: - 1 ≤ valueOrId ≤ 50 → treat as token id, transfer that NFT and units (1e18) ERC-20. - otherwise → treat as an ERC-20 amount and run _transfer (floor-based mint/burn). Uniswap V3 pays token-out with token.transfer(recipient, amount). Exact-output swaps of 1, 2, …, 21 wei therefore hit the NFT branch. If the pool owns that id (the attacker first flashes O404, mints NFTs from the bank because the pool is whitelisted, then transfer(pool, id) seeds the id + 1e18 onto the pool), the pool sends 1e18 O404 + the NFT while the AMM accounts i wei and charges dust WETH. The attacker then sells the whole units into the still-high AMM and extracts WETH. ExVul: pool O404 21.0349 unchanged in ERC-20 terms after a full cycle, +3.02 WETH stolen, NFT bank 15 → 21. SlowMist: same transfer(id≤50) / 1e18 confusion. 1. One uint256 for two types. Amount vs id is inferred from ≤ 50, not from msg.sig / a dedicated transferFromNFT. 2. NFT p

**Loss: ~2.4–3.02 WETH. Main tx +2.427 WETH; three drain() follow-ups in the same block. Teaching PoC 1.342 WETH (output.txt).** Bug class: **vuln/input-validation/wrong-type · vuln/arithmetic/rounding · vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation**.

| Field | Value |
|---|---|
| Date | 2026-09-11 04:04 UTC |
| Chain / block | Ethereum (chainId 1) |
| Vulnerable contract | OMNI404 / O404 (ERC-404 + LayerZero OFT) |
| Victim / pool | UniV3 WETH/O404 1% 0xB3f613b9Bc84ddB29D78fA4685b01d98412BBa0b |
| Attacker | 0xFB26db4EAb18Cb50d29Ff431888dD643A7e9C9f8 |
| Attacker contract | 0x505B2EBea0EC6e30D02768f1de8DdE8Dd9122aD4 (run() / drain()) |
| Attack tx | 0x4cbc3d8db832eb5442ce1c11d79fda05cafabfe7906933ed25881d60bf41d6f3 @ 25951648 |
| Loss | ~2.4–3.02 WETH. Main tx +2.427 WETH; three drain() follow-ups in the same block. Teaching PoC 1.342 WETH (output.txt) |
| Bug class | vuln/input-validation/wrong-type · vuln/arithmetic/rounding · vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-OMNI404Erc404Rounding_exp/OMNI404Erc404Rounding_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-OMNI404Erc404Rounding_exp" (rewrite)

O404 is an ERC-404: one contract, ERC-20 balances in 1e18 units and up to 50 ERC-721 ids. transfer(to, valueOrId) guesses intent from the magnitude of the second argument: - 1 ≤ valueOrId ≤ 50 → treat as token id, transfer that NFT and units (1e18) ERC-20. - otherwise → treat as an ERC-20 amount and run _transfer (floor-based mint/burn). Uniswap V3 pays token-out with token.transfer(recipient, amount). Exact-output swaps of 1, 2, …, 21 wei therefore hit the NFT branch. If the pool owns that id (the attacker first flashes O404, mints NFTs from the bank because the pool is whitelisted, then transfer(pool, id) seeds the id + 1e18 onto the pool), the pool sends 1e18 O404 + the NFT while the AMM accounts i wei and charges dust WETH. The attacker then sells the whole units into the still-high AMM and extracts WETH. ExVul: pool O404 21.0349 unchanged in ERC-20 terms after a full cycle, +3.02 WETH stolen, NFT bank 15 → 21. SlowMist: same transfer(id≤50) / 1e18 confusion. 1. One uint256 for two types. Amount vs id is inferred from ≤ 50, not from msg.sig / a dedicated transferFromNFT. 2. NFT p

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-OMNI404Erc404Rounding_exp`: loss ~2.4–3.02 WETH. Main tx +2.427 WETH; three drain() follow-ups in the same block. Teaching PoC 1.342 WETH (output.txt); date 2026-09-11 04:04 UTC.
- Registry classes: `vuln/input-validation/wrong-type · vuln/arithmetic/rounding · vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation`.
