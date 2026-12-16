# 2023-08 — GSS: the fee-on-transfer/reflection token's `_transfer` makes the GSS balance inside a Pancake pair drift from `reserve0` — a cross-pool `skim → sync → skim` dance between the GSS/USDT and GSS/GSSDAO pairs mints ~507,000 GSS out of thin air, dumped for 54,883 USDT: +24,883.45 USDT

**Incident summary:** **`GSS`** (`0x37e42B961AE37883BAc2fC29207A5F88eFa5db66`, Solidity v0.8.18, opt 1) is a reflection/auto-liquidity/dividend BEP-20. Its `_transfer` override (lines 785-810) intercepts transfers touching a registered Pancake pair and routes them through `processPair0`/`_tokenTransfer0` (812-842), which skims buy/sell fees, an airdrop, a burn and a dividend via extra `super._transfer` hops, and triggers `swapAndDividend0` (a router round-trip) when the contract accumulates ≥1000 GSS. The consequence: the GSS **balance actually sitting in a pair no longer equals the pair's recorded `reserve0`**. Uniswap-V2/Pancake pairs expose permissionless `skim(to)` (PancakePair.sol:482-487) that hands `balanceOf(pair) − reserve0` to any address — and the fee/airdrop machinery re-inflates that surplus every time it is transferred through another pair.

Attack (BSC, fork block **31,108,558**, ~24 August 2023, tx `0x4f8cb9efb3cc9930bd38af5f5d34d15ce683111599a80df7ae50b003e746e336`; attacker EOA `0x84f37f6cc75ccde5fe9ba99093824a11cfdc329d`, contract `0x69ed5b59d977695650ec4b29e61c0faa8cc0ed5c`; pairs GSS/USDT `0x1ad2cB3C2606E6D5e45c339d10f81600bdbf75C0` and GSS/GSSDAO `0xB4F4cD1cc2DfF1A14c4Aaa9E9434A92082855C64`; DODO DPPOracle flash 30,000 USDT):
1. buys GSS, pumps a large GSS balance into the GSS/USDT pair;
2. runs the **cross-pool `skim → sync → skim`** dance between the two pairs, minting ~**507,000 GSS** out of thin air into its wallet;
3. dumps into GSS/USDT for 54,883 USDT, repays 30,000 USDT → **+24,883.45 USDT** (~$24.9K).

**Loss: ~$24,883 (24,883.45 USDT).** Bug class: **fee-on-transfer/reflection token + PancakePair `skim()` reserve-vs-balance desynchronization**.

| Field | Value |
|---|---|
| Date | ~August 24, 2023 (fork block **31,108,558**) |
| Chain / block | BSC |
| Vulnerable contract | `GSS` `0x37e42B961AE37883BAc2fC29207A5F88eFa5db66` (v0.8.18, opt 1) |
| Victim pools | GSS/USDT `0x1ad2cB3C…75C0`, GSS/GSSDAO `0xB4F4cD1c…5C64` |
| Attacker | EOA `0x84f37f6c…329d` / contract `0x69ed5b59…ed5c` |
| Attack tx | `0x4f8cb9efb3cc9930bd38af5f5d34d15ce683111599a80df7ae50b003e746e336` |
| Loss | **+24,883.45 USDT** |
| Bug class | Cross-pool `skim()` surplus mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GSS_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GSS_exp" (rewrite)

Cross-pool `skim → sync → skim` mints ~507,000 GSS; dump for 54,883 USDT → **+24,883.45 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-GSS_exp` forks BSC at block **31,108,558**:

- PoC: DODO 30,000 USDT flash → ~507,000 GSS minted → 54,883 USDT → **+24,883.45 USDT** (tx `0x4f8cb9ef…e336`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/state-update`.
