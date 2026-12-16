# 2026-10 — BiFi: BiFi USDT — one idle gap of 264,060 blocks is reapplied at a live utilization the attacker sets

**Incident summary:** The BiFi USDT market had not been touched since block 25,946,196. Rolled to the profit block, that is 264,060 blocks, about 36.7 days output.txt:29–output.txt:32. BiFi accrues interest lazily. The first action in a block writes block.number - lastUpdatedBlock into storage as inactiveActionDelta and freezes the per-block exchange rate. Later actions in the same block see a zero *new* gap, so they do not overwrite that stored delta. interestModel.getInterestAmount then does globalEXR = (perBlockRate * delta + 1e18) * frozenActionEXR using the rate implied by the totals at the moment of the call. Those totals are permissionless. deposit, borrow, repay, and withdraw on the proxy are public delegatecalls with no role. The attacker flash-borrows 40,499,999.999997 USDT from Morpho Blue (fee 0), deposits it, borrows to raise utilization, and repay/withdraws so each utilization step re-credits deposit interest for the whole 264,060-block gap rather than for one block. Two such cycles leave 165,575.149730 USDT after the flash loan is repaid output.txt:19176. Uniswap v3 (fee 3000) turns that in

**Loss: 165,575.149730 USDT surplus after a 40,499,999.999997 USDT Morpho flash loan is repaid in full, swapped to 68.057464083126734539 WETH output.txt:19176, output.txt:19220. On-chain the same surplus was 165,574.514633 USDT .** Bug class: **vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chain id 1) / fork parent 26,210,254, vm.roll to profit block 26,210,256 / 17 October 2026, 05:42:47 UTC (trace deadline 1792215767) |
| Chain / block | Ethereum mainnet (chain id 1) / fork parent 26,210,254, vm.roll to profit block 26,210,256 / 17 October 2026, 05:42:47 UTC (trace deadline 1792215767) |
| Vulnerable contract | BiFi UsdtHandlerProxy 0x808C3bA97268dbF9695b1EC10729E09c7e67A9E3. Logic TokenHandler 0x47Be3d1DEF039Bd85e7570864bB5148E7491A65F. Interest model 0x29Ecabde2C57B6D4183f915eBca1A25804A60dB1. Data storage 0xFdC7D058beDE981eA865Fb64D06382A2206A1C42 |
| Attacker | Original deployer 0x7c78A049fFf71609990017B58A959E926E6ec4C6. Profit was taken by MEV bot 0xC0ffeEBABE5D496B2DDE509f9fa189C25cF29671 (c0ffeebabe.eth) |
| Attacker contract | Bot helper 0xe08d97e151473a848c3d9ca3f323cb720472d015. PoC deploys BiFiExploiter and does not replay either EOA's bytecode |
| Attack tx | Deploy 0x15b47e2c0daf723dec64c75b435079d3a1f8a6058b21b9a64dda4844e877a034, block 26,210,255. Profit 0x756c68055af7a0630aa0b56891ba4de14c56c39cbebe99e47eeb4728f4d6ad14, block 26,210,256 |
| Loss | 165,575.149730 USDT surplus after a 40,499,999.999997 USDT Morpho flash loan is repaid in full, swapped to 68.057464083126734539 WETH output.txt:19176, output.txt:19220. On-chain the same surplus was 165,574.514633 USDT and 68.057203111718789216 WETH. The test band is 0.01 WETH |
| Bug class | vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-BiFi_exp/BiFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-BiFi_exp" (rewrite)

The BiFi USDT market had not been touched since block 25,946,196. Rolled to the profit block, that is 264,060 blocks, about 36.7 days output.txt:29–output.txt:32. BiFi accrues interest lazily. The first action in a block writes block.number - lastUpdatedBlock into storage as inactiveActionDelta and freezes the per-block exchange rate. Later actions in the same block see a zero *new* gap, so they do not overwrite that stored delta. interestModel.getInterestAmount then does globalEXR = (perBlockRate * delta + 1e18) * frozenActionEXR using the rate implied by the totals at the moment of the call. Those totals are permissionless. deposit, borrow, repay, and withdraw on the proxy are public delegatecalls with no role. The attacker flash-borrows 40,499,999.999997 USDT from Morpho Blue (fee 0), deposits it, borrows to raise utilization, and repay/withdraws so each utilization step re-credits deposit interest for the whole 264,060-block gap rather than for one block. Two such cycles leave 165,575.149730 USDT after the flash loan is repaid output.txt:19176. Uniswap v3 (fee 3000) turns that in

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-BiFi_exp`: loss 165,575.149730 USDT surplus after a 40,499,999.999997 USDT Morpho flash loan is repaid in full, swapped to 68.057464083126734539 WETH output.txt:19176, output.txt:19220. On-chain the same surplus was 165,574.514633 USDT and 68.057203111718789216 WETH. The test band is 0.01 WETH; date Ethereum mainnet (chain id 1) / fork parent 26,210,254, vm.roll to profit block 26,210,256 / 17 October 2026, 05:42:47 UTC (trace deadline 1792215767).
- Registry classes: `vuln/logic/reward-calculation · vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
