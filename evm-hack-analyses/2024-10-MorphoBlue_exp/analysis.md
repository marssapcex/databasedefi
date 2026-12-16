# 2024-10 — Morpho Blue PAXG/USDC market (ETH): the market's `MorphoChainlinkOracleV2` bakes **wrong token decimals** (PAXG 18 / USDC 6 reversed) into its immutable `SCALE_FACTOR` — 10^36 instead of 10^24, **1e12 too large** — so `price()` reports PAXG at ≈2.6648e39 instead of ≈2.6648e27: flash 0.13258 PAXG, supply, borrow 230,002 USDC: 229,644.22 USDC

**Incident summary:** **Morpho Blue** (`0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb`) is a permissionless lending primitive: anyone creates an isolated market `(loanToken, collateralToken, oracle, irm, lltv)` and the core trusts the creator's oracle, checking only `maxBorrow = collateral · price() / 1e36`, `borrowed ≤ maxBorrow · LLTV`. A new market `0x8eaf7b29f02ba8d8c1d7aeb587403dcb16e2e943e4e2f5f94b0963c2386406c9` (loan = USDC, collateral = PAXG, LLTV 91.5%) was created with a **`MorphoChainlinkOracleV2`** (`0xDd1778F71a4a1C6A0eFebd8AE9f8848634CE1101`, Solidity v0.8.21, optimizer 999999) whose immutable `SCALE_FACTOR` was computed in the constructor from **wrong decimal inputs**: PAXG has **18** decimals and USDC **6**, but the oracle was deployed as if reversed (`baseTokenDecimals = 6`, `quoteTokenDecimals = 18`). Because the decimals sit in the exponent (MorphoChainlinkOracleV2.sol:134-138), the resulting `SCALE_FACTOR` is **10^36 instead of 10^24 — 1e12× too large**: `price()` reports PAXG at ≈**2.6648e39** where Morpho expects ≈2.6648e27, so 1 PAXG of collateral appears worth **a trillion times** its true value. The feeds themselves (PAXG/USD `0x7C4561…Ac0c`, USDC/USD `0xC57744…488D`, Pyth aggregators) report correct prices — no reentrancy, no feed manipulation; static misconfiguration.

Attack (Ethereum mainnet, block **20,956,051**, **Oct 13, 2024**, tx `0x256979ae169abb7fbbbbc14188742f4b9debf48b48ad5b5207cadcc99ccb493b`; attacker EOA `0x02DBE46169fDf6555F2A125eEe3dce49703b13f5`, helper/attack contract Morpho `EthereumBundlerV2` `0x4095F064B8d3c3548A3bebfd0Bbfd04750E30077`):
1. flash-loans **0.13258 PAXG** (≈$353) from the Uni-V2 PAXG/WETH pair;
2. supplies it as collateral and borrows **230,002 USDC** through the bundler (the inflated oracle would allow ≈$323 trillion; the borrow is capped only by the USDC liquidity in the market);
3. swaps a tiny slice of USDC back to PAXG to repay the flash loan + fee;
4. keeps **229,644.222182 USDC (~$230K)**, leaving an unrecoverable under-collateralized debt.

**Loss: 229,644.22 USDC (~$230K).** Bug class: **oracle misconfiguration — wrong token-decimal parameters bake a 1e12-too-large `SCALE_FACTOR`, over-pricing collateral by a trillion**.

| Field | Value |
|---|---|
| Date | Oct 13, 2024 (block **20,956,051**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `MorphoChainlinkOracleV2` `0xDd1778F71a4a1C6A0eFebd8AE9f8848634CE1101` (v0.8.21) |
| Lending core | Morpho Blue `0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb` |
| Market id | `0x8eaf7b29…06c9` (PAXG/USDC, LLTV 91.5%) |
| Helper | `EthereumBundlerV2` `0x4095F064…0077` |
| Attacker EOA | `0x02DBE461…13f5` |
| Attack tx | `0x256979ae169abb7fbbbbc14188742f4b9debf48b48ad5b5207cadcc99ccb493b` |
| Loss | **+229,644.22 USDC** |
| Bug class | 1e12 decimal-scale oracle error |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MorphoBlue_exp* reproduction, 2024-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MorphoBlue_exp" (rewrite)

Wrong decimals in `MorphoChainlinkOracleV2` → 1e12 price inflation → 0.13 PAXG collateral borrows 230K USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-10-MorphoBlue_exp` forks Ethereum at block **20,956,051**:

- PoC: 0.13258 PAXG → 230,002 USDC borrowed; **+229,644.222182 USDC** (tx `0x256979ae…493b`).
- Registry notes: classes `vuln/arithmetic/decimal-mismatch · vuln/oracle/wrong-feed`.
