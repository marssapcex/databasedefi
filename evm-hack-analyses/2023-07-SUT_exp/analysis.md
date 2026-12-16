# 2023-07 — SUT Token Sale: `SUTTokenSale` sells at a hard-coded `tokenPrice` of 0.21422 BNB while the PancakeSwap V3 market is ~1.22 WBNB (~5.7×) — no oracle, no cap; flash 10 WBNB, buy the whole 32.663 SUT inventory for 6.855 BNB, sell for 39.848 WBNB: +32.99 WBNB

**Incident summary:** **`SUTTokenSale`** (`0xF075c5C7BA59208c0B9c41afcCd1f60da9EC9c37`, Solidity v0.8.14, optimizer off) is a hand-rolled "ICO" holding SUT (`0x70E1bc7E53EAa96B74Fad1696C29459829509bE2`, v0.5.17) and selling it at a single admin-set **hard-coded `tokenPrice`** (line 130, 145-148). At attack time that was **0.21422 BNB per SUT** while the live PancakeSwap V3 SUT/WBNB pool (`0xEBc4B13F574AE8eb68E61B3B21F3457AB2f1F2e4`, fee 2500) traded at **≈1.22 WBNB** — a ~5.7× discount. `buyTokens()` (lines 156-165) does no oracle check and has no per-buyer cap, letting anyone drain the entire inventory. A secondary bug: the cost formula truncates with integer division (`_numberOfTokens / 1e18`), so only whole tokens are charged and the fractional part is free.

Attack (BSC, block **30,165,901**, July 2023, tx `0xfa1ece5381b9e2b2b83cb10faefde7632ca411bb38dd6bafe1f1140b1360f6ae`; attacker EOA `0x547fb3db0f13eed5d3ff930a0b61ae35b173b4b5`, contract `0x9be508ce41ae5795e1ebc247101c40da7d5742db`):
1. DODO `DPPOracle` flash loan of **10 WBNB** (capital only);
2. buys the sale's whole inventory — **32.663 SUT** — for **6.855 BNB**;
3. sells the 32.663 SUT into the PancakeSwap V3 pool for **39.848 WBNB**;
4. repays; **+32.992920 WBNB (~$8K)** with zero capital at risk.

**Loss: ~$8K (32.99 WBNB).** Bug class: **stale/mispriced fixed-price sale (price-feed-less primary sale) + integer-division price truncation**.

| Field | Value |
|---|---|
| Date | July 2023 (block **30,165,901**) |
| Chain / block | BSC |
| Vulnerable contract | `SUTTokenSale` `0xF075c5C7BA59208c0B9c41afcCd1f60da9EC9c37` (v0.8.14, opt off) |
| Token / venue | SUT `0x70E1bc7E…9bE2`; PancakeSwap V3 SUT/WBNB `0xEBc4B13F…F2e4` |
| Attacker | EOA `0x547fb3db…b4b5` / contract `0x9be508ce…42db` |
| Attack tx | `0xfa1ece5381b9e2b2b83cb10faefde7632ca411bb38dd6bafe1f1140b1360f6ae` |
| Loss | **+32.992920 WBNB (~$8K)** |
| Bug class | Stale fixed price + truncation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *SUT_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "SUT_exp" (rewrite)

10 WBNB flash → buy 32.663 SUT for 6.855 BNB → sell for 39.848 WBNB → **+32.992920 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-SUT_exp` forks BSC at block **30,165,901**:

- PoC: 0.21422 BNB/SUT vs ~1.22 WBNB market → **+32.992920 WBNB** (tx `0xfa1ece53…f6ae`).
- Registry notes: classes `vuln/oracle/stale-price · vuln/arithmetic/precision-loss`.
