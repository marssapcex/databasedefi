# 2023-07 — Conic Finance crvUSD Omnipool: `ensurePoolBalanced()` exists but is **never called** on `deposit`/`depositFor`/`withdraw` — flash 80K WETH + 12M USDC + 9M USDT, open a 93M crvUSD loan, imbalance the crvUSD/USDT and crvUSD/USDC Curve pools, deposit, rebalance, withdraw: +23,990.74 crvUSD per loop (~$934K across Omnipools)

**Incident summary:** **`ConicPoolV2`** (crvUSD Omnipool, proxy `0x369cBC5C6f139B1132D3B91B87241B37Fc5B971f`, impl `0x635228edaead8a76b6ae1779bd7682043321943d`, Solidity v0.8.17, optimizer 200) mints/redeems receipt LP against `getTotalAndPerPoolUnderlying()` — which values its Curve-LP holdings **through the price oracle**. The codebase ships exactly the right guard: **`CurvePoolUtils.ensurePoolBalanced()`** compares each underlying Curve pool's spot `get_dy` against the oracle-implied rate and reverts beyond ~2% — **but `ConicPoolV2` never calls it on `deposit`, `depositFor` or `withdraw`** (the trace has zero invocations and zero "pool is not balanced" reverts).

Attack (Ethereum mainnet, fork at block **17,743,470**, 21 July 2023, tx `0x37acd17a80a5f95728459bfea85cb2e1f64b4c75cf4a4c8dcb61964e26860882`; attacker EOA `0xb6369f59fc24117b16742c9dfe064894d03b3b80`, contract `0x486cb3f61771ed5483691dd65f4186da9e37c68e`):
1. **flash-borrows** $80K WETH + $12M USDC + $9M USDT from Balancer (0 fee);
2. **opens a crvUSD loan** on Curve's crvUSD Controller (deposit 80K WETH → mint **93M crvUSD**);
3. **imbalances** the underlying `crvUSD/USDT` and `crvUSD/USDC` Curve pools by swapping tens of millions of crvUSD through them;
4. **deposits** into the Omnipool while it mis-values its Curve-LP holdings, immediately **re-balances** the Curve pools in the opposite direction and **withdraws** at the shifted valuation;
5. repeats the **deposit/withdraw sandwich** several times, skimming the price gap each cycle;
6. unwinds, repays the crvUSD loan and flash loan — **23,990.742410095126661566 crvUSD** profit per run (≈$24K), with **~$934K** lost across Conic's Omnipools.

**Loss: ~$934K total; PoC shows +23,990.74 crvUSD per flash-loan run.** Bug class: **manipulable LP valuation — deposit/withdraw accounting trusts oracle-priced Curve LP holdings without an imbalance sanity check on entry/exit paths**.

| Field | Value |
|---|---|
| Date | July 21, 2023 (fork at block **17,743,470**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ConicPoolV2` `0x369cBC5C6f139B1132D3B91B87241B37Fc5B971f` (impl `0x635228ed…943d`, v0.8.17, opt 200) |
| Victim funds | crvUSD spread across crvUSD/USDT, crvUSD/USDC Curve pools |
| Attacker | EOA `0xb6369f59…3b80` / contract `0x486cb3f6…c68e` |
| Attack tx | `0x37acd17a80a5f95728459bfea85cb2e1f64b4c75cf4a4c8dcb61964e26860882` |
| Loss | **+23,990.74 crvUSD per run (~$934K total)** |
| Bug class | Missing `ensurePoolBalanced()` on deposit/withdraw |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Conic02_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Conic02_exp" (rewrite)

`ensurePoolBalanced` not called on deposit/withdraw. Flash 80K WETH + 12M USDC + 9M USDT → 93M crvUSD loan → imbalance Curve pools → deposit/rebalance/withdraw sandwich → **+23,990.74 crvUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Conic02_exp` forks Ethereum at block **17,743,470**:

- PoC: Balancer flash + crvUSD loan → imbalance → deposit/withdraw sandwich ×several → **23,990.742410095126661566 crvUSD** (tx `0x37acd17a…0882`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/logic/missing-validation · vuln/governance/flash-loan-attack`.
