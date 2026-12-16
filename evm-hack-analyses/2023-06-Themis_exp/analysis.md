# 2023-06 — Themis Protocol: the wstETH/WETH gauge BPT oracle computes `(wstETH_reserve·px + WETH_reserve·px) / totalSupply()` from **live `getPoolTokens()` spot reserves** — flash 39,725 WETH → 2,423 wstETH crushes the wstETH reserve to 0.238 and inflates BPT 1,911 → 14,688 (7.69×); borrow 317.62 WETH: ~$370K

**Incident summary:** **Themis Protocol** (Aave V3 fork on Arbitrum; markets `0x75F805e2fB248462e7817F0230B36E9Fae0280Fc` and `0x2132d49157D6148dEe8753f059fAd1C1b09C477c`) accepted the **Balancer wstETH/WETH gauge LP token** (`0x8F0B53F3BA19Ee31C0A73a6F6D84106340fadf5f`, pool `0x36bf227d6BaC96e2aB1EbB5492ECec69C691943f`) as collateral and valued it via oracle **`0x17df2B52f5D756420846c78c69F4fE4fF10e57A4`**, whose `latestAnswer()` computes `BPT_price = (wstETH_reserve · wstETH_USD + WETH_reserve · WETH_USD) / pool.totalSupply()` reading **`Vault.getPoolTokens()` live spot reserves** every call — flash-loan-manipulable. (Aave V3 fork v0.8.10; Balancer MetaStablePool v0.7.1; gauge Vyper 0.3.3.)

Attack (Arbitrum One, block **105,524,523**, 27 June 2023, tx `0xff368294ccb3cd6e7e263526b5c820b22dea2b2fd8617119ba5c3ab8417403d8`; attacker EOA `0xdb73eb484e7dea3785520d750eabef50a9b9ab33`, contracts `0x05a1b877…4fca`, `0x33f3fb58…3f25`; Aave V3 WETH flash loan nested inside two Uniswap V3 flash loans):
1. deposits **54.665 BPT** (via the gauge-staking proxy `0xdE85D18A…`) as collateral while the honest BPT price is **$1,910.997**;
2. **swaps 39,725 WETH → 2,423 wstETH** through the same Balancer pool, draining the wstETH reserve from 2,423.24 → **0.238** and inflating WETH to 42,520.95 — the oracle's spot sum jumps BPT to **$14,688 (7.69×)**;
3. **borrows 317.62 WETH** against the overvalued collateral;
4. swaps the 2,423 wstETH back to ~39,725 WETH, repays flash loans;
5. a parallel leg supplies 220 WETH to the first Themis market and drains its DAI/USDC/USDT/ARB/WBTC reserves; combined **94.32 WETH + 130,471.92 USDC + 58,824.33 USDT (~$370K)**.

**Loss: ~$370K.** Bug class: **oracle manipulation — LP-token (BPT) price derived from instantaneous, flash-loan-manipulable pool reserves**.

| Field | Value |
|---|---|
| Date | June 27, 2023 (fork block **105,524,523**) |
| Chain / block | Arbitrum One |
| Vulnerable contract | Themis markets `0x75F805e2…80Fc`, `0x2132d491…477c` (Aave V3 fork) |
| Root component | BPT oracle `0x17df2B52f5D756420846c78c69F4fE4fF10e57A4` |
| Collateral asset | Balancer wstETH/WETH gauge `0x8F0B53F3…df5f`, pool `0x36bf227d6BaC96e2aB1EbB5492ECec69C691943f` |
| Attacker | EOA `0xdb73eb48…ab33`; contracts `0x05a1b877…4fca`, `0x33f3fb58…3f25` |
| Attack tx | `0xff368294ccb3cd6e7e263526b5c820b22dea2b2fd8617119ba5c3ab8417403d8` |
| Loss | **~$370K** |
| Bug class | BPT oracle from live spot reserves |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Themis_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Themis_exp" (rewrite)

BPT oracle = reserve-weighted sum / totalSupply. Swap 39,725 WETH → 2,423 wstETH → wstETH reserve 0.238 → BPT $14,688 (7.69×) → borrow 317.62 WETH; parallel drain ≈$370K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Themis_exp` forks Arbitrum at block **105,524,523**:

- PoC: flash loans → deposit 54.665 BPT → manipulate → BPT 191,099,705,466 ($1,910.997 → $14,688) → borrow 317.62 WETH → **~$370K** (tx `0xff368294…03d8`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/oracle/missing-circuit-breaker · vuln/governance/flash-loan-attack`.
