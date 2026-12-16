# 2023-07 — Arcadia Finance: `doActionWithLeverage()` hands the vault's collateral + borrowed funds to an attacker-chosen action handler and only health-checks at the end — inside the handler's `MultiCall`, sweep the tokens, **self-liquidate** the now-empty vault (`getLiquidationValue() == 0`), and the final `trustedCreditor == address(this)` check passes because the account was *closed*: ~$334K recovered (~$455K live)

**Incident summary:** Arcadia's **`Vault`** (`0x3Ae354d7E49039CcD582f1F3c9e65034fFd17baD`, Solidity `^0.8.13`) is an on-chain margin account; the **`LendingPool`** (`darcWETH` `0xD417c28aF20884088F600e724441a3baB38b22cc`, `darcUSDC` `0x9aa024D3fd962701ED17F76c17CaB22d3dc9D92d`) is its trusted creditor. In `doActionWithLeverage()` (LendingPool.sol 528-547 / Vault.sol 529-555) the pool mints debt, ships the borrowed funds + the vault's collateral to an attacker-specified `actionHandler`, and **re-checks vault health only after the handler returns**. While the funds sit inside the `ActionMultiCall` handler, the attacker's handler call:
1. **sweeps every token out** of the handler to the attacker's own contract;
2. **re-enters the LendingPool and liquidates the very vault that is mid-action** (MultiCall.sol 43-50 → helper `rekt()`).

The vault is now empty, so `getLiquidationValue()` returns **0**, trivially satisfying `liquidateVault`'s health check `getLiquidationValue() < openDebt + fixedLiquidationCost` (Vault.sol:481). Liquidation closes the margin account and burns the debt token; when control returns to `doActionWithLeverage`, the final gate `require(trustedCreditor == address(this) ...)` passes because the account was *closed* during liquidation (`trustedCreditor` is now `address(0)`).

Attack (Optimism, block **106,676,494**, 10 July 2023, tx `0xca7c1a0fde444e1a68a8c2b8ae3fb76ec384d1f7ae9a50d26f8bfdd37c7a0afe`; attacker EOA `0xd3641c912a6a4c30338787e3c464420b561a9467`; contract `0x01a4d9089c243ccaebe40aa224ad0cab573b83c6`; Aave V3 flash): repeats per pool (WETH then USDC), keeping both the borrowed funds and the deposited collateral while the debt is annihilated: **148.22 WETH + 59,527 USDC (≈$334,135)** recovered at this fork block; the live incident totalled **≈$455K** across all Arcadia Optimism pools.

**Loss: ~$334K recovered at this block; ≈$455K live.** Bug class: **cross-contract reentrancy via attacker-supplied action handler → self-liquidation that erases debt while collateral is already off-vault**.

| Field | Value |
|---|---|
| Date | July 10, 2023 (fork block **106,676,494**) |
| Chain / block | Optimism |
| Vulnerable contract | Arcadia `Vault` `0x3Ae354d7E49039CcD582f1F3c9e65034fFd17baD` (`^0.8.13`) |
| Victim pools | `darcWETH` `0xD417c28a…b22cc`; `darcUSDC` `0x9aa024D3…9D92d` |
| Attacker | EOA `0xd3641c91…9467` / contract `0x01a4d908…83c6` |
| Attack tx | `0xca7c1a0fde444e1a68a8c2b8ae3fb76ec384d1f7ae9a50d26f8bfdd37c7a0afe` |
| Loss | **≈$334K (148.22 WETH + 59,527 USDC); ≈$455K live** |
| Bug class | Reentrant self-liquidation via action handler |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ArcadiaFi_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ArcadiaFi_exp" (rewrite)

Leveraged action hands collateral + borrowings to handler; handler `rekt()` sweeps and reenters `liquidateVault` on the empty vault (value 0) → account closed, debt burned → final health check passes via `trustedCreditor == address(0)`. **148.22 WETH + 59,527 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-ArcadiaFi_exp` forks Optimism at block **106,676,494**:

- PoC: Aave V3 flash → handler sweeps + self-liquidate WETH pool then USDC pool → **≈$334,135** (tx `0xca7c1a0f…0afe`).
- Registry notes: classes `vuln/reentrancy/cross-contract · vuln/logic/incorrect-order-of-operations`.
