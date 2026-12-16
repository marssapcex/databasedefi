# 2024-06 — YYS / YYSCoin (BSC): the reward contract's `sell()` **refunds the seller the very YYS it just took** (minus 5%) and pays out by **redeeming the protocol's own LP** via `Router.removeLiquidity` — loop the same stock: flash 4,750,000 BUSD-T, dump into the thin pair, sell repeatedly: +28,937.96 BUSD-T

**Incident summary:** The YYS project runs an "invest/sell" reward contract at `0xcC0F0f41f4c4c17493517dd6c6d9DD1aDb134Fc9` (**unverified**, BSC) offering `sell(uint256 amount)` so users can liquidate YYS (`0xE814Cc2B4DbFe652C04f2E008ced18875c76F510`, Solidity v0.8.17, optimizer 1) for BUSD-T. The intended exchange is take YYS → give BUSD-T → keep the YYS. The implementation is broken in two compounding ways: (1) **it returns the YYS it just took** — at the end of every `sell()` the contract transfers the *same* amount minus a 5% fee **back to the seller** (final `YYS.transfer(seller, soldAmount)` in each sub-trace, output.txt:1917), so the seller is paid **and** keeps almost all tokens, allowing `sell()` again in a loop with the same stock; (2) **it pays out by redeeming the protocol's own liquidity** — a large first sale calls `Router.removeLiquidity(...)` on the YYS/BUSD-T pair (`0x4200A9B80B1e84cF94ad8Fc28f66195BC3c37F3F`, v0.5.16) using the invest contract's own LP balance and sends the withdrawn BUSD-T + YYS **directly to the seller** (output.txt:1822); later sales route through a plain YYS→BUSD-T swap.

`YYSCoin` is a standard ERC20 plus transfer hooks to two pairs — public `usdtPair`, where transfers take a fee (1% buys, up to 30% sells, YYSCoin.sol:225-248), and an `innerPair` on a custom inner router gated to specific callers — and an external reward contract `ddd`.

Attack (BSC, block **39,436,701**, **June 8, 2024**, tx `0x397a09af6494c0bfcd89e010f5dd65d90f3ee1cf1ff813ce5b0c1d42a1c8dec9`; attacker EOA `0x101723def8695f5bb8d5d4aa70869c10b5ff6340`, contracts `0x832e6540da54d07cb0dfea8957be690c8eb2c6a0` and `0x4192abd1466b49be9d1e99918aee99e0dbd65289`):
1. flash-loans **4,750,000 BUSD-T** from a PancakeSwap V3 BUSD-T/USDC pool (`0x92b7807bF19b7DDdf89b706143896d05228f3121`);
2. dumps **4,749,900 BUSD-T** into the thin pair (pre-dump reserve ~97,776 BUSD-T), receiving **4,224,303 YYS**;
3. calls `sell()` repeatedly — each call pays proceeds and refunds the YYS, first by `removeLiquidity` of the contract's own LP (paid straight to the attacker), then by swap;
4. total outflow 4,750,375.00, total inflow (all sells) 4,779,312.96; net **+28,937.96 BUSD-T (~$28.9K)**.

**Loss: ~$28.9K.** Bug class: **broken sell accounting — the "sell" routine refunds the seller the very tokens they sold, on top of paying out the proceeds**.

| Field | Value |
|---|---|
| Date | June 8, 2024 (block **39,436,701**) |
| Chain / block | BSC |
| Vulnerable contract | invest/sell `0xcC0F0f41f4c4c17493517dd6c6d9DD1aDb134Fc9` (unverified) |
| Token | YYSCoin `0xE814Cc2B4DbFe652C04f2E008ced18875c76F510` (v0.8.17) |
| Victim pool | YYS/BUSD-T pair `0x4200A9B80B1e84cF94ad8Fc28f66195BC3c37F3F` |
| Flash source | V3 BUSD-T/USDC pool `0x92b7807b…3121` |
| Attacker | EOA `0x101723de…6340` / contracts `0x832e6540…c6a0`, `0x4192abd1…5289` |
| Attack tx | `0x397a09af6494c0bfcd89e010f5dd65d90f3ee1cf1ff813ce5b0c1d42a1c8dec9` |
| Loss | **+28,937.96 BUSD-T** |
| Bug class | Sell refunds sold tokens + LP redeem |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *YYS_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "YYS_exp" (rewrite)

Flash 4.75M BUSD-T → dump into thin pair → loop `sell()` that refunds YYS and redeems protocol LP → **+28,937.96 BUSD-T**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-YYS_exp` forks BSC at block **39,436,701**:

- PoC: flash 4,750,000 BUSD-T; outflow 4,750,375.00, inflow 4,779,312.96; net **+28,937.96** (tx `0x397a09af…dec9`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
