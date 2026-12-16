# 2023-11 — BrandPad (BRAND): the buyback bot's permissionless `buyToken()` (selector `0xa4821719`) spends **1 BNB of the bot's own balance** per call on BRAND with `amountOutMin = 0` — flash 300 WBNB to pump BRAND, call it 25× so the bot buys at the inflated price, then sell back: +23.18 WBNB

**Incident summary:** The BRAND buyback bot (`0x831d6F9AA6AF85CeAD4ccEc9B859c64421EEeFD4`, unverified, pre-funded with ~25.3 BNB) exposes **`buyToken()` (selector `0xa4821719`)**, which spends a fixed `transactionAmount` (1 BNB) of the **bot's own native balance** to market-buy **BRAND** (`0x4d993ec7b44276615bB2F6F20361AB34FbF0ec49`, 9-decimal reflection token, 3% fee) on PancakeSwap via `swapExactETHForTokensSupportingFeeOnTransferTokens(..., amountOutMin = 0, ...)`. Two fatal properties: **no access control** (callable any number of times in one tx) and **`amountOutMin = 0`** (no price protection).

Attack (BSC, fork block **33,139,124**, **1 November 2023**, tx `0x19ef4febcd272643642925d5d7e9ab8fd3ed8785c5e3268f5b6fee44ae6b4a34`; attacker EOA `0x835b45d38cbdccf99e609436ff38e31ac05bc502`, contract `0xf994f331409327425098feecfc15db7fabf782b7`; BRAND/WBNB pair `0x0040890a6a33674Db2dD706462398503B6Ab7078`; DODO DPP zero-fee flash 300 WBNB):
1. flash-borrows **300 WBNB** and swaps it all into BRAND — empties the pool's BRAND reserve, making BRAND extremely expensive; attacker now holds cheap BRAND;
2. calls **`buyToken()` `100 times`**: each spends 1 BNB of the bot's balance buying BRAND at the inflated price (essentially nothing received) and pushing WBNB into the pool — the bot holds ~25.3 BNB so **25 calls succeed** (25 BNB spent), the rest no-op;
3. sells the cheap BRAND back at the now-richer WBNB reserve; repays the flash loan → **+23.1819 WBNB (~$5K+; ~25.3 BNB drained from the bot)**.

**Loss: ~25.3 BNB from the bot (+23.18 WBNB profit).** Bug class: **missing access control + zero-slippage market buy on a permissionless buyback bot → price-manipulation sandwich**.

| Field | Value |
|---|---|
| Date | Nov 1, 2023 (block **33,139,124**) |
| Chain / block | BSC |
| Vulnerable contract | BRAND buyback bot `0x831d6F9AA6AF85CeAD4ccEc9B859c64421EEeFD4` (unverified) — `buyToken()` |
| Token / pool | BRAND `0x4d993ec7…ec49`; BRAND/WBNB pair `0x0040890a…7078` |
| Attacker | EOA `0x835b45d3…c502` / contract `0xf994f331…82b7` |
| Flash-loan source | DODO DPP `0x6098A563…B476` (300 WBNB) |
| Attack tx | `0x19ef4febcd272643642925d5d7e9ab8fd3ed8785c5e3268f5b6fee44ae6b4a34` |
| Loss | **~25.3 BNB bot funds; +23.1819 WBNB profit** |
| Bug class | Public zero-slippage buyback sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BRAND_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BRAND_exp" (rewrite)

300 WBNB pump → `buyToken()` 25× spends bot's 25 BNB at inflated price → sell back → **+23.1819 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-BRAND_exp` forks BSC at block **33,139,124**:

- PoC: bot ~25.3 BNB; net **+23.1819** (tx `0x19ef4feb…4a34`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/sandwich-attack`.
