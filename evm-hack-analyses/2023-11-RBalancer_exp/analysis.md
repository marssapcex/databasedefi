# 2023-11 — StakeStone `StoneVault`: `instantWithdraw` prices shares at `min(roundPrice, sharePrice)` but then **credits the caller with whatever ETH the strategies actually return** — deposit 8,600 ETH (8,582.16 STONE, ~93% of supply), permissionless `rollToNextRound()`, `instantWithdraw`: priced 8,579.78 ETH, strategies return 8,617.07 ETH → +17.07 ETH realization surplus

**Incident summary:** **`StoneVault`** (`0xA62F9C5af106FeEE069F38dE51098D9d81B90572`, Solidity v0.8.21, opt 10) is StakeStone's ETH LST vault (`STONE` `0x7122985656e38BDC0302Db86685bb972b145bD3c`, Minter `0xEc306E46…3B17`): `deposit()` mints `STONE` at `mintAmount = amount * 1e18 / sharePrice` (lines 135-173), and **permissionless** `rollToNextRound()` rebalances idle ETH into strategies (Lido stETH, Frax sfrxETH, RocketPool rETH, a Balancer rETH/WETH MetaStablePool LP) and recomputes the share price (345-392). `instantWithdraw` prices redemptions at `min(roundPrice, currentSharePrice)` — but it does **not** pay that priced amount: it forwards it as a request to `StrategyController.forceWithdraw(...)` and then **credits the user with whatever ETH the strategies actually return** (lines 309-330). Unwinding the strategies realizes more ETH than the book share price (LST accrued yield, Balancer LP `exitPool` returns more than `getRate()`-implied book value) — that **realization surplus** belongs to all STONE holders, but `instantWithdraw` hands **100%** of it to the single caller.

Attack (Ethereum, fork at **18,523,440**, **7 November 2023**, tx `0xbf5b2d22fa88965ddfc6e6d685fc7cfc683340c49e126386759ed9e4027b1415`; attacker EOA `0x9abe851bcc4fd1986c3d1ef8978fad86a26a0c57`, contract `0x9c52c485edd3d22847a1614b8988fbf520b33047`):
1. **deposits 8,600 ETH** in the same block → **8,582.16 STONE** (~93% of supply);
2. calls `rollToNextRound()` → invests the fresh 8,600 ETH into strategies;
3. `instantWithdraw(0, 8, 8,582.16 STONE)`: priced **8,579.78 ETH**, strategies return **8,617.07 ETH**, attacker paid the full amount;
4. net **+17.07 ETH (~$30K)** — the realization surplus of the whole vault (+37.29 gross handed over).

**Loss: ~$30K (~17.07 ETH).** Bug class: **accounting mismatch — `instantWithdraw` credits the actual strategy-realized ETH instead of the share-price-fair ETH; same-block deposit → `rollToNextRound` → `instantWithdraw` captures the realization surplus**.

| Field | Value |
|---|---|
| Date | Nov 7, 2023 (fork at **18,523,440**) |
| Chain / block | Ethereum |
| Vulnerable contract | `StoneVault` `0xA62F9C5af106FeEE069F38dE51098D9d81B90572` (v0.8.21, opt 10) |
| STONE token | `0x7122985656e38BDC0302Db86685bb972b145bD3C` |
| Attacker | EOA `0x9abe851b…0c57` / contract `0x9c52c485…3047` |
| Attack tx | `0xbf5b2d22fa88965ddfc6e6d685fc7cfc683340c49e126386759ed9e4027b1415` |
| Loss | **+17.07 ETH (~$30K)** |
| Bug class | `instantWithdraw` realization surplus |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RBalancer_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RBalancer_exp" (rewrite)

8,600 ETH deposit → rollToNextRound → instantWithdraw paid 8,617.07 vs 8,579.78 priced → **+17.07 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-RBalancer_exp` forks Ethereum at block **18,523,440**:

- PoC: surplus +37.29 handed; net **+17.073 ETH** (tx `0xbf5b2d22…1415`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/price-calculation`.
