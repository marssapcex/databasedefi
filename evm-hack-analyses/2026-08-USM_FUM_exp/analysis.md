# 2026-08 — USM_FUM: USM / FUM (Minimalist USD) — Flash-loan fund/defund extracts ETH buffer via inflated mid-price

**Incident summary:** 1. Minimalist USM is an ETH-backed stablecoin; FUM is the buffer/equity token. Users fund() ETH to mint FUM and defund() FUM to redeem ETH from the shared pool. 2. On every fund(), USM multiplies both bidAskAdjustment and the stored mid ethUsdPrice by a growth factor derived from pool expansion (contracts_USM.sol:251-252). That raises the implied ETH buffer (ethPool − USM/price) and therefore the FUM sell price used by defund(). 3. An attacker flash-borrowed ~11,579.98 WETH from Morpho Blue, unwrapped it, and called fund() once — minting ~62.18M FUM. 4. They then called defund() in 64 equal FUM chunks. Each chunk re-priced FUM against the still-inflated mid / buffer and over-paid ETH relative to the original deposit (compounded by the arithmetic-average approximation in ethFromDefund, contracts_USM.sol:759-761). 5. After repaying Morpho, residual ETH (~70.83) was profit. On-chain it went to 0xE3C6…BF99; the PoC wraps it to WETH and sends it to the attacker EOA. 6. Post-attack state: USM/FUM supplies unchanged, ethPool down by 70.830977… ETH, stored mid price exploded from ~$1,921.81

**Loss: ~70.83 ETH (~$160K) drained from the USM ETH pool; PoC profit 70.831554410317728328 WETH.** Bug class: **vuln/logic/price-calculation · vuln/arithmetic/rounding · vuln/governance/flash-loan-attack · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | Ethereum / 25,716,150 (fork 25,716,149) / 2026-08-09 |
| Chain / block | Ethereum / 25,716,150 (fork 25,716,149) / 2026-08-09 |
| Vulnerable contract | USM (Minimalist USD) — 0x2a7FFf44C19f39468064ab5e5c304De01D591675 |
| Victim / pool | FUM — 0x86729873e3b88DE2Ab85CA292D6d6D69D548eDF3 |
| Attacker | 0xb92b2E47680c89DA8f951B8963ef469f461a50Fc |
| Attacker contract | 0x5a5e29ba89663a3558273354E990426F3cAc7de7 |
| Attack tx | 0xfae5e751b8ce01457cbb6b529839f24a0cff50faaabcbd0fd02ca0cf559b050e |
| Loss | ~70.83 ETH (~$160K) drained from the USM ETH pool; PoC profit 70.831554410317728328 WETH |
| Bug class | vuln/logic/price-calculation · vuln/arithmetic/rounding · vuln/governance/flash-loan-attack · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-USM_FUM_exp/USM_FUM_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-USM_FUM_exp" (rewrite)

1. Minimalist USM is an ETH-backed stablecoin; FUM is the buffer/equity token. Users fund() ETH to mint FUM and defund() FUM to redeem ETH from the shared pool. 2. On every fund(), USM multiplies both bidAskAdjustment and the stored mid ethUsdPrice by a growth factor derived from pool expansion (contracts_USM.sol:251-252). That raises the implied ETH buffer (ethPool − USM/price) and therefore the FUM sell price used by defund(). 3. An attacker flash-borrowed ~11,579.98 WETH from Morpho Blue, unwrapped it, and called fund() once — minting ~62.18M FUM. 4. They then called defund() in 64 equal FUM chunks. Each chunk re-priced FUM against the still-inflated mid / buffer and over-paid ETH relative to the original deposit (compounded by the arithmetic-average approximation in ethFromDefund, contracts_USM.sol:759-761). 5. After repaying Morpho, residual ETH (~70.83) was profit. On-chain it went to 0xE3C6…BF99; the PoC wraps it to WETH and sends it to the attacker EOA. 6. Post-attack state: USM/FUM supplies unchanged, ethPool down by 70.830977… ETH, stored mid price exploded from ~$1,921.81

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-USM_FUM_exp`: loss ~70.83 ETH (~$160K) drained from the USM ETH pool; PoC profit 70.831554410317728328 WETH; date Ethereum / 25,716,150 (fork 25,716,149) / 2026-08-09.
- Registry classes: `vuln/logic/price-calculation · vuln/arithmetic/rounding · vuln/governance/flash-loan-attack · vuln/oracle/price-manipulation`.
