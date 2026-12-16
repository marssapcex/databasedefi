# 2023-06 — Sturdy Finance: `SturdyOracle` prices the `B-stETH-STABLE` BPT via Balancer `getRate()` → live `getPoolTokens()` reserves — re-enter during `exitPool`'s ETH callback while reserves are stale/inflated (BPT 1.0347 → 3.008 ETH, ~2.9×), release the `steCRV` collateral, then self-liquidate: +217.70 WETH in PoC (~$800K live)

**Incident summary:** **Sturdy Finance** (Aave-v2 fork, lending pool proxy `0x9f72DC67ceC672bB99e3d02CbEA0a21536a2b657`, impl `0x46bea99d977f269399fb3a4637077bb35f075516`, oracle `0xe5d78eB340627B8D5bcFf63590Ebec1EF9118C89`, Solidity v0.8.10, optimizer 200) accepts Balancer/Curve LP tokens as collateral. It prices the `cB-stETH-STABLE` aToken (`0x10aA9eea35A3102Cc47d4d93Bc0BA9aE45557746`) through a Chainlink-shaped source **`0x232a8829570058a693D1D9C4f4F8d52C9691F5ea`** whose `latestAnswer()` derives the BPT price from the **live** pool reserves via `B_STETH_STABLE.getRate()` → `Balancer.getPoolTokens()` on the MetaStablePool `0x32296969Ef14EB0c6d29669C550D4a0449130230`. Balancer V2 Vault's read-only reentrancy: during `exitPool` the Vault sends ETH **before** updating the pool's cached invariant/accounting, so a receiving contract can re-enter *view* functions and see **inflated mid-transaction reserves**.

Attack (Ethereum mainnet, fork at block **17,460,609**, 12 June 2023, tx `0xeb87ebc0a18aca7d2a9ffcabf61aa69c9e8d3c6efade9e2303f8857717fb9eb7`; attacker EOA `0x1e8419e724d51e87f78e222d935fbbdeb631a08b`, contract `0x0b09c86260c12294e3b967f0d523b4b2bcdfbeab`; Aave V3 flash 50,000 wstETH + 60,000 WETH):
1. mints a huge `B-stETH-STABLE` LP position and a small `steCRV`, deposits a sliver of each into Sturdy, borrows **513 WETH**;
2. calls `Balancer.exitPool` to redeem the big BPT — inside the ETH-receive callback, while reserves are stale, Sturdy's oracle reports BPT collateral at **3.0080 ETH** instead of **1.0347 ETH** (~2.9×; callback range `[76,534, 86,159]`);
3. calls `setUserUseReserveAsCollateral(steCRV, false)` to **release its `steCRV` collateral** while over-collateralized;
4. reentrancy ends → price snaps back → position under water (health factor **0.4374**) → **self-liquidates**: repays 236.70 WETH of debt to seize 233.35 BPT (~226 ETH) while already holding the freed steCRV;
5. net **+217.70 WETH** in this pass; ≈**442 ETH / ~$800K** across the live multi-iteration attack.

**Loss: ~$800K (PoC: +217.70 WETH).** Bug class: **read-only reentrancy → manipulable LP-token (BPT) oracle price → unfair collateral/liquidation accounting**.

| Field | Value |
|---|---|
| Date | June 12, 2023 (fork at block **17,460,609**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SturdyOracle` `0xe5d78eB340627B8D5bcFf63590Ebec1EF9118C89`; lending impl `0x46bea99d…5516` |
| Lending pool | `0x9f72DC67ceC672bB99e3d02CbEA0a21536a2b657` |
| Collateral/oracle | `cB-stETH-STABLE` `0x10aA9eea…7746`; BPT oracle `0x232a8829…F5ea` |
| Manipulated pool | Balancer `B-stETH-STABLE` `0x32296969Ef14EB0c6d29669C550D4a0449130230` |
| Attacker | EOA `0x1e8419e7…a08b` / contract `0x0b09c862…beab` |
| Attack tx | `0xeb87ebc0a18aca7d2a9ffcabf61aa69c9e8d3c6efade9e2303f8857717fb9eb7` |
| Loss | **~$800K (PoC +217.70 WETH)** |
| Bug class | Balancer read-only reentrancy inflates BPT collateral |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Sturdy_exp* reproduction, 2023-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Sturdy_exp" (rewrite)

BPT oracle reads live Balancer reserves. Exit-pool ETH callback re-enters Sturdy's oracle at 3.008 ETH/BPT (true 1.0347) → release steCRV collateral → self-liquidate → **+217.70 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-06-Sturdy_exp` forks Ethereum at block **17,460,609**:

- PoC: Aave V3 50k wstETH + 60k WETH → deposit BPT → exitPool callback → over-value → self-liquidate → **217.702947457148592295 WETH** (tx `0xeb87ebc0…9eb7`).
- Registry notes: classes `vuln/reentrancy/read-only · vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/logic/liquidation-logic`.
