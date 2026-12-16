# 2023-08 — BTC20 / 24Pixels presale: `buyWithEthDynamic()` prices the remaining allotment with Uniswap V2 `getAmountsIn` (spot reserves) — dump 123,977 BTC20 to crash the pair ~14.7×, then buy the entire 62,516-token allotment for 12.19 ETH instead of 171.23: ~18 ETH total (5.68 WETH per PoC cycle)

**Incident summary:** The 24Pixels/BTC20 dynamic presale (`PresaleV4`, proxy `0x1F006F43f57C45Ceb3659E543352b4FAe4662dF7`, impl `0xe69be7d6b306b4fbce516e3f07c8f438a6860084`, Solidity v0.8.9) lets anyone buy a fixed remaining allotment via **`buyWithEthDynamic(tokenAmount)`**, computing the ETH price by calling `UniswapV2Router.getAmountsIn(tokenAmount, [WETH, BTC20])` — the **instantaneous reserves** of the BTC20/WETH pair `0xd50C5B8f04587D67298915E099E170af3Cd6909A` as its price source. BTC20 (`0xE86DF1970055e9CaEe93Dae9B7D5fD71595d0e18`) is a plain ERC20 (fixed 21M hardCap, no tax/rebase/pool-burn) — the bug lives entirely in the presale.

Attack (Ethereum mainnet, fork block **17,949,214**, attack at 17,949,215, **19 August 2023**, tx `0xcdd93e37ba2991ce02d8ca07bf6563bf5cd5ae801cbbce3dd0babb22e30b2dbe`; attacker EOA `0x6Ce9fA08F139f5e48Bc607845e57EFE9aa34C9f6`, contract `0xb7fBf984A50CD7c66e6dA3448D68d9F3B7f24f33`; flash liquidity from Balancer Vault, Uniswap V3 SDEX/BTC20 and BTC20/WETH pairs):
1. **crashes** BTC20/WETH by dumping ~123,977 BTC20 into the V2 pair: reserves `66.57 WETH / 86,892 BTC20` → `27.48 WETH / 210,869 BTC20` (~14.7× cheaper);
2. **buys the entire remaining presale allotment** — 62,516 BTC20 (`maxTokensToSell − directTotalTokensSold`) — `getAmountsIn` now returns **11.61 WETH** instead of the honest **171.23 WETH**; the presale charges only **12.19 ETH** and refunds the rest;
3. resells the cheap BTC20 elsewhere and repays all flash loans → **+5.68 WETH** per single-iteration PoC; on-chain ~**18 ETH** (~$30K).

**Loss: ~18 ETH on-chain.** Bug class: **price-oracle manipulation — presale prices off a spot Uniswap V2 reserve via `getAmountsIn`, manipulable in one flash-loan tx**.

| Field | Value |
|---|---|
| Date | August 19, 2023 (fork block **17,949,214**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PresaleV4` proxy `0x1F006F43f57C45Ceb3659E543352b4FAe4662dF7` (impl `0xe69be7d6…0084`, v0.8.9) |
| Sold token / pool | BTC20 `0xE86DF1970055e9CaEe93Dae9B7D5fD71595d0e18`; Uni V2 BTC20/WETH `0xd50C5B8f04587D67298915E099E170af3Cd6909A` |
| Attacker | EOA `0x6Ce9fA08…C9f6` / contract `0xb7fBf984…4f33` |
| Attack tx | `0xcdd93e37ba2991ce02d8ca07bf6563bf5cd5ae801cbbce3dd0babb22e30b2dbe` |
| Loss | **~18 ETH (5.68 WETH per PoC cycle)** |
| Bug class | Spot `getAmountsIn` presale pricing |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BTC20_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BTC20_exp" (rewrite)

Dump 123,977 BTC20 → pair reserves 66.57/86,892 → 27.48/210,869 → `buyWithEthDynamic(62,516)` for 12.19 ETH vs 171.23 honest → resell → **5.68 WETH** per cycle.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-BTC20_exp` forks Ethereum at block **17,949,214**:

- PoC: honest `getAmountsIn` 171.23 WETH vs manipulated 11.61 WETH; final balance `5,684,731,200,402,649,461` wei (tx `0xcdd93e37…2dbe`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/governance/flash-loan-attack`.
