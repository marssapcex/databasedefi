# 2023-01 — ROE Finance: a Uniswap-V2 WBTC/USDC LP token is listed as collateral *and* borrowable, its oracle reads spot `getReserves()` — a 50-iteration deposit/borrow loop counts the same LP tokens as collateral 50× and drains 64,121.35 USDC

**Incident summary:** **ROE Finance** was a near-verbatim Aave-v2 fork: `LendingPool` proxy `0x5F360c6b7B25DfBfA4F10039ea0F7ecfB9B02E60` (impl `0x574FF39184Dee9e46F6C3229B95e0e0938e398d0`, Solidity v0.6.12, optimizer 200 runs) with the standard `validateBorrow` health-factor check. The configuration mistake was catastrophic: ROE had listed the **Uniswap-V2 WBTC/USDC LP token (`0x004375Dff511095CC5A197A54140a24eFEF3A416`) itself** as both a collateral reserve and a borrowable asset. Its price oracle (`0x849AF4b128be3317a694bFD262dEFF636AB84c1b`, `getAssetPrice(Uni-Pair)`) prices the LP token by reading the pair's **spot `getReserves()`** and multiplying by the WBTC and USDC Chainlink feeds — exactly what a token `transfer` + `pair.sync()` can push around.

Attack (Ethereum mainnet, block **16,384,469**, 11 Jan 2023, tx `0x927b784148b60d5233e57287671cdf67d38e3e69e5b6d0ecacc7c1aeaa98985b`; attacker EOA `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38`, contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`):
1. takes a **5,673.09 USDC Balancer flash loan** and deposits it as ordinary collateral;
2. `roe.borrow(Pair, 2,953,841,283, …)` borrows the LP token — the whole LP balance of the roe-WBTC/USDC aToken holder — into the attack contract;
3. runs a **50-iteration re-deposit loop**: `deposit(Pair, borrowAmount)` puts the just-borrowed LP tokens back into ROE as *new collateral* (credited at the manipulated oracle price), then `borrow(Pair, borrowAmount, …)` pulls the same LP tokens straight back out — the same tokens counted as collateral 50×, debt tracked only once per token, so `validateBorrow` keeps passing as the collateral ledger balloons far faster than the debt ledger;
4. after the loop the attacker holds the LP tokens outright: pushes them back into the pair, `burn`s them to redeem **2.96141905 WBTC + 51,661.149896 USDC**;
5. nets **64,121.353617 USDC** profit.

**Loss: ~$64,121 — 64,121.353617 USDC drained from ROE's USDC reserve.** Bug class: **manipulatable on-chain oracle for an LP-token reserve + same-asset re-deposit collateral inflation in an Aave-v2 fork**.

| Field | Value |
|---|---|
| Date | Jan 11, 2023 (block **16,384,469**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | ROE `LendingPool` proxy `0x5F360c6b…2E60` (impl `0x574FF391…98d0`, v0.6.12, opt 200) |
| Victim pool / reserve | ROE USDC reserve `0x9C435589f24257b19219ba1563e3c0D8699F27E9`; LP pair `0x004375Dff511095CC5A197A54140a24eFEF3A416` (listed asset) |
| Price oracle | `0x849AF4b128be3317a694bFD262dEFF636AB84c1b` (spot `getReserves()` × Chainlink) |
| Attacker EOA | `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38` |
| Attacker contract | `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0x927b784148b60d5233e57287671cdf67d38e3e69e5b6d0ecacc7c1aeaa98985b` |
| Loss | **~64,121.35 USDC** |
| Bug class | Manipulable LP oracle + same-asset re-deposit collateral inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *RoeFinance_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "RoeFinance_exp" (rewrite)

ROE listed the Uniswap-V2 WBTC/USDC LP token as both collateral and borrowable asset; `getAssetPrice(Pair)` reads spot reserves via Chainlink feeds. The attacker takes a 5,673.09 USDC Balancer flash loan, borrows the LP balance (2,953,841,283 wei), then loops 50×: `deposit` the borrowed LP as collateral and `borrow` it straight back. Same tokens counted 50× as collateral, debt tracked once → `validateBorrow` passes. Finally burns the LP for 2.96141905 WBTC + 51,661.149896 USDC, netting **64,121.353617 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-RoeFinance_exp` forks Ethereum at block **16,384,469**:

- PoC: Balancer 5,673.09 USDC → borrow LP 2,953,841,283 → 50× deposit/borrow loop → burn LP → 2.96141905 WBTC + 51,661.149896 USDC → **64,121.353617 USDC** net (tx `0x927b7841…985b`).
- Registry notes: LendingPool v0.6.12 opt 200; classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
