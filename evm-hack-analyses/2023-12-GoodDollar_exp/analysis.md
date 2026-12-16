# 2023-12 — GoodDollar: `GoodFundManager.collectInterest(address[] _stakingContracts, bool)` loops over a **caller-supplied array with no whitelist check** and calls `collectUBIInterest(reserve)` on each — pass your own contract as a "staking contract" and **reenter the Bancor bonding curve** between the buy and the `mintUBI()` re-pricing: buy G$ cheap at the stale curve, sell after repricing → 625,140 DAI + 10.21B G$

**Incident summary:** GoodDollar (G$) is a UBI token on a **Bancor bonding curve** held by `GoodReserveCDai` (`0xa150a825d425B36329D8294eeF8bD0fE68f8F6E0`) + `GoodMarketMaker` (`0xDAC6A0c973Ba7cF3526dE456aFfA43AB421f659F`). The keeper **`GoodFundManager.collectInterest(address[] _stakingContracts, bool _forceAndWaiverRewards)`** (impl `0x4A37A8D7cdb43D89b4DBD7ecFAEaF9bD39E24929`, proxy `0x0c6C80D2061afA35E160F3799411d83BDEEA0a5A`, Solidity v0.8.16, opt 1) loops over a **caller-supplied** array and calls `collectUBIInterest(reserve)` on each (GoodFundManager.sol:241-248) — and **never checks that those addresses are registered staking contracts**, unlike sibling `mintReward()` which requires `staking.blockStart > 0` (lines 364-376). This gives the attacker an **arbitrary external call in the middle of the reserve's most sensitive accounting window**: when the callback fires, the attacker reentrantly buys G$ off the curve; right after the callback returns, `collectInterest` calls `mintUBI()` (GoodReserveCDai.sol:365-398), which mints "interest + expansion" G$ and **advances the bonding-curve supply/reserve ratio**.

Attack (Ethereum mainnet, fork block **18,802,014**, Dec 2023, tx `0x726459a46839c915ee2fb3d8de7f986e3c7391c605b7a622112161a84c7384d0`; attacker EOA `0x6738fa889ff31f82d9fe8862ec025dbe318f3fde`, contract `0xf06ab383528f51da67e2b2407327731770156ed6`):
1. **Balancer WETH flash loan → Compound borrow of the entire cDAI cash** for zero net capital;
2. passes its own `MaliciousStakingContract` as the "staking contract"; in `collectUBIInterest` the attacker **reentrantly buys G$ off the bonding curve**;
3. after the callback, `mintUBI()` re-prices the curve (supply/reserve ratio advances);
4. repeats this window over **two `deposit()` iterations**, accumulating G$ bought cheaply *before* the re-pricing, then **sells it all back** for far more cDAI than paid → **625,140.23 DAI + 10,213,394,832.90 G$ (~$2M)**.

**Loss: ~$2M (625,140.23 DAI + 10.21B G$).** Bug class: **missing input validation/access control → arbitrary external-call (reentrancy) → Bancor bonding-curve manipulation**.

| Field | Value |
|---|---|
| Date | Dec 2023 (fork block **18,802,014**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `GoodFundManager` `0x4A37A8D7…4929` (proxy `0x0c6C80D2…0a5A`, v0.8.16) |
| Curve contracts | `GoodReserveCDai` `0xa150a825…F6E0`; `GoodMarketMaker` `0xDAC6A0c9…659F` |
| Attacker | EOA `0x6738fa88…3fde` / contract `0xf06ab383…6ed6` |
| Attack tx | `0x726459a46839c915ee2fb3d8de7f986e3c7391c605b7a622112161a84c7384d0` |
| Loss | **625,140.23 DAI + 10,213,394,832.90 G$ (~$2M)** |
| Bug class | Unvalidated `collectInterest` callback reenters curve |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *GoodDollar_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "GoodDollar_exp" (rewrite)

Fake staking contract in `collectInterest` → reentrant buy before `mintUBI()` re-prices → sell → **625,140 DAI + 10.21B G$**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-GoodDollar_exp` forks Ethereum at block **18,802,014**:

- PoC: two `deposit()` iterations; net **625,140.228892 DAI** and **10,213,394,832.90 G$** (tx `0x726459a4…84d0`).
- Registry notes: classes `vuln/input-validation/missing · vuln/reentrancy/cross-contract`.
