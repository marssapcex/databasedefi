# 2023-10 — HopeLend (Aave V3 fork): shrink the WBTC reserve's aToken supply to **1 wei**, then 60 self-flash-loans multiply its `liquidityIndex` from 1e27 to **7.56e36** — at that index `rayDiv/rayMul` round-half-up lets deposit 7,560,000,001 wei and withdraw 11,340,000,000 wei (1.5×) burn the same 1 scaled share; phantomed collateral borrows every reserve: 252.47 ETH (~$825K)

**Incident summary:** HopeLend's `Pool` (impl `0xf1cd4193bbc1ad4a23e833170f49d60f3d35a621`, proxy `0x53FbcADa1201A465740F2d64eCdF6FAC425f9030`, Solidity v0.8.10, opt 200) forks Aave V3: a deposit's scaled balance is `amount.rayDiv(liquidityIndex)` and the index only grows. Two facts combine: (1) flash-loan premiums are distributed via `cumulateToLiquidityIndex` — `nextIndex = ((premium / totalLiquidity) + 1) × oldIndex` (ReserveLogic.sol:118-130) — so when `totalLiquidity = 1 wei` each premium **multiplies** the index; (2) at a gigantic index, `rayMul`/`rayDiv` **round-half-up** works in the attacker's favor. Shrinking the WBTC reserve's aToken `hEthWBTC` (`0x25126F207Db7dC427415eA640ce0187767403907`) total supply to **1 wei** and issuing 60 self flash loans drove the WBTC `liquidityIndex` to **7.56e36**. Then `mint` of `7,560,000,001` WBTC wei maps to `rayDiv(amount, 7.56e36) = 1` share, and a `withdraw` of `11,340,000,000` wei (1.5×) also burns only 1 share — each cycle extracts `3,779,999,999` wei (~37.8 WBTC) of other people's underlying for free.

Attack (Ethereum mainnet, fork at **18,377,041**, **18 October 2023**, tx `0x1a7ee0a7efc70ed7429edef069a1dd001fbff378748d91f17ab1876dc6d10392`; attacker EOA `0xA8Bbb3742f299B183190a9B079f1C0db8924145b`, contract `0xc74b72bbf904bac9fac880303922fc76a69f0bb4`; Aave-V3 fork, attacker paid a 264 ETH miner bribe):
1. index manipulation as above → phantom WBTC collateral;
2. borrows the **entire reserves** of every other HopeLend market (WETH, USDT, USDC, HOPE, stHOPE, WBTC);
3. swaps everything to ETH → **252.47 ETH net (~$825K)**.

**Loss: ~$825K (all hToken vault reserves).** Bug class: **liquidity-index inflation of a near-empty reserve + half-up rounding in `aToken.rayDiv`/`rayMul` → free mints/burns**.

| Field | Value |
|---|---|
| Date | October 18, 2023 (fork at **18,377,041**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | HopeLend `Pool` impl `0xf1cd4193…a621`, proxy `0x53FbcADa…9030` (v0.8.10, opt 200) |
| Victim vault | `hEthWBTC` `0x25126F207Db7dC427415eA640ce0187767403907` |
| Attacker | EOA `0xA8Bbb374…145b` / contract `0xc74b72bb…0bb4` |
| Attack tx | `0x1a7ee0a7efc70ed7429edef069a1dd001fbff378748d91f17ab1876dc6d10392` |
| Loss | **+252.47 ETH (~$825K)** |
| Bug class | Liquidity-index inflation + rounding |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Hopelend_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Hopelend_exp" (rewrite)

1-wei reserve → 60 flash loans → index 7.56e36 → mint 7.56e9 wei for 1 share, withdraw 11.34e9 for 1 share → borrow all reserves → **252.47 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-Hopelend_exp` forks Ethereum at block **18,377,041**:

- PoC: index 1e27 → 7.56e36; net attacker ETH **252.47** (tx `0x1a7ee0a7…0392`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/logic/price-calculation · vuln/oracle/price-manipulation`.
