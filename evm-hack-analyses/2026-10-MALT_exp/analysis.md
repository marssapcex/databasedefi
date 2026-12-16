# 2026-10 — MALT: MALT sLP — below-peg recovery deposits treasury DAI into the pair, and swap counts it as the caller's input

**Incident summary:** The MALT stablecoin's own market is a Uniswap V2-style pair (token0 = MALT, token1 = DAI) whose swap is not the stock two-step pair. Before it pays amount0Out / amount1Out it calls 0xf61AB339…b34b101f. When MALT is under peg that path asks RewardThrottle 0x6f96483f… to pull DAI from the Capital Source into the pair. The pair then applies the K check to balances that include that deposit, and it charges its 0.1% fee on the caller's specified output. The attacker does not call the treasury. They sell MALT into the sLP so the price is under peg, transfer 1 DAI in, and swap out a much larger MALT amount. Round 1: treasury 6,286.101126094517384766 DAI output.txt:621, MALT out 7,823.544 output.txt:738. Round 2: treasury 6,458.543380496071751952 DAI output.txt:1029, MALT out 8,229.254 output.txt:1182. Each MALT stack is sold on QuickSwap for DAI. A third round does not touch the Capital Source. Flash repay is 1,300 DAI output.txt:1503. Profit 13,440.581562307921517594 DAI output.txt:358. RECONSTRUCTED from output.txt. Not verified source. Round 1 exploit swap, the call that matters, in orde

**Loss: 13,440.581562307921517594.** Bug class: **vuln/logic/missing-check · vuln/logic/incorrect-order-of-operations · vuln/defi/price-manipulation**.

| Field | Value |
|---|---|
| Date | Polygon / fork parent 94,869,209 output.txt:362 / router deadline uses block.timestamp 1,791,008,954 = 2026-10-03 06:29:14 UTC output.txt:1191 |
| Chain / block | Polygon / fork parent 94,869,209 output.txt:362 / router deadline uses block.timestamp 1,791,008,954 = 2026-10-03 06:29:14 UTC output.txt:1191 |
| Vulnerable contract | MALT/DAI sLP 0xfe6C096a2871337d4f6F7DD04Ebda733E94D7A13. UNVERIFIED. swap(uint256,uint256,address) selector 0x6d9a640a (three arguments, no bytes data) |
| Victim / pool | Capital Source 0xF0d314849A3Bc9270a79110F25dBA2c8325A2AAC. UNVERIFIED. Pull selector 0x19dc30ba |
| Attacker | 0x8F103B6A0aD705bcE6357842A5fefEB49e8D83Ef |
| Attacker contract | 0x0DbF3Da828ad3B21d63a0429Ca08F93c63670393 |
| Attack tx | 0x915eccb5791508aa89a0a3f1385b26346b127ebb648b046e4cb558474ce8445b (block 94,869,210) |
| Loss | 13,440.581562307921517594 |
| Bug class | vuln/logic/missing-check · vuln/logic/incorrect-order-of-operations · vuln/defi/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-MALT_exp/MALT_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-MALT_exp" (rewrite)

The MALT stablecoin's own market is a Uniswap V2-style pair (token0 = MALT, token1 = DAI) whose swap is not the stock two-step pair. Before it pays amount0Out / amount1Out it calls 0xf61AB339…b34b101f. When MALT is under peg that path asks RewardThrottle 0x6f96483f… to pull DAI from the Capital Source into the pair. The pair then applies the K check to balances that include that deposit, and it charges its 0.1% fee on the caller's specified output. The attacker does not call the treasury. They sell MALT into the sLP so the price is under peg, transfer 1 DAI in, and swap out a much larger MALT amount. Round 1: treasury 6,286.101126094517384766 DAI output.txt:621, MALT out 7,823.544 output.txt:738. Round 2: treasury 6,458.543380496071751952 DAI output.txt:1029, MALT out 8,229.254 output.txt:1182. Each MALT stack is sold on QuickSwap for DAI. A third round does not touch the Capital Source. Flash repay is 1,300 DAI output.txt:1503. Profit 13,440.581562307921517594 DAI output.txt:358. RECONSTRUCTED from output.txt. Not verified source. Round 1 exploit swap, the call that matters, in orde

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-MALT_exp`: loss 13,440.581562307921517594; date Polygon / fork parent 94,869,209 output.txt:362 / router deadline uses block.timestamp 1,791,008,954 = 2026-10-03 06:29:14 UTC output.txt:1191.
- Registry classes: `vuln/logic/missing-check · vuln/logic/incorrect-order-of-operations · vuln/defi/price-manipulation`.
