# 2026-06 — OceanBPoolSideStaking: Ocean Protocol BPool / SideStaking gulp drain — pool internal records desynced from real token balance, harvestable via single-sided joins +…

**Incident summary:** Ocean Protocol runs a fork of Balancer's BPool (contracts/pools/balancer/BPool.sol) wired to a SideStaking helper (contracts/pools/ssContracts/SideStaking.sol). Each pool binds a base token (here mOCEAN, 0x282d8e…) and a datatoken, and the base-token single-sided entry/exit functions joinswapExternAmountIn / exitswapPoolAmountIn are special-cased: when a user joins with base token, the pool *also* asks SideStaking to stake a matching amount of datatoken and mints the same BPT to the SideStaking controller. The accounting math (calcPoolOutGivenSingleIn, calcSingleInGivenPoolOut, calcSingleOutGivenPoolIn) is a simplified 2×-ratio variant with no swap fee, and crucially it only mutates the pool's internal _records[token].balance — never reconciling it against the actual ERC20 balance held by the pool. Because SideStaking's mirrored deposit pulls additional tokens into the pool contract (and the simplified formulas under-credit the internal record relative to the real transfer), the pool's real mOCEAN.balanceOf(pool) drifts above _records[mOCEAN].balance. The BPool exposes a public gulp(

**Loss: ~127,861 mOCEAN (minter-share / vesting token; attacker ends with 127,861.011180850512933264 mOCEAN from a 0 start balance) output.txt:1565.** Bug class: **vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | Polygon / 89,107,756 / 2026-06 |
| Chain / block | Polygon / 89,107,756 / 2026-06 |
| Vulnerable contract | Ocean BPool implementation — 0xBB3051dF2D3E408DAE6E6dAa2296BC6215F0dCFd (paired with SideStaking — 0x3EFDD8f728c8e774aB81D14d0B2F07a8238960f4) |
| Attacker | 0x3Fa8cF7FeA68C8E76A9838d77889464DdFb6a6cf |
| Attacker contract | 0xDd4BFD70117b5B6B343fC8D2c8C0075d095dBEE5 |
| Attack tx | 0x6dc8a7fba1303faef3ec7afa770b90b17ec5ecd73b51229277a9b0492e285796 |
| Loss | ~127,861 mOCEAN (minter-share / vesting token; attacker ends with 127,861.011180850512933264 mOCEAN from a 0 start balance) output.txt:1565 |
| Bug class | vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-06-OceanBPoolSideStaking_exp/OceanBPoolSideStaking_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-06-OceanBPoolSideStaking_exp" (rewrite)

Ocean Protocol runs a fork of Balancer's BPool (contracts/pools/balancer/BPool.sol) wired to a SideStaking helper (contracts/pools/ssContracts/SideStaking.sol). Each pool binds a base token (here mOCEAN, 0x282d8e…) and a datatoken, and the base-token single-sided entry/exit functions joinswapExternAmountIn / exitswapPoolAmountIn are special-cased: when a user joins with base token, the pool *also* asks SideStaking to stake a matching amount of datatoken and mints the same BPT to the SideStaking controller. The accounting math (calcPoolOutGivenSingleIn, calcSingleInGivenPoolOut, calcSingleOutGivenPoolIn) is a simplified 2×-ratio variant with no swap fee, and crucially it only mutates the pool's internal _records[token].balance — never reconciling it against the actual ERC20 balance held by the pool. Because SideStaking's mirrored deposit pulls additional tokens into the pool contract (and the simplified formulas under-credit the internal record relative to the real transfer), the pool's real mOCEAN.balanceOf(pool) drifts above _records[mOCEAN].balance. The BPool exposes a public gulp(

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-06-OceanBPoolSideStaking_exp`: loss ~127,861 mOCEAN (minter-share / vesting token; attacker ends with 127,861.011180850512933264 mOCEAN from a 0 start balance) output.txt:1565; date Polygon / 89,107,756 / 2026-06.
- Registry classes: `vuln/logic/state-update · vuln/defi/fee-manipulation · vuln/oracle/price-manipulation`.
