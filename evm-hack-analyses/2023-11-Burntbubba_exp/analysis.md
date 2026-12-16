# 2023-11 — Burntbubba (FarmingLPToken): shares are minted as the **SUSHI value of the deposited LP** quoted via `getAmountsOut` along a **caller-supplied path** (only first/last hops validated) — route through rigged attacker-created pools and ~2 USDC of LP is valued at 132,924 SUSHI → 132,925.9 fLP, redeem pro-rata: 1,597.51 USDC + 0.6549 WETH

**Incident summary:** **`FarmingLPToken`** (`0xa44e79a2c9a8965e7A6FA77BF0ca8FAF50e6C73E`, Solidity v0.8.17, opt 200, minimal-proxy clone from `FarmingLPTokenFactory` `0xEE083E0F0f5dE2ff34662F1ef6f76d897d5047EF`) is an ERC-4626-flavoured wrapper that farms a SushiSwap LP token (here USDC/WETH `0x397FF1542f962076d0BFE58eA045FfA2d347ACa0`) in MasterChef and mints "fLP" shares equal to the **SUSHI-denominated value of the deposited LP**, computed at deposit by quoting the LP's two underlying amounts through **caller-supplied swap paths** using `UniswapV2Router.getAmountsOut(...)` (FarmingLPToken.sol:213-223). `getAmountsOut` is an instantaneous spot price, and the caller fully controls `path0`/`path1` (only first/last hops are validated) — so the attacker routes valuation through brand-new pools they seeded with rigged ratios. ~2 USDC worth of LP is valued at **132,924 SUSHI**, minting **132,925.9 fLP** for a deposit whose real LP is worth ~20,144 USDC-LP units; the over-minted shares then redeem pro-rata against the real pooled LP.

Attack (Ethereum mainnet, block **18,680,254**, November 2023, tx `0x2b6d0af0dc513a15e325703405739057f9de6ef3f99934b957653b8a3fade4c6`; attacker EOA `0x9d44f1a37044500064111010632a8a59003701c8`; attack contract `0x4Bc691601B50B3e107B89d5EA172B40a9dbC6251`): stacked flash loans (Balancer 800 USDC + 0.5 WETH; SushiSwap BentoBox 400,000 SUSHI) as working capital to build the rigged pools and pay the fee; deposit → inflated fLP → redeem → **+1,597.51 USDC + 0.6549 WETH (~$3K)**.

**Loss: ~$3K (1,597.51 USDC + 0.6549 WETH).** Bug class: **price-manipulation of vault-share minting — value derived from manipulable AMM spot price (`getAmountsOut`) through attacker-created routing pools**.

| Field | Value |
|---|---|
| Date | Nov 2023 (block **18,680,254**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FarmingLPToken` `0xa44e79a2c9a8965e7A6FA77BF0ca8FAF50e6C73E` (v0.8.17, opt 200) |
| Factory | `FarmingLPTokenFactory` `0xEE083E0F0f5dE2ff34662F1ef6f76d897d5047EF` |
| Underlying / victim pool | SushiSwap USDC/WETH `0x397FF154…ACa0` |
| Attacker | EOA `0x9d44f1a3…01c8` / contract `0x4Bc69160…6251` |
| Attack tx | `0x2b6d0af0dc513a15e325703405739057f9de6ef3f99934b957653b8a3fade4c6` |
| Loss | **1,597.51 USDC + 0.6549 WETH (~$3K)** |
| Bug class | Rigged path `getAmountsOut` share mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Burntbubba_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Burntbubba_exp" (rewrite)

Caller-supplied path through rigged pools → 132,924 SUSHI valuation → 132,925.9 fLP → redeem → **1,597.51 USDC + 0.6549 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-Burntbubba_exp` forks Ethereum at block **18,680,254**:

- PoC: ~2 USDC LP valued 132,924 SUSHI; net **1,597.51 USDC + 0.6549 WETH** (tx `0x2b6d0af0…e4c6`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
