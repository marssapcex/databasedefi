# 2024-05 — MixedSwapRouter (Arbitrum): it treats **any contract with a non-reverting `fee()`** as a valid V3 pool, and the swap callback **`transferFrom`s from a caller-chosen `payer`** — deploy a fake pool returning `token0 = token1 = WINR` (the same-token path satisfies `_validatePoolTokens`), re-enter the router with `payer = victim`, and pull their approval: 293,182.42 WINR

**Incident summary:** **`MixedSwapRouter`** (implementation `0x58637AAAC44e2A2F190D9e1976E236d86D691542`, UUPS, Solidity `^0.8.12`, Arbitrum) aggregates Uniswap-V2-style and Algebra/V3-style pools for WINR. A caller supplies the `pool[]` array, and the router treats **any contract exposing a non-reverting `fee()` / `token0()` / `token1()` / `swap()` ABI as a valid "V3 pool"** (`isV3()` returns true for any contract whose `fee()` does not revert, contracts_swap_MixedSwapRouter.sol:225-235). It then calls `pool.swap(...)`, hands it the callback data, and — inside its own callback (186-207) — `transferFrom`s tokens out of a **`payer` the callback data also lets the caller choose**. Two compounding flaws: (1) **no pool allow-listing** on the V3 path; (2) the **same-token path** `WINR | 000000 | WINR` decodes to `tokenA == tokenB` and the require `((token0==tokenA && token1==tokenB) || (token0==tokenB && token1==tokenA))` (279-286) is satisfied by a fake pool that returns the same address for both `token0` and `token1` — no liquidity, no reserves. Because the malicious pool *is* `msg.sender` of the callback, the router's only defense — `require(msg.sender == data.pool)` — is satisfied automatically.

Attack (Arbitrum, block **216,881,055**, **May 31, 2024**, tx `0xf57f041cb6d8a10e11edab50b84e49b59ff834c7d114d1e049cedd654c36194d`; attacker EOA `0xfeef112831cc8f790abe71b4b196c220ee26ecf3`, contract `0x4fba400b95cd9e3d7e4073ad6e6bbaf41e640cdf`; victim `0xb6d566c4d645ab640fc6Ac362f233dCFB5621f7C`):
1. deploys a `Moneys` contract returning `fee() = 0`, `token0() = token1() = WINR`, and a `swap()` that re-enters the router;
2. passes `SwapCallbackData` with `payer = victim`, so the router does `pay(WINR, victim, attackerPool, 293182.42e18)` → `WINR.transferFrom(victim, attackerPool, …)`;
3. drains **293,182.421809175367609122 WINR** (≥$10K) the victim had pre-approved the router to spend.

**Loss: ~293,182 WINR (≥$10K).** Bug class: **missing pool allow-listing + caller-controlled `payer` in swap callback → arbitrary ERC20 `transferFrom` against any approving address**.

| Field | Value |
|---|---|
| Date | May 31, 2024 (block **216,881,055**) |
| Chain / block | Arbitrum |
| Vulnerable contract | `MixedSwapRouter` `0x58637AAAC44e2A2F190D9e1976E236d86D691542` (^0.8.12) |
| Victim | `0xb6d566c4d645ab640fc6Ac362f233dCFB5621f7C` (WINR approver) |
| Attacker | EOA `0xfeef1128…ecf3` / contract `0x4fba400b…0cdf` |
| Attack tx | `0xf57f041cb6d8a10e11edab50b84e49b59ff834c7d114d1e049cedd654c36194d` |
| Loss | **+293,182.42 WINR** |
| Bug class | Fake pool + caller-chosen `payer` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MixedSwapRouter_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MixedSwapRouter_exp" (rewrite)

Fake pool (`token0=token1=WINR`) → callback with `payer=victim` → `transferFrom` their approval.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-MixedSwapRouter_exp` forks Arbitrum at block **216,881,055**:

- PoC: **+293,182.421809175367609122 WINR** (tx `0xf57f041c…194d`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/dependency/unsafe-external-call`.
