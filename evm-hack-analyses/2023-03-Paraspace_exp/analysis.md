# 2023-03 — ParaSpace: `cAPE` (an ERC-4626 over an ApeCoin-staking position) is valued live via `getPooledApeByShares`, so freshly staked APE instantly inflates collateral — 8 slaves supply wstETH, borrow cAPE, re-supply it as collateral, pump the APE price, and leave 44,952.82 wstETH debt (2,906.39 WETH + 45,459.28 pcAPE extracted)

**Incident summary:** **ParaSpace** (`ParaProxy` EIP-2535 diamond `0x638a98BBB92a7582d07C52ff407D49664DC8b3Ee`, Solidity v0.8.10, optimizer 4,000 runs) is an Aave-style NFT/ERC20 money market. It treats **`cAPE`** (`0xC5c9fB6223A989208Df27dCEE33fC59ff5c26fFF`) — an ERC-4626-style wrapper over an **ApeCoin-Staking position** — as priceable collateral, and its `getPooledApeByShares` valuation reads the *live* `_Apecoin__Staking` position, so **any ApeCoin freshly staked on behalf of `cAPE` is immediately credited as collateral before the health factor can re-equilibrate**. There is no withdraw/borrow timelock separating supply from borrow in the same block.

Attack (Ethereum mainnet, block **16,845,558**, 17 Mar 2023, tx `0xe3f0d14cfb6076cabdc9057001c3fafe28767a192e88005bc37bd7d385a1116a`; Aave V3 `Pool` `0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2` flash loan **47,352.82 wstETH**, premium 23.676 wstETH; PoC `ContractTest` `0x7FA9385b…1496`):
1. in one `executeOperation` callback spins up **8 helper `Slave` contracts**; each supplies a slice of the flash-loaned wstETH to ParaSpace on behalf of the attacker, then borrows **cAPE** on its own account and forwards it back (6 slaves borrow 1,840 cAPE, the 7th 1,120, the 8th only supplies) — ~**12,160 cAPE**;
2. **supplies that borrowed cAPE back into ParaSpace as its own collateral**, instantly priced via the live ApeCoin-staking position;
3. swaps 1,400 wstETH → 1,334.45 WETH → 492.21 APE, withdraws the cAPE principal (1,839.99 APE), and stakes it to **pump the cAPE price further**;
4. borrows against the inflated collateral and walks away with **~2,906.39 WETH** + **~45,459.28 pcAPE**, leaving **44,952.82 wstETH** of outstanding variable debt.

**Loss: part of the Mar-2023 ParaSpace incident — extracted ~2,906.39 WETH + ~45,459.28 pcAPE against 44,952.82 wstETH of bad debt; the fix added a withdraw/borrow timelock (PR #368).** Bug class: **staked-ApeCoin collateral valuation flaw + absence of a withdraw/borrow timelock, enabling same-transaction `supply` → `borrow` against inflated collateral**.

| Field | Value |
|---|---|
| Date | March 17, 2023 (block **16,845,558**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ParaProxy` `0x638a98BBB92a7582d07C52ff407D49664DC8b3Ee` (v0.8.10, opt 4,000) with `cAPE` `0xC5c9fB6223A989208Df27dCEE33fC59ff5c26fFF` |
| Victim pool | ParaSpace Pool reserves (wstETH/USDC/WETH/cAPE) |
| Flash source | Aave V3 Pool `0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2` (47,352.82 wstETH) |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` + 8 `Slave` helpers |
| Attack tx | `0xe3f0d14cfb6076cabdc9057001c3fafe28767a192e88005bc37bd7d385a1116a` |
| Loss | **~2,906.39 WETH + 45,459.28 pcAPE; 44,952.82 wstETH bad debt** |
| Bug class | ApeCoin-staking collateral mis-accounting + no withdraw/borrow timelock |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *paraspace_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "paraspace_exp" (rewrite)

`cAPE` is valued by `getPooledApeByShares`, reading the live ApeCoin-staking position; freshly staked APE is instantly collateral. 47,352.82 wstETH flash-loaned from Aave V3; 8 slaves supply wstETH and borrow ~12,160 cAPE; the attacker re-supplies cAPE as collateral, pumps its price by staking 492.21 APE (from 1,400 wstETH → 1,334.45 WETH → APE), and borrows **2,906.39 WETH + 45,459.28 pcAPE** against **44,952.82 wstETH** of debt. Fix: withdraw/borrow timelock (PR #368).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-paraspace_exp` forks Ethereum at block **16,845,558** (the companion `2023-03-Paraspace_exp_2` entry is the same incident/variant: ApeCoin staking supply/borrow reentrancy, tx `0xe3f0d14c…`):

- PoC: Aave V3 47,352.82 wstETH → 8 slaves → ~12,160 cAPE → re-supply cAPE ≠ pump → **~2,906.39 WETH + 45,459.28 pcAPE**, 44,952.82 wstETH debt.
- Registry notes: Solidity v0.8.10 opt 4,000; classes `vuln/logic/incorrect-state-transition · vuln/logic/price-calculation`.
