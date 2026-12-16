# 2025-01 — JPulsepot / FortuneWheel (BSC): `swapProfitFees()` is **`external` with no access control**, sizes the fee-token sale from a **live spot price** (`getAmountsIn` against current Pancake reserves) and swaps with `amountOutMin = 0` — inflate WBNB→LINK ~72× with a flash swap, then call it: the casino dumps 36,597.86 BNBP for LINK into the pool you cornered: +30.97 WBNB

**Incident summary:** **`FortuneWheel`** (`0x384b9fb6E42dab87F3023D87ea1575499A69998E`, BSC, Solidity v0.8.19, optimizer 5 runs) is an on-chain casino: each `Casino` struct (66-81) has a token, accumulated `liquidity`, `profit` and `fee`; Chainlink VRF costs LINK (`linkSpent[i]`, 58). The maintenance routine **`swapProfitFees()`** (contracts_FortuneWheel_FortuneWheel.sol:737-846) periodically liquidates house profit: sells each casino token to BNB, buys LINK to top up the VRF subscription, buys BNBP (`0x4D9927a8Dc4432B93445dA94E4084D292438931F`) for the lottery pool. Two flaws combine: (1) it is **`external` with no access control and no reentrancy/pricing guard** — anyone can call it at any moment; (2) it sizes how much token to sell **from a live spot price** — `getTokenAmountForLink()` (665-680) calls `router.getAmountsIn(linkAmount, [token, WBNB, LINK])` against the *current* PancakeSwap reserves — and every subsequent swap uses `amountOutMin = 0`.

Attack (BSC, block **45,640,245**, **January 10, 2025**, tx `0xd6ba15ecf3df9aaae37450df8f79233267af41535793ee1f69c565b50e28f7da`; attacker EOA `0xf1e73123594cb0f3655d40e4dd6bde41fa8806e8`, contract `0xe40ab156440804c3404bb80cbb6b47dddd3abfd7`; PancakeV3 flash `0x172fcD41E0913e95784454622d1c3724f546f849`; WBNB/LINK pair `0x824eb9faDFb377394430d2744fa7C42916DE3eCe`):
1. flash-loans **4,300 WBNB**;
2. swaps 4,300 WBNB → **17,356.09 LINK** — emptying LINK out and making it ~72× pricier;
3. calls **`swapProfitFees()`** — the casino, seeing the distorted price, computes `amountForLinkFee = 36,597.86 BNBP` to "cover" a ~22 LINK fee, sells that BNBP slug for WBNB and buys LINK at the manipulated price, **dumping ~34.4 WBNB into the cornered pool**;
4. reverses its position; net **+30.968 WBNB (~$21.5K)**.

**Loss: ~$21.5K (30.968 WBNB).** Bug class: **flash-loan price manipulation feeding an unprotected, permissionless internal swap (no slippage, no access control, spot price as oracle)**.

| Field | Value |
|---|---|
| Date | January 10, 2025 (block **45,640,245**) |
| Chain / block | BSC |
| Vulnerable contract | `FortuneWheel` `0x384b9fb6E42dab87F3023D87ea1575499A69998E` (v0.8.19) |
| Victim pool | WBNB/LINK pair `0x824eb9faDFb377394430d2744fa7C42916DE3eCe` |
| Fee token | BNBP `0x4D9927a8Dc4432B93445dA94E4084D292438931F` |
| Attacker | EOA `0xf1e73123…06e8` / contract `0xe40ab156…bfd7` |
| Attack tx | `0xd6ba15ecf3df9aaae37450df8f79233267af41535793ee1f69c565b50e28f7da` |
| Loss | **+30.968 WBNB (~$21.5K)** |
| Bug class | Permissionless `swapProfitFees` + spot pricing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *JPulsepot_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "JPulsepot_exp" (rewrite)

Flash 4,300 WBNB → corner LINK ~72× → `swapProfitFees()` over-sells BNBP → buy LINK into attacker's pool → +30.97 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-JPulsepot_exp` forks BSC at block **45,640,245**:

- PoC: 4,300 WBNB flash; 17,356.09 LINK; 36,597.86 BNBP sold by the casino; **+30.968 WBNB** (tx `0xd6ba15ec…f7da`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/oracle/spot-price`.
