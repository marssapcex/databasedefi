# 2024-03 — ARK (BSC): `autoBurnLiquidityPairTokens()` is **public, unauthenticated and un-rate-limited** — each call burns 0.3% of the pair's ARK to the dead address and `pair.sync()`s, collapsing `reserve1` while `reserve0` (WBNB) stays pinned; loop 6,763× → ARK reserve 1,133 → ~0 → donate 4 ARK + 100 wei WBNB and `swap` out 377.20 WBNB

**Incident summary:** `ARK` (`0xde698B5BBb4A12DDf2261BbdF8e034af34399999`, Solidity v0.8.14, optimizer 1 run, 200 runs) is a 21,000-supply "reflect/dividend" BEP-20 built on the `AbsToken` template. Its "auto-nuke LP" routine **`autoBurnLiquidityPairTokens()`** (AbsToken.sol:776-786) is **`public` with no access control and no rate-limit check**. Each call computes `amountToBurn = 0.3% × pair.ARK_balance` (`percentForLPBurn = 30` bps), does `_basicTransfer(pair, deadAddress, amountToBurn)` — moving ARK **out of the pair** to the burn address without removing any WBNB — and calls `pair.sync()`, forcing the pair to adopt its now-smaller ARK balance as `reserve1` while `reserve0` (WBNB) stays unchanged. That **collapses the constant-product `k = reserveWBNB × reserveARK`** purely on the ARK side. The internal `_transfer`-triggered path *does* gate itself with `block.timestamp >= lastLpBurnTime + lpBurnFrequency` (1 hour, lines 491-493), but the **standalone public entry point does not** — it just stamps `lastLpBurnTime` and burns unconditionally, so it can be called thousands of times in one tx.

Attack (BSC, block **37,221,235**, ~**Mar 24, 2024**, tx `0xe8b0131fa14d0a96327f6b5690159ffa7650d66376db87366ba78d91f17cd677`; PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; ARK/WBNB pair `0xc0F54B8755DAF1Fd78933335EfCD761e3D5B4a6F`):
1. calls `autoBurnLiquidityPairTokens()` **~6,763 times in a loop**; the pair's ARK reserve collapses from **1,133.025 ARK → ~0.0000000017 ARK** while the WBNB reserve stays pinned at **377.196968896706473370 WBNB**;
2. donates **100 wei WBNB + its 4 ARK** directly to the pair (bypassing the router, no fee);
3. calls `pair.swap(...)` and extracts the pre-computed **377.196968896706473370 WBNB** — essentially the entire honest WBNB reserve — for ~0 ARK of real value.

**Loss: ~377.20 WBNB (~$130K).** Bug class: **broken AMM invariant via a permissionless, un-rate-limited "auto LP-burn" that removes one side of the pair's reserves without compensating the other**.

| Field | Value |
|---|---|
| Date | ~Mar 24, 2024 (block **37,221,235**) |
| Chain / block | BSC |
| Vulnerable contract | `ARK` (AbsToken) `0xde698B5BBb4A12DDf2261BbdF8e034af34399999` (v0.8.14) |
| Victim pool | ARK/WBNB pair `0xc0F54B8755DAF1Fd78933335EfCD761e3D5B4a6F` |
| Attacker | PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0xe8b0131fa14d0a96327f6b5690159ffa7650d66376db87366ba78d91f17cd677` |
| Loss | **+377.20 WBNB** |
| Bug class | Permissionless LP burn + `sync` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ARK_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ARK_exp" (rewrite)

6,763× public `autoBurnLiquidityPairTokens()` → `sync` shrinks ARK reserve → donate + `swap` → **377.197 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-ARK_exp` forks BSC at block **37,221,235**:

- PoC: ARK reserve 1,133.025 → 1.696e12 wei; extract **377.196968896706473370 WBNB** (tx `0xe8b0131f…d677`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-check`.
