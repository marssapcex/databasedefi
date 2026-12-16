# 2025-03 — wkeyDAO (BSC): the presale's `buy()` charges a **fixed** `currentSaleInfo.price` (1,159 BUSD) and mints a fixed `immediateReleaseTokens` (230 WKEY) — ≈5.04 BUSD/WKEY — while the WKEY/BUSD pool trades at ≈56.7 BUSD/WKEY (~11×): flash 1,200 BUSD from DODO, buy, sell on PancakeSwap, repeat: +59,525 BUSD (5 rounds)

**Incident summary:** **`WebKeyProSales`** (proxy `0xD511096a73292A7419a94354d4C1C73e8a3CD851`, impl `0xC39c54…`, BSC, Solidity `^0.7.5`) is a presale/IDO contract for the `wkeyDAO` (WKEY, `0x194B302a4b0a79795Fb68E2ADf1B8c9eC5ff8d1F`, 9 decimals) token: an operator configures a sale with `setSaleInfo(available, price, totalTokens, immediateReleaseTokens)` (contracts_webkey_Sales.sol:95-110); a buyer calls **`buy()`** (119-170) paying a **fixed** `currentSaleInfo.price` of **1,159 BUSD** and immediately gets a fixed `immediateReleaseTokens` of **230 WKEY** (plus NFT receipt, referral/DAO commissions) — a hard unit price of **≈5.04 BUSD/WKEY**. At the fork block the WKEY/BUSD PancakeSwap V2 pool `0x8665A78ccC84D6Df2ACaA4b207d88c6Bc9b70Ec5` priced WKEY at **≈56.7 BUSD/WKEY** — roughly **11×** the presale price; the presale price was a constant set by an operator and left stale (oracle/stale-price, slippage).

Attack (BSC, fork at block **47,469,059** (attack block **47,469,060**), **Mar 2025**, tx `0xc9bccafdb0cd977556d1f88ac39bf8b455c0275ac1dd4b51d75950fb58bad4c8`; attacker EOA `0x3026c464d3bd6ef0ced0d49e80f171b58176ce32`, contract `0x3783c91ee49a303c17c558f92bf8d6395d2f76e3`; DODO V2 flash pool `0x107F3Be24e3761A91322AA4f5F54D9f18981530C`, fee-free):
1. flash-loans **1,200 BUSD** from the fee-free DODO V2 pool;
2. `buy()` 230 WKEY for 1,159 BUSD from the presale (5.04 BUSD/WKEY);
3. sells the 230 WKEY on PancakeSwap for **≈13,000 BUSD** (56.7 BUSD/WKEY);
4. repeats — the live attack could do this up to `available = 67` times; the PoC loops 5 times; each round nets ≈+11,900 BUSD; PoC 5 rounds **+59,525.47 BUSD**; live realized net ~$767 per the DeFiHackLabs header (single tx).

**Loss: +59,525 BUSD (PoC); ~$767 realized live.** Bug class: **fixed/stale on-chain price — protocol sells an asset at a hard-coded price decoupled from its live market price**.

| Field | Value |
|---|---|
| Date | Mar 2025 (attack block **47,469,060**) |
| Chain / block | BSC |
| Vulnerable contract | `WebKeyProSales` `0xD511096a73292A7419a94354d4C1C73e8a3CD851` (impl `0xC39c54…`) |
| Asset | WKEY `0x194B302a4b0a79795Fb68E2ADf1B8c9eC5ff8d1F` |
| Pool | WKEY/BUSD `0x8665A78ccC84D6Df2ACaA4b207d88c6Bc9b70Ec5` |
| Flash source | DODO V2 `0x107F3Be24e3761A91322AA4f5F54D9f18981530C` |
| Attacker | EOA `0x3026c464…ce32` / contract `0x3783c91e…76e3` |
| Attack tx | `0xc9bccafdb0cd977556d1f88ac39bf8b455c0275ac1dd4b51d75950fb58bad4c8` |
| Loss | **+59,525 BUSD PoC (~$767 live)** |
| Bug class | Fixed presale price vs AMM price |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-wKeyDAO_exp/wKeyDAO_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "wKeyDAO_exp" (rewrite)

DODO flash 1,200 BUSD → `buy()` 230 WKEY @ 1,159 BUSD → sell on PancakeSwap @ 56.7 → repeat; +59.5K BUSD PoC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-wKeyDAO_exp` forks BSC at block **47,469,059**:

- PoC: 5 rounds × ~+11,900 BUSD; **+59,525.47 BUSD**; live net ~$767 (tx `0xc9bccafd…04c8`).
- Registry notes: classes `vuln/oracle/stale-price · vuln/defi/slippage`.
