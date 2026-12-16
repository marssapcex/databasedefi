# 2024-05 — Sonne Finance (Optimism): a **never-seeded new market** (`soVELO`, `totalSupply == 0`, `cash == 0`) can be executed by anyone (timelock `EXECUTOR_ROLE` is `address(0)`); mint 2 cToken wei, **donate** 35.47M VELO directly to spike the exchange rate to ≈1.77e43, borrow 768,947 USDC as collateral, then `redeemUnderlying(donation − 1)` **rounds down to 1** cToken burned — keep the USDC: +724,290 USDC

**Incident summary:** Sonne Finance is a CompoundV2 fork on Optimism/Base. Each market prices its cToken as `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply` (contracts_CToken.sol:382-408) with `cash = underlying.balanceOf(market)` (contracts_CErc20.sol:147-150). Sonne governance queued a routine proposal to list a brand-new VELO market (**`soVELO`** `0xe3b81318B1b6776F0877c3770AfDdFf97b9f5fE5`, `CErc20Immutable`); the market was added but **never seeded** — at the exploit block `totalSupply == 0` and `cash == 0`. The OpenZeppelin `TimelockController` (`0x37fF10…`) grants `EXECUTOR_ROLE` to `address(0)`: open to anyone, so the attacker executes the already-queued, delay-elapsed proposal themselves and in the same transaction mounts the classic empty-market donation inflation. (Comptroller behind `Unitroller` `0x60CF091cD3f50420d50fD7f707414d0DF4751C58`; drained funds from `soUSDC` `0xEC8FEa79026FfEd168cCf5C627c7f486D77b765F`; flash liquidity via Velodrome V2 vAMM-USDC/VELO `0x8134A2fDC127549480865fB8E5A9E8A8a95a54c5`.)

Attack (Optimism, **May 2024**, PoC Solidity ^0.8.10, Sonne's CompoundV2 fork):
1. executes the timelock proposal listing soVELO;
2. **mints a tiny amount**: with `initialExchangeRateMantissa = 2e26`, `mint(400000001)` produced exactly **2 cToken wei**;
3. **donates ~35.47M VELO directly** to the market (plain ERC20 `transfer`, not `mint`), spiking `cash` and the exchange rate to ≈**1.77e43**;
4. **borrows 768,947 USDC** out of `soUSDC` against the grotesquely overvalued 2-wei collateral;
5. **`redeemUnderlying(donation − 1)`** computes `redeemTokens = redeemAmountIn / exchangeRate`, **rounding down to 1** cToken burned (contracts_CToken.sol:639) — recovering ~all donated VELO while leaving 1 cToken wei that keeps the borrow nominally collateralized;
6. net **+724,290.357329 USDC** in this tx; ~**$20M total** across the campaign.

**Loss: ~$724,290 here; ~$20M total.** Bug class: **first-depositor / empty-market exchange-rate inflation via underlying donation + redeem rounding-down**.

| Field | Value |
|---|---|
| Date | May 2024 |
| Chain / block | Optimism |
| Vulnerable contract | `CErc20Immutable` (soVELO) `0xe3b81318B1b6776F0877c3770AfDdFf97b9f5fE5` |
| Victim | `soUSDC` `0xEC8FEa79026FfEd168cCf5C627c7f486D77b765F` |
| Compiler | Solidity 0.8.10 |
| Attack tx | (see registry) |
| Loss | **+724,290 USDC** |
| Bug class | Donation exchange-rate inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Sonne_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Sonne_exp" (rewrite)

Execute listing → mint 2 wei cToken → donate 35.47M VELO → rate 1.77e43 → borrow USDC → redeemUnderlying rounds to 1.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-Sonne_exp` forks Optimism at the attack block:

- PoC: 2 cToken wei; exchange rate ≈1.77e43; net **+724,290.357329 USDC**.
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
