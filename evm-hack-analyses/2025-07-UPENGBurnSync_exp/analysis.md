# 2025-07 — UPENG Token (BSC): its `burn(address account, uint256 amount)` is **permissionless** — torch the UPENG side of the UPENG/WBNB pair (`burn(pair, pairBalance − 1)`), then `sync()` commits the 1-wei balance as reserve and swap in dust to take nearly the whole WBNB: 1.5 WBNB

**Incident summary:** UPENG (`0x4303cdDbeF06B5820F10dbC00206f8Bde6749e2f`, BSC, unverified) is a low-liquidity BEP-20; its only real venue is the UPENG/WBNB PancakeSwap-V2 pair `0xB29b0E7545E7252e8db380C5C010Cb1ef6990cac` (token0 = UPENG, token1 = WBNB) holding ~**21,000,000 UPENG vs 1.5 WBNB**. **The flaw:** the token exposes an unauthenticated **`burn(address account, uint256 amount)`** that any caller can invoke to destroy tokens held by *any* address — including the pair. On top of that, the V2 pair's public `sync()` blindly refreshes `reserve0/reserve1` from `balanceOf`, and `k = reserve0 · reserve1` quotes from those reserves. Together: one-sided reserve deletion through a third-party burn (missing auth `/` incorrect order of operations / slippage).

Attack (BSC, block **53,877,710**, **2025-07**, tx `0x33de1ed2d33f79e9b6dfccff8d4536ecda126f4eff18c295f16e9169b4ea5df1`; attacker EOA `0x37023A0c3440106Cf50Dc8498Dcd64fdBb1e837A`, contract `0x91b74e8E38290d7B1e0C48F72f4C54312b7F148e`):
1. funded with **0.001 BNB**, swaps through the router for ~13,955 UPENG;
2. calls **`burn(pair, pairBalance − 1)`** — destroys 20,986,044 UPENG of the pair's 21,000,000, leaving 1 wei;
3. `pair.sync()` commits the 1-wei UPENG balance as `reserve0`, WBNB reserve unchanged at 1.5;
4. swaps in dust UPENG and pulls out the WBNB: **1,500,999,999,999,999,999 wei WBNB ≈ 1.5 WBNB** (test asserts `1.49 < profit < 1.51`).

**Loss: ~1.5 WBNB.** Bug class: **UPENG exposes an unauthenticated `burn(address account, uint256 amount)` that any caller can use to destroy tokens held by any address — including the pair**.

| Field | Value |
|---|---|
| Date | 2025-07 (block **53,877,710**) |
| Chain / block | BSC |
| Vulnerable contract | UPENG `0x4303cdDbeF06B5820F10dbC00206f8Bde6749e2f` (unverified) |
| Vulnerable pair | UPENG/WBNB pair `0xB29b0E7545E7252e8db380C5C010Cb1ef6990cac` |
| Attacker | EOA `0x37023A0c…837A` / contract `0x91b74e8E…148e` |
| Attack tx | `0x33de1ed2d33f79e9b6dfccff8d4536ecda126f4eff18c295f16e9169b4ea5df1` |
| Loss | **≈1.5 WBNB** |
| Bug class | Public burn + sync |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-UPENGBurnSync_exp/UPENGBurnSync_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "UPENGBurnSync_exp" (rewrite)

Buy UPENG → `burn(pair, pairBalance−1)` → `sync()` → swap dust for 1.5 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-UPENGBurnSync_exp` forks BSC at block **53,877,710**:

- PoC: pair 21,000,000 UPENG / 1.5 WBNB; burn 20,986,044 UPENG; **≈1.5 WBNB** net (tx `0x33de1ed2…5df1`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-order-of-operations · vuln/defi/slippage`.
