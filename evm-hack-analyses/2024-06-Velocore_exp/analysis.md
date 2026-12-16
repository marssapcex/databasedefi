# 2024-06 — Velocore V2 (Linea): the escalating withdrawal-fee `feeMultiplier` is **uncapped** — enough withdrawals in one block push `effectiveFee1e9` past 100%, and `1e18 − ((1e18 − k) · effectiveFee1e9) / 1e9` **underflows inside `unchecked`** to ~1.16e77, inverting the withdrawal math into an enormous token-out: 594,045 USDC.e + 155.17 ETH (~$1.14M; $6.88M total)

**Incident summary:** Velocore V2 uses a **singleton Vault** (`0x1d0188c4B276A09366D05d6Be06aF61a73bC7535`) holding every pool's balances, with pools as "satellites" that only compute deltas: a user calls `SwapFacet.execute(tokenRef, deposit, ops)` (src_SwapFacet.sol:68-139; impl `0x2E98EF87F7F0d31987A0d94051b8Bc5D001152E8`), which for op type 0 calls `ISwap(pool).velocore__execute(user, opTokens, opAmounts, data)` (217-218) and applies the deltas via `_verifyAndApplyDelta` (524-542). **`ConstantProductPool`** (`0xe2c67A9B15e9E7FF8A9Cb0dFb8feE5609923E5DB`, Solidity ^0.8.19) charges an **escalating withdrawal fee** to discourage splitting a large exit: each withdrawal multiplies a persistent `feeMultiplier` by `invariantMax / (invariantMax − withdrawn)` (ConstantProductPool.sol:308), and the effective fee is `effectiveFee1e9 = fee1e9 * feeMultiplier / 1e9` (171-176). **There is no cap on `feeMultiplier` and no cap on `effectiveFee1e9`.** With enough withdrawals in one block `effectiveFee1e9` blows past `1e9` (100%), and the fee-as-growth term computed in an `unchecked` block (`unaccountedFeeAsGrowth1e18 = k >= 1e18 ? 1e18 : rpow(1e18 - ((1e18 - k) * effectiveFee1e9) / 1e9, ...)`, 261-266) **underflows**: for a withdrawal `k < 1e18`, once `effectiveFee1e9 > 1e9` the product exceeds `1e18`, so `1e18 − (…)` wraps to ~**1.16e77**. That poisoned value flows into `requestedGrowth1e18` and the final solve (281-300) computes an enormous token-out.

Attack (Linea, block **5,079,177** (fork at 5,079,176), **June 2, 2024**, tx `0xed11d5b013bf3296b1507da38b7bcb97845dd037d33d3d1b0c5e763889cdbed1`; attacker EOA `0x8cdc37ed79c5ef116b9dc2a53cb86acaca3716bf`, contract `0xb7f6354b2cfd3018b3261fbc63248a56a24ae91a`; USDC.e/ETH pool):
1. makes small withdrawals to push `feeMultiplier` up until `effectiveFee1e9 > 1e9`;
2. the next withdrawal's fee math underflows inside `unchecked` to ~1.16e77, inverting the math;
3. drains **594,045 USDC.e + 155.17 ETH (≈$1.14M)** from this pool — **$6.88M** across all Velocore pools.

**Loss: $6.88M total ($1.14M in this pool).** Bug class: **unchecked arithmetic underflow in fee math (fee allowed to exceed 100%) → withdrawal converted into a giant token-out**.

| Field | Value |
|---|---|
| Date | June 2, 2024 (block **5,079,177**) |
| Chain / block | Linea |
| Vulnerable contract | `ConstantProductPool` `0xe2c67A9B15e9E7FF8A9Cb0dFb8feE5609923E5DB` (^0.8.19) |
| Victim | Velocore V2 CPMM pools; Vault `0x1d0188c4B276A09366D05d6Be06aF61a73bC7535` |
| Attacker | EOA `0x8cdc37ed…16bf` / contract `0xb7f6354b…e91a` |
| Attack tx | `0xed11d5b013bf3296b1507da38b7bcb97845dd037d33d3d1b0c5e763889cdbed1` |
| Loss | **594,045 USDC.e + 155.17 ETH** |
| Bug class | Unchecked underflow in fee math |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Velocore_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Velocore_exp" (rewrite)

Push `feeMultiplier` past 100% → `unchecked` underflow to 1.16e77 → inverted withdrawal pays out enormous token-out.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-Velocore_exp` forks Linea at block **5,079,176**:

- PoC: **594,045 USDC.e + 155.17 ETH** (≈$1.14M) (tx `0xed11d5b0…bed1`).
- Registry notes: classes `vuln/arithmetic/underflow · vuln/access-control/missing-auth`.
