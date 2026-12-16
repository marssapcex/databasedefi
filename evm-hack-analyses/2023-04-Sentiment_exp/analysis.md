# 2023-04 — Sentiment: Balancer V2 `exitPool` burns the BPT before paying out reserves — inside that window `WeightedBalancerLPOracle.getPrice()` = invariant(balances)/totalSupply() reads full reserves over shrunken supply, inflating LP collateral 16.1× (0.2201 → 3.5501 ETH per BPT) and letting the attacker borrow out the USDC/USDT/WETH/WBTC pools: ~$1.0M

**Incident summary:** **Sentiment** is an over-collateralized lending protocol on Arbitrum whose `OracleFacade` → **`WeightedBalancerLPOracle`** (`0x16F3ae9C1727ee38c98417cA08BA785BB7641b5B`, Solidity v0.8.17, optimizer 200 runs) prices Balancer BPT collateral as **`invariant(balances) · temp(prices, weights) / totalSupply()`**, reading `vault.getPoolTokens(...)` and the BPT's `totalSupply()` **live, with no reentrancy guard**. During a Balancer V2 Vault `0xBA12222222228d8Ba445958a75a0704d566BF2C8` `exitPool` on the WBTC/WETH/USDC weighted pool `0x64541216bAFFFEec8ea535BB71Fbc927831d0595` (PoolId `0x6454…0002`), the Vault **burns the user's BPT first** (reducing `totalSupply`) and only transfers the underlying reserves out **after** the pool's `onExitPool` hook. In that window the balances read are still the full pre-exit amounts while `totalSupply` has already shrunk — so the *fair LP price* explodes.

Attack (Arbitrum, fork block **77,026,912**, 4 April 2023, tx `0xa9ff2b587e2741575daf893864710a5cbb44bb64ccdc487a100fa20741e0f74d`; attacker EOA `0x14920f9bF33B45dD6E1d7252fa78a3d4c1b3859a`; Aave V3 `0x794a61358D6845594F94dc1DB02A252b5b4814aD` flash loan):
1. opens a Sentiment account, deposits BPT collateral, and starts a Balancer `exitPool`;
2. **re-enters `getPrice()` mid-exit** (a *read-only* reentrancy — a `view` call) when `totalSupply` is post-burn but reserves are pre-payout;
3. the LP price jumps from **0.2201 → 3.5501 ETH per BPT (≈16.1×)**;
4. borrows USDC/USDT/WETH/WBTC against the temporarily over-valued collateral, leaving an unhealthy account whose residual collateral is worthless once the exit completes;
5. walks off with **538,399.33 USDC + 360,000 USDT + 29.97 WETH + 0.517 WBTC** in this fork run — **~$1.0M** total.

**Loss: ~$1.0M.** Bug class: **read-only reentrancy → manipulated LP-token oracle → under-collateralized borrow**.

| Field | Value |
|---|---|
| Date | April 4, 2023 (fork block **77,026,912**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `WeightedBalancerLPOracle` `0x16F3ae9C1727ee38c98417cA08BA785BB7641b5B` (v0.8.17, opt 200) |
| Vulnerable design | Sentiment `OracleFacade` → oracle, consumed by `RiskEngine.isAccountHealthy` |
| External primitive | Balancer V2 Vault `0xBA1222…F2C8`, WBTC/WETH/USDC pool `0x64541216bAFFFEec8ea535BB71Fbc927831d0595` |
| Attacker EOA | `0x14920f9bF33B45dD6E1d7252fa78a3d4c1b3859a` |
| Attack tx | `0xa9ff2b587e2741575daf893864710a5cbb44bb64ccdc487a100fa20741e0f74d` |
| Loss | **~$1.0M** |
| Bug class | Balancer read-only reentrancy inflates LP collateral price |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Sentiment_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Sentiment_exp" (rewrite)

`WeightedBalancerLPOracle.getPrice()` divides live pool invariant by live `totalSupply()`. Mid-`exitPool` (post-burn, pre-payout) it reads full reserves over a reduced supply: price 0.2201 → 3.5501 ETH/BPT (~16.1×). Borrowing against that inflated collateral and letting the exit finish leaves bad debt: **538,399.33 USDC + 360,000 USDT + 29.97 WETH + 0.517 WBTC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-Sentiment_exp` forks Arbitrum at block **77,026,912**:

- PoC: Aave V3 flash → open account → deposit BPT → enter `exitPool` → re-read `getPrice` (3.5501 ETH/BPT) → borrow all vaults → **~$1.0M** (tx `0xa9ff2b58…f74d`).
- Registry notes: classes `vuln/reentrancy/read-only · vuln/oracle/price-manipulation`.
