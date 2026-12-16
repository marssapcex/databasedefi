# 2026-09 — ZentraFinance: Zentra Finance — Custom AToken _burnScaled silently caps oversize burns

**Incident summary:** Zentra Finance is an Aave v3 fork on Citrea. Its zTokens do not run the AToken implementation listed in the docs (0xe4f00a8e…, revision 0x1). They run 0x62Ff719a…, revision 0x3 — a rewrite with custom floor/ceil rounding and a four-line “safety guard” in _burnScaled. Aave’s original burns revert when amountScaled exceeds the user’s scaled balance. Zentra caps it: The comment says this is for a 1-wei ceil-rounding overshoot on withdraw(max). The guard applies to every aToken burn, including repayWithATokens. One transaction: 1. Flash-loan 200,000 USDC.e from Satsuma Algebra. 2. supply it as collateral (85% LTV). 3. borrow 140,000 ctUSD out of the zctUSD vault. 4. repayWithATokens(ctUSD, debt, VARIABLE) while holding zero zctUSD. The guard sets the scaled burn to 0; the variable-debt token is still burned in full. 5. withdraw the USDC.e collateral. 6. Repeat the same trick for 30 USDC.e to cover the 20 USDC.e flash fee. 7. Repay the flash loan. Profit: 139,999.999999 ctUSD. zctUSD.scaledTotalSupply is 1,357,533,941,399 before and after — the repayment destroyed no aToken claims. The va

**Loss: ~$140,000 ctUSD. PoC extracts 139,999.999999 ctUSD; zctUSD vault 147,152.479895 → 7,152.479896 (output.txt).** Bug class: **vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/input-validation/boundary · vuln/arithmetic/rounding**.

| Field | Value |
|---|---|
| Date | Citrea (chainId 4114, Bitcoin Type-2 zkEVM) / fork 12,428,144 / 9 September 2026 |
| Chain / block | Citrea (chainId 4114, Bitcoin Type-2 zkEVM) / fork 12,428,144 / 9 September 2026 |
| Vulnerable contract | Custom AToken implementation 0x62Ff719aBCaedEad9055BA980FCE3821eBdDA694 (ATOKEN_REVISION 0x3) |
| Victim / pool | Zentra Pool (EIP-1967) 0xfb7908150b738e7dB9862007c66C9eb7850706F5 → impl 0x93C562dC08D7B25370CeE0132dDabfb85839dB18 |
| Attacker | 0xA73d72d6A858Df742fe756dA5Cb61C2288A95C17 |
| Attacker contract | Live 0x8d85840F4c05a5D7385498F2a75daa54c6507b4b; PoC ZentraFinanceExploit at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f |
| Attack tx | 0x9ac5df7e93988cd977e4b1b0564f559ec3096db2fe1abdd97e45c348e3074aa1 (Citrea block 12,428,145, 2026-09-09 12:59:37 UTC) |
| Loss | ~$140,000 ctUSD. PoC extracts 139,999.999999 ctUSD; zctUSD vault 147,152.479895 → 7,152.479896 (output.txt) |
| Bug class | vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/input-validation/boundary · vuln/arithmetic/rounding |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-ZentraFinance_exp/ZentraFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-ZentraFinance_exp" (rewrite)

Zentra Finance is an Aave v3 fork on Citrea. Its zTokens do not run the AToken implementation listed in the docs (0xe4f00a8e…, revision 0x1). They run 0x62Ff719a…, revision 0x3 — a rewrite with custom floor/ceil rounding and a four-line “safety guard” in _burnScaled. Aave’s original burns revert when amountScaled exceeds the user’s scaled balance. Zentra caps it: The comment says this is for a 1-wei ceil-rounding overshoot on withdraw(max). The guard applies to every aToken burn, including repayWithATokens. One transaction: 1. Flash-loan 200,000 USDC.e from Satsuma Algebra. 2. supply it as collateral (85% LTV). 3. borrow 140,000 ctUSD out of the zctUSD vault. 4. repayWithATokens(ctUSD, debt, VARIABLE) while holding zero zctUSD. The guard sets the scaled burn to 0; the variable-debt token is still burned in full. 5. withdraw the USDC.e collateral. 6. Repeat the same trick for 30 USDC.e to cover the 20 USDC.e flash fee. 7. Repay the flash loan. Profit: 139,999.999999 ctUSD. zctUSD.scaledTotalSupply is 1,357,533,941,399 before and after — the repayment destroyed no aToken claims. The va

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-ZentraFinance_exp`: loss ~$140,000 ctUSD. PoC extracts 139,999.999999 ctUSD; zctUSD vault 147,152.479895 → 7,152.479896 (output.txt); date Citrea (chainId 4114, Bitcoin Type-2 zkEVM) / fork 12,428,144 / 9 September 2026.
- Registry classes: `vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/input-validation/boundary · vuln/arithmetic/rounding`.
