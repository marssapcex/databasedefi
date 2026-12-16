# 2024-02 — DualPools (Venus/Compound fork): the `dLINK` market was empty — mint 2 wei of dLINK by depositing 2 wei of LINK, then **donate 11,500 LINK directly** to the market: `cash` = 11,500e18 over `totalSupply = 2` blows the exchange rate up, so 2 wei of dLINK becomes pool-sized collateral; borrow out 5 markets: 50.07 WBNB + 0.1716 BTCB + 3.99 ETH + 6,378.8 ADA + 911.6 BUSD (~$41,893)

**Incident summary:** DualPools is a Venus/Compound fork (`Dualpools` comptroller `0x5E5e28029eF37fC97ffb763C4aC1F532bbD4C7A2`). Each money-market token (`dLINK` `0x8fBCC81E5983d8347495468122c65E2Dc274eed9`, Solidity v0.5.16, opt 180) prices shares with `exchangeRate = (cash + totalBorrows − totalReserves) / totalSupply`, where `cash` is the **raw ERC20 balance of the market contract** (`getCashPrior`, consumed by `getExchangeCash()` → `exchangeRateStoredInternal()`). The `dLINK` market was **empty** (`LINK.balanceOf(dLINK) == 0`, `totalSupply == 0`).

Attack (BSC, fork at **36,145,771** (36,145,772 − 1), **Feb 2024**, tx `0x90f374ca33fbd5aaa0d01f5fcf5dee4c7af49a98dc56b47459d8b7ad52ef1e93`; attacker EOA `0x4645863205b47a0a3344684489e8c446a437d66c`, contract `0x38721b0d67dfdba1411bb277d95af3d53fa7200e`; Lunaray write-up):
1. **mints 2 wei** of dLINK by depositing 2 wei of LINK → `totalSupply = 2`;
2. **donates 11,500 LINK directly** via `transfer` (not `mint`) → `cash = 11,500e18` while `totalSupply` stays **2**;
3. the exchange rate explodes and the 2 wei of dLINK becomes enormous collateral;
4. borrows across **5 markets**: **50.07 WBNB, 0.1716 BTCB, 3.99 ETH, 6,378.8 ADA, 911.6 BUSD** — **$41,893.11** against worthless collateral.

**Loss: ~$41,893.** Bug class: **first-depositor/donation exchange-rate inflation in a Compound-fork lending market (collateral over-valuation → under-collateralized borrow + same-block redeem)**.

| Field | Value |
|---|---|
| Date | Feb 2024 (fork at **36,145,771**) |
| Chain / block | BSC |
| Vulnerable contract | DualPools `dLINK` `0x8fBCC81E5983d8347495468122c65E2Dc274eed9` (v0.5.16) |
| Victim protocol | `Dualpools` comptroller `0x5E5e2802…C7A2` |
| Attacker | EOA `0x46458632…d66c` / contract `0x38721b0d…200e` |
| Attack tx | `0x90f374ca33fbd5aaa0d01f5fcf5dee4c7af49a98dc56b47459d8b7ad52ef1e93` |
| Loss | **$41,893.11** |
| Bug class | 2-wei market + 11,500 LINK donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DualPools_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Lunaray)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DualPools_exp" (rewrite)

2 wei dLINK + 11,500 LINK donation → exchange rate inflated → borrow 5 markets → **$41,893.11**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-DualPools_exp` forks BSC at block **36,145,771**:

- PoC: 50.07 WBNB + 0.1716 BTCB + 3.99 ETH + 6,378.8 ADA + 911.6 BUSD = $41,893.11 (tx `0x90f374ca…1e93`).
- Registry notes: classes `vuln/arithmetic/rounding · vuln/arithmetic/precision-loss`.
