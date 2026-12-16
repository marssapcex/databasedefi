# 2026-10 — SetProtocol: Set Protocol — zero-fee actualizeFee ceils unitShares from 4927 to 4928 and over-redeems the base set

**Incident summary:** Set Protocol v1 prices a rebalancing set in units of its currentSet. unitShares is how many base-set wei back one naturalUnit (here 1e6) of rebalancing-set supply. Issuance and redemption both read the live value: On this token that stored value was 4927. actualizeFee() is documented as "anyone can call". It asks the fee calculator for a fee, mints fee tokens only when the fee is non-zero, then unconditionally sets The trace shows FeeActualization(..., profitFee: 0, streamingFee: 0) and IncentiveFeePaid(..., 0, 0, 4928) output.txt:191, output.txt:199. No fee tokens were minted. unitShares still moved 4927 → 4928 output.txt:361, output.txt:364. The attacker issues 37872.408793 rebalancing-set tokens at 4927, calls actualizeFee, and redeems the same quantity at 4928. Extra base set is exactly 37872408793000000000000 / 1e6 = 37872408793000000 wei (0.037872408793 base set). The base set's only component is WETH at 134217728 wei per naturalUnit, so the extra base set unwraps to 5.083148662083682304 WETH output.txt:341. Working capital is a Uniswap v4 take / settle of 25044.673458086302711

**Loss: 5.083148662083682304 WETH pulled out of the rebalancing set after repaying the flash loan output.txt:341. That is the protocol loss. The logged sweep is 5.083725683631735476 ETH output.txt:373 because the PoC create addr.** Bug class: **vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet (chain id 1) / exploit block 26,131,887, fork parent 26,131,886 / 6 October 2026, 07:36:47 UTC |
| Chain / block | Ethereum mainnet (chain id 1) / exploit block 26,131,887, fork parent 26,131,886 / 6 October 2026, 07:36:47 UTC |
| Vulnerable contract | RebalancingSetTokenV3 0x54e8371C1EC43e58fB53D4ef4eD463C17Ba8a6bE |
| Attacker | 0x506440728D84eB22809DC9464bC8189618A1c5B6. PoC sweeps to makeAddr("attacker") = 0x9dF0C6b0066D5317aA5b38B36850548DaCCa6B4e |
| Attacker contract | Real one-shot 0x016Feaaa25aB8325e233BC8A2C25055BEe0B2F6E. PoC deploys SetAttacker at 0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f output.txt:17 |
| Attack tx | 0xaca5f83ff3a206209f3d213c33d04e6febe345f6ad52ef476bd1c0ee1505ba65 |
| Loss | 5.083148662083682304 WETH pulled out of the rebalancing set after repaying the flash loan output.txt:341. That is the protocol loss. The logged sweep is 5.083725683631735476 ETH output.txt:373 because the PoC create address already held 577021548053172 wei at the fork block and sweep sends the whole balance. Headline ~5.08 ETH |
| Bug class | vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-SetProtocol_exp/SetProtocol_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-SetProtocol_exp" (rewrite)

Set Protocol v1 prices a rebalancing set in units of its currentSet. unitShares is how many base-set wei back one naturalUnit (here 1e6) of rebalancing-set supply. Issuance and redemption both read the live value: On this token that stored value was 4927. actualizeFee() is documented as "anyone can call". It asks the fee calculator for a fee, mints fee tokens only when the fee is non-zero, then unconditionally sets The trace shows FeeActualization(..., profitFee: 0, streamingFee: 0) and IncentiveFeePaid(..., 0, 0, 4928) output.txt:191, output.txt:199. No fee tokens were minted. unitShares still moved 4927 → 4928 output.txt:361, output.txt:364. The attacker issues 37872.408793 rebalancing-set tokens at 4927, calls actualizeFee, and redeems the same quantity at 4928. Extra base set is exactly 37872408793000000000000 / 1e6 = 37872408793000000 wei (0.037872408793 base set). The base set's only component is WETH at 134217728 wei per naturalUnit, so the extra base set unwraps to 5.083148662083682304 WETH output.txt:341. Working capital is a Uniswap v4 take / settle of 25044.673458086302711

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-SetProtocol_exp`: loss 5.083148662083682304 WETH pulled out of the rebalancing set after repaying the flash loan output.txt:341. That is the protocol loss. The logged sweep is 5.083725683631735476 ETH output.txt:373 because the PoC create address already held 577021548053172 wei at the fork block and sweep sends the whole balance. Headline ~5.08 ETH; date Ethereum mainnet (chain id 1) / exploit block 26,131,887, fork parent 26,131,886 / 6 October 2026, 07:36:47 UTC.
- Registry classes: `vuln/arithmetic/rounding-direction · vuln/logic/fee-calculation · vuln/logic/price-calculation`.
