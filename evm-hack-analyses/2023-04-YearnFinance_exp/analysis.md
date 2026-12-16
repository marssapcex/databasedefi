# 2023-04 — Yearn / iEarn yUSDT: the APR oracle (`recommend()`) reads Aave V1 borrow rates — repaying ~400 tiny USDT debts zeroes Aave's APR and routes deposits to bZx, where a donated `bZxiUSDC` inflates `getPricePerFullShare()` from 1.0 to 1.26176: ~$11.5M (~$5.1M net)

**Incident summary:** Legacy iEarn/yearn **yUSDT** (`0x83f798e925BcD4017Eb265844FDDAbb448f1707D`, Solidity v0.5.x) auto-routes deposits to whichever lending venue offers the highest APR, chosen by **`IEarnAPRWithPool.recommend()`** (`0xdD6d648C991f7d47454354f4Ef326b04025a48A8`). Two flaws compose: (1) the APR oracle is manipulable — `recommend()` scores the Aave venue from Aave V1 borrow rates; by repaying the tiny USDT debts of hundreds (PoC: ~400) Aave V1 borrowers, the attacker drives Aave utilization to ~0, its APR to **0** (logged APR `3272452489817760` → `0`), and `recommend()` picks **bZx**; (2) once deposits sit in bZx, `getPricePerFullShare()` counts the vault's `bZxiUSDC` balance, so **directly donating `bZxiUSDC` to the vault inflates the share price** — from ~1.0 to **1.261760812004316802**.

Attack (Ethereum mainnet, fork block **17,036,774**, **13 April 2023**, txs `0x055cec4fa4614836e54ea2e5cd3d14247ff3d61b85aa2a41f8cc876d131e0328` and `0xd55e43c1602b28d4fd4667ee445d570c8f298f5401cf04e62ec329759ecda95d`; Balancer flash loan 5M DAI + 5M USDC + 2M USDT; PoC `ContractTest`):
1. repays ~400 Aave V1 USDT debt positions → Aave APR to 0 → `recommend()` routes to bZx;
2. `yUSDT.deposit(900,000 USDT)` — now booked as bZx exposure;
3. **mints `bZxiUSDC` and transfers it directly to the yUSDT vault** (sized from `yUSDT.balanceAave() * tokenPrice() * 114/100`) → `getPricePerFullShare` = **1.26176**;
4. withdraws at the inflated share price, converts through Curve (USDT↔DAI/USDC/yTUSD), repays the flash loan.

**Loss: ~$11.5M gross on-chain; PoC ends with 1,964,642.66 USDC + 1,780,391.61 DAI + 1,369,200.11 yTUSD (≈$5.1M net).** Bug class: **price/oracle manipulation — manipulable APR oracle + donation-inflatable `getPricePerFullShare`**.

| Field | Value |
|---|---|
| Date | April 13, 2023 (fork block **17,036,774**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | iEarn/yearn `yUSDT` `0x83f798e925BcD4017Eb265844FDDAbb448f1707D` via `IEarnAPRWithPool` `0xdD6d648C991f7d47454354f4Ef326b04025a48A8` (v0.5.x) |
| Victim pool | `yUSDT` funds deposited into bZx (`bZxiUSDC`) |
| Flash loan | Balancer 5M DAI + 5M USDC + 2M USDT |
| Attack txs | `0x055cec4f…1e0328` and `0xd55e43c1…ecda95d` |
| Loss | **~$11.5M gross (~$5.1M net)** |
| Bug class | APR-oracle routing + donation inflation of share price |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *YearnFinance_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "YearnFinance_exp" (rewrite)

`recommend()` scores Aave by its borrow rate; repaying ~400 Aave V1 USDT debts drops utilization to ~0 and APR to 0, so deposits route to bZx. Donating `bZxiUSDC` to the vault raises `getPricePerFullShare` to 1.26176; withdrawing and unwinding via Curve nets ~$5.1M against ~$11.5M gross.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-YearnFinance_exp` forks Ethereum at block **17,036,774**:

- PoC: Balancer 5M DAI + 5M USDC + 2M USDT flash → repay Aave debts → deposit 900k USDT → donate `bZxiUSDC` → share price 1.26176 → **1,964,642.66 USDC + 1,780,391.61 DAI + 1,369,200.11 yTUSD**.
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/incorrect-order-of-operations · vuln/governance/flash-loan-attack`.
