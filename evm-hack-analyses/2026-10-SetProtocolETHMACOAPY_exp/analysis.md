# 2026-10 — SetProtocolETHMACOAPY: ETHMACOAPY — a base-set donation makes zero-fee actualizeFee ceil unitShares from 12253 to 12264

**Incident summary:** ETHMACOAPY is a legacy Set Protocol rebalancing set. Its verified RebalancingSetTokenV3 source matches the contract drained earlier the same day at 0x54e8…a6bE: same actualizeFee, same divCeil, same compiler. The shape of the attack is different. There is no Uniswap v4 flash, and the ceil is widened by a donation. unitShares starts at 12253 output.txt:126. The attacker issues the WETH-only base set, issues 140948.713161425283 rebalancing-set tokens, and is left holding 1.490116119384007401 base set. That residual is deposited and internalTransfered to the rebalancing set. It increases vault.getOwnerBalance(currentSet, rSet) and mints no new rSet supply. actualizeFee then runs with profitFee: 0 and streamingFee: 0 and stores 12264 output.txt:250, output.txt:256, output.txt:398. Redeeming the same rSet quantity at 12264 returns 1.550435844775678113 more base set than was paid to issue it. Subtracting the donation leaves 0.060319725391670712 base set taken from existing backing. The base set redeems at 67108864 WETH wei per naturalUnit. After dropping 670712 wei of base set that is not

**Loss: 4.047988247781965824 WETH on this tx output.txt:416. The test header records a second tx two blocks later, from a different EOA, for a further ~4.062 WETH. This PoC asserts tx1 only. Combined alert figure ~8.11 WETH. Thi.** Bug class: **vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chain id 1) / tx1 block 26,132,514, fork parent 26,132,513 / 6 October 2026, 09:42:59 UTC |
| Chain / block | Ethereum mainnet (chain id 1) / tx1 block 26,132,514, fork parent 26,132,513 / 6 October 2026, 09:42:59 UTC |
| Vulnerable contract | ETHMACOAPY RebalancingSetTokenV3 0xB647a1D7633c6C4d434e22eE9756b36F2b219525 |
| Attacker | Tx1 0x3A15Cf422307e922645d671Cb247e76e8b1eC50d. Tx2 0xfc3fAcD67138966aB0c841E905B0C4BCA1AbE92F, not used here |
| Attacker contract | Real tx1 caller 0xa0F52c688345D05859a94499E0809577B28f4e6d. PoC deploys SetAttacker at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f output.txt:18 |
| Attack tx | Tx1 0xb54c77dae4c5ff8664779bacfb56d75242f39005b0b7778109d2f9033b9e8fc2, block 26,132,514. Tx2 0x1dc6b9f18c362192397e8483088f7957622a9323fd93ed2a22073bf309c8e08a, block 26,132,516 (09:43:23 UTC) |
| Loss | 4.047988247781965824 WETH on this tx output.txt:416. The test header records a second tx two blocks later, from a different EOA, for a further ~4.062 WETH. This PoC asserts tx1 only. Combined alert figure ~8.11 WETH. This file does not replay tx2 |
| Bug class | vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-SetProtocolETHMACOAPY_exp/SetProtocolETHMACOAPY_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-SetProtocolETHMACOAPY_exp" (rewrite)

ETHMACOAPY is a legacy Set Protocol rebalancing set. Its verified RebalancingSetTokenV3 source matches the contract drained earlier the same day at 0x54e8…a6bE: same actualizeFee, same divCeil, same compiler. The shape of the attack is different. There is no Uniswap v4 flash, and the ceil is widened by a donation. unitShares starts at 12253 output.txt:126. The attacker issues the WETH-only base set, issues 140948.713161425283 rebalancing-set tokens, and is left holding 1.490116119384007401 base set. That residual is deposited and internalTransfered to the rebalancing set. It increases vault.getOwnerBalance(currentSet, rSet) and mints no new rSet supply. actualizeFee then runs with profitFee: 0 and streamingFee: 0 and stores 12264 output.txt:250, output.txt:256, output.txt:398. Redeeming the same rSet quantity at 12264 returns 1.550435844775678113 more base set than was paid to issue it. Subtracting the donation leaves 0.060319725391670712 base set taken from existing backing. The base set redeems at 67108864 WETH wei per naturalUnit. After dropping 670712 wei of base set that is not

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-SetProtocolETHMACOAPY_exp`: loss 4.047988247781965824 WETH on this tx output.txt:416. The test header records a second tx two blocks later, from a different EOA, for a further ~4.062 WETH. This PoC asserts tx1 only. Combined alert figure ~8.11 WETH. This file does not replay tx2; date Ethereum mainnet (chain id 1) / tx1 block 26,132,514, fork parent 26,132,513 / 6 October 2026, 09:42:59 UTC.
- Registry classes: `vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/missing-check`.
