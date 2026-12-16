# 2026-06 — DIP: DIP Exploit — Fee-on-Sell Transfer + skim/sync Reserve-Collapse on the DIP/AIC Pair

**Incident summary:** 1. DIP is a PancakeSwap-traded ERC20 with a custom _transfer override (contracts_flatten_nexus_dip.sol:1702-1732) that charges a 6% sell fee (sellFee = 6) on any transfer whose destination is a registered AMM pair — *unless* the router is the sender or recipient, in which case the transfer passes through un-taxed. 2. The attacker takes a flash swap of 19,000,000 AIC from the AIC/NEX pair (output.txt:55) and swaps it through the AIC/DIP pair for 17,564,897.9 DIP (output.txt:97), shrinking the pair's DIP reserve to 9,302,754.6 DIP (output.txt:96). 3. The attacker then does a direct transfer of 9,896,547.4 DIP into the AIC/DIP pair (output.txt:108). Because this transfer is *not* router-mediated and the recipient *is* a pair, the 6% sell fee fires: 593,792.8 DIP is siphoned to the fee address and only 9,302,754.6 DIP (94%) actually lands in the pair (output.txt:109-110). The input was pre-sized so the net deposit equals (reserve − 1 wei). 4. The attacker calls skim(router) then sync() on the pair (output.txt:116-140). skim pushes the pair's surplus DIP out to the router and the subseque

**Loss: ~111,097.59 USDC (PoC header); the trace asserts 111,102.04 USDC profit drained from the AIC/USDC routing pair, sourced from the AIC/DIP pair's liquidity (output.txt:8, output.txt:258).** Bug class: **vuln/oracle/price-manipulation · vuln/defi/slippage**.

| Field | Value |
|---|---|
| Date | BSC / fork block 104,598,278 / June 2026 |
| Chain / block | BSC / fork block 104,598,278 / June 2026 |
| Vulnerable contract | DIP token — 0x6C60bf5DB0670ae94489d3DdE2c60f271625dB50 (fee-on-sell _transfer override) |
| Victim / pool | AIC/DIP PancakeV2 pair — 0xF7D8267D01D1104Da2Dd30828aA9C0E1647919ef |
| Attacker | 0x0d4024Cd27538350a911D9B7eE90811fa4875ba3 |
| Attacker contract | 0xddef10a85a5c67a9af8398d297aa51f8716383c7 (open-source) |
| Attack tx | 0x1c09395848a87069c9d6ddbe5adc6249510aba7a2a83479a74b4280cafb5fb29 |
| Loss | ~111,097.59 USDC (PoC header); the trace asserts 111,102.04 USDC profit drained from the AIC/USDC routing pair, sourced from the AIC/DIP pair's liquidity (output.txt:8, output.txt:258) |
| Bug class | vuln/oracle/price-manipulation · vuln/defi/slippage |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-DIP_exp/DIP_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-DIP_exp" (rewrite)

1. DIP is a PancakeSwap-traded ERC20 with a custom _transfer override (contracts_flatten_nexus_dip.sol:1702-1732) that charges a 6% sell fee (sellFee = 6) on any transfer whose destination is a registered AMM pair — *unless* the router is the sender or recipient, in which case the transfer passes through un-taxed. 2. The attacker takes a flash swap of 19,000,000 AIC from the AIC/NEX pair (output.txt:55) and swaps it through the AIC/DIP pair for 17,564,897.9 DIP (output.txt:97), shrinking the pair's DIP reserve to 9,302,754.6 DIP (output.txt:96). 3. The attacker then does a direct transfer of 9,896,547.4 DIP into the AIC/DIP pair (output.txt:108). Because this transfer is *not* router-mediated and the recipient *is* a pair, the 6% sell fee fires: 593,792.8 DIP is siphoned to the fee address and only 9,302,754.6 DIP (94%) actually lands in the pair (output.txt:109-110). The input was pre-sized so the net deposit equals (reserve − 1 wei). 4. The attacker calls skim(router) then sync() on the pair (output.txt:116-140). skim pushes the pair's surplus DIP out to the router and the subseque

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-DIP_exp`: loss ~111,097.59 USDC (PoC header); the trace asserts 111,102.04 USDC profit drained from the AIC/USDC routing pair, sourced from the AIC/DIP pair's liquidity (output.txt:8, output.txt:258); date BSC / fork block 104,598,278 / June 2026.
- Registry classes: `vuln/oracle/price-manipulation · vuln/defi/slippage`.
