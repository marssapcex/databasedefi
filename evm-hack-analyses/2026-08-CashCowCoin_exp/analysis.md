# 2026-08 — CashCowCoin: CashCowCoin (CCC) — sell() burns LP inventory then sync(), draining the CCC/WBNB pair

**Incident summary:** 1. CashCowCoin exposes a public sell(uint256,uint256,uint256) on an upgradeable proxy. Anyone who holds CCC can sell through it. 2. Each sell() (RECONSTRUCTED from the trace): - transferFroms CCC in, takes tax, and swaps the rest into the CCC/WBNB Pancake pair for WBNB/BNB. - Then calls a CCC helper (b20a0b6f(pair, dead, amountIn)) that moves the just-sold CCC from the pair to 0x…dEaD and immediately pair.sync(). 3. After the swap, pair balances are {CCC_up, WBNB_down}. After the burn+sync(), reserves become {CCC_original, WBNB_down} — the AMM invariant is rewritten so CCC looks scarce and WBNB looks cheap to extract. 4. The attacker flash-loaned 416.831487011304318246517 WBNB from Lista Moolah, donated 13.999890970633457505314 WBNB into the pair and sync()’d, bought 8,805,839.807721103467515041 CCC via buy(), then looped sell() 80 times (output.txt:625). 5. First sell already pulls 100.901317430994236850588 WBNB (output.txt:691) while CCC reserve snaps back to the post-buy 326,767.607907075184883477. Repeat 79 more times until the pair is dust. 6. PoC offline result (output.txt:456)

**Loss: ~$117K (165.471928251512413319 WBNB in the PoC and the live tx — output.txt:456).** Bug class: **vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack**.

| Field | Value |
|---|---|
| Date | BSC (chainId 56) / 118,384,061 (fork PoC at 118,384,060) / 2026-08-27 ~12:31 UTC |
| Chain / block | BSC (chainId 56) / 118,384,061 (fork PoC at 118,384,060) / 2026-08-27 ~12:31 UTC |
| Vulnerable contract | CashCow sell proxy — 0xF523224c6171f81C54b93F474ed4c78dE91241C7 (EIP-1967 → impl 0x4287742E50fAd6d3351000fD31632412ab29A9ac at attack time; later upgraded to 0x370c…043E) |
| Victim / pool | CCC (CashCowCoin) — 0xb9B845F718C32f37E8aF8b887ae4eEc816c93CCC · CCC/WBNB Pancake pair — 0x1DBE9458A6840784d5DEfD62C6b71386100097c0 |
| Attacker | 0x7977BDeeE3A79Dc85Cc18739692e796B5D2513C4 |
| Attacker contract | 0x7738b4d7c25e9a7092ae1Ab402343b20340DaeAF |
| Attack tx | 0x89d8050641019a5a75fa3dafb4f64fb153e4dd30c0f1f51d06a6cc206d3ead43 |
| Loss | ~$117K (165.471928251512413319 WBNB in the PoC and the live tx — output.txt:456) |
| Bug class | vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack |

## Sources (analysis articles)

1. **Registry write-up** — `2026-08-CashCowCoin_exp/CashCowCoin_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-08-CashCowCoin_exp" (rewrite)

1. CashCowCoin exposes a public sell(uint256,uint256,uint256) on an upgradeable proxy. Anyone who holds CCC can sell through it. 2. Each sell() (RECONSTRUCTED from the trace): - transferFroms CCC in, takes tax, and swaps the rest into the CCC/WBNB Pancake pair for WBNB/BNB. - Then calls a CCC helper (b20a0b6f(pair, dead, amountIn)) that moves the just-sold CCC from the pair to 0x…dEaD and immediately pair.sync(). 3. After the swap, pair balances are {CCC_up, WBNB_down}. After the burn+sync(), reserves become {CCC_original, WBNB_down} — the AMM invariant is rewritten so CCC looks scarce and WBNB looks cheap to extract. 4. The attacker flash-loaned 416.831487011304318246517 WBNB from Lista Moolah, donated 13.999890970633457505314 WBNB into the pair and sync()’d, bought 8,805,839.807721103467515041 CCC via buy(), then looped sell() 80 times (output.txt:625). 5. First sell already pulls 100.901317430994236850588 WBNB (output.txt:691) while CCC reserve snaps back to the post-buy 326,767.607907075184883477. Repeat 79 more times until the pair is dust. 6. PoC offline result (output.txt:456)

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-08-CashCowCoin_exp`: loss ~$117K (165.471928251512413319 WBNB in the PoC and the live tx — output.txt:456); date BSC (chainId 56) / 118,384,061 (fork PoC at 118,384,060) / 2026-08-27 ~12:31 UTC.
- Registry classes: `vuln/logic/incorrect-state-transition · vuln/logic/missing-check · vuln/oracle/price-manipulation · vuln/governance/flash-loan-attack`.
