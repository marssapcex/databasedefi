# 2026-05 — HeisenbergHook: <!-- non-defihacklabs -->

**Incident summary:** 1. HeisenbergHook is a Uniswap v4 hook for the $HEIST / ETH pool. Sell-side fees accumulate as pendingFeeHEIST (~5,261 HEIST pre-attack); buy-side fees split into treasury / platform / pendingBurnETH (~0.158 ETH earmarked for buy-and-burn). 2. _beforeInitialize validates currency0 == ETH and currency1 == HEIST, then always writes poolKey = key and sets poolInitialized = true (src_HeisenbergHook.sol:282-289). The poolInitialized flag is never used to reject a second initialize. 3. processFees() / processBurn() are permissionless and swap the entire fee inventory against poolKey with no slippage bounds (:679-703). 4. The attacker CREATE-deploys a Morpho 10 WETH flash-loan contract that: - initializes a new thin ETH/HEIST pool with the same hook but fee=0 / different tickSpacing (overwriting poolKey), - adds full-range liquidity, - calls processFees / processBurn so the hook dumps inventory through the attacker's LP, - removes liquidity + sells residual HEIST, repays Morpho, keeps 0.425919592403168892 ETH. Two composition failures: 1. Mutable fee-routing state. poolKey is the sole routi

**Loss: 0.425919592403168892 ETH attacker profit (gas-free PoC; on-chain net after ~0.0044 ETH gas ≈ 0.421519 ETH).** Bug class: **vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25059345 (attack in 25059346) / 2026-05-09 |
| Chain / block | Ethereum mainnet / fork 25059345 (attack in 25059346) / 2026-05-09 |
| Vulnerable contract | HeisenbergHook — 0xBea90Eed6B2d07e8D66894969ed6D0A5ba242ac8 (Uniswap v4 HEIST/ETH hook) |
| Victim / pool | 0x126A14f135f9b102813976f8D2a1206C0Cf66e01 |
| Attacker | 0x0F6a119567dC162ED343B28A7506A5764741B665 |
| Attacker contract | CREATE outer 0xA993e7c9eFD119030117dE548402a2cD73646Bc4 → child Morpho callback 0x471a75D97D9118A275FaBBAAff6463462C39E65a (both selfdestruct) |
| Attack tx | 0x938216ea42de19146d7bb073df71085b0b59ee200ba892f731a517af14d74789 |
| Loss | 0.425919592403168892 ETH attacker profit (gas-free PoC; on-chain net after ~0.0044 ETH gas ≈ 0.421519 ETH) |
| Bug class | vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-HeisenbergHook_exp/HeisenbergHook_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-HeisenbergHook_exp" (rewrite)

1. HeisenbergHook is a Uniswap v4 hook for the $HEIST / ETH pool. Sell-side fees accumulate as pendingFeeHEIST (~5,261 HEIST pre-attack); buy-side fees split into treasury / platform / pendingBurnETH (~0.158 ETH earmarked for buy-and-burn). 2. _beforeInitialize validates currency0 == ETH and currency1 == HEIST, then always writes poolKey = key and sets poolInitialized = true (src_HeisenbergHook.sol:282-289). The poolInitialized flag is never used to reject a second initialize. 3. processFees() / processBurn() are permissionless and swap the entire fee inventory against poolKey with no slippage bounds (:679-703). 4. The attacker CREATE-deploys a Morpho 10 WETH flash-loan contract that: - initializes a new thin ETH/HEIST pool with the same hook but fee=0 / different tickSpacing (overwriting poolKey), - adds full-range liquidity, - calls processFees / processBurn so the hook dumps inventory through the attacker's LP, - removes liquidity + sells residual HEIST, repays Morpho, keeps 0.425919592403168892 ETH. Two composition failures: 1. Mutable fee-routing state. poolKey is the sole routi

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-HeisenbergHook_exp`: loss 0.425919592403168892 ETH attacker profit (gas-free PoC; on-chain net after ~0.0044 ETH gas ≈ 0.421519 ETH); date Ethereum mainnet / fork 25059345 (attack in 25059346) / 2026-05-09.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/defi/fee-manipulation · vuln/logic/missing-check · vuln/input-validation/missing`.
