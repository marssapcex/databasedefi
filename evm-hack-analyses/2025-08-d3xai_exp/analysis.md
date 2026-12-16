# 2025-08 — D3X AI swap desk (BSC): `exchange()` prices D3XAT from the token's `price()` → `PancakeRouter.getAmountsOut(1e18, [D3XAT, USDT])` on a thin live pair — flash 20M USDT, pump the pair ~356×, sell D3XAT back to the desk 20×: +135,919 USDT (≈190 BNB)

**Incident summary:** D3X runs an in-house "swap desk": a `TransparentUpgradeableProxy` at `0xb8ad82c4771DAa852DdF00b70Ba4bE57D22eDD99` (impl `0x94DDCd72…`, unverified; proxies v0.8.29) exposing **`exchange(fromToken, toToken, amount)`**. When you sell D3XAT (`0x2Cc8B879E3663d8126fe15daDaaA6Ca8D964BbBE`, proxy → impl `0x1a1a84b4…`, unverified) into the desk, it does not use a TWAP or its own reserves — it asks the D3XAT token's `price()` view, which calls **`PancakeRouter.getAmountsOut(1e18, [D3XAT, USDT])`** against the **live** D3XAT/USDT PancakeSwap-v2 pair `0xaec58FBd7Ed8008A3742f6d4FFAA9F4B0ECbc30e` — the marginal price is whatever the instantaneous reserves say (spot-price oracle manipulation).

Attack (BSC, block **57,780,985** (forked at 57,780,984), **Aug 2025**, tx `0x26bcefc152d8cd49f4bb13a9f8a6846be887d7075bc81fa07aa8c0019bd6591f`; attacker EOA `0x4b63c0cf524f71847ea05b59f3077a224d922e8d`, contract `0x3b3e1edeb726b52d5de79cf8dd8b84995d9aa27c`):
1. flash-borrows **20,000,000 USDT** from the PancakeSwap-v3 USDT pool;
2. buys D3XAT cheaply through the desk at the unmanipulated price (~**1.31 USDT/D3XAT**) and parks it;
3. pumps the PancakeSwap pair with ~9,900 D3XAT buys × **27** router swaps: D3XAT reserve 261,398 → 13,898, USDT reserve 344,462 → 6,521,450; the desk's `price()` explodes **1.31 → ~469 USDT/D3XAT (~356×)**;
4. sells the cheaply-bought D3XAT back to the desk at ~469 USDT/D3XAT: 29.74 D3XAT → ~13,919 USDT per call, **20×** until the desk's USDT is drained (21st reverts `BEP20: transfer amount exceeds balance`);
5. dumps the Step-3 D3XAT back into the pair (~6.18M USDT recovered), repays 20,000,000 + 2,000 fee;
6. net **+135,919 USDT (≈190 BNB)**.

**Loss: 190 BNB (~135,919 USDT).** Bug class: **spot-price oracle manipulation — the swap desk prices a token from a live, thin AMM reserve the attacker controls**.

| Field | Value |
|---|---|
| Date | Aug 2025 (block **57,780,985**) |
| Chain / block | BSC |
| Vulnerable contract | D3X swap desk proxy `0xb8ad82c4771DAa852DdF00b70Ba4bE57D22eDD99` (impl `0x94DDCd72…`) |
| Priced token / pool | D3XAT `0x2Cc8B879E3663d8126fe15daDaaA6Ca8D964BbBE`; D3XAT/USDT pair `0xaec58FBd7Ed8008A3742f6d4FFAA9F4B0ECbc30e` |
| Attacker | EOA `0x4b63c0cf…2e8d` / contract `0x3b3e1ede…a27c` |
| Attack tx | `0x26bcefc152d8cd49f4bb13a9f8a6846be887d7075bc81fa07aa8c0019bd6591f` |
| Loss | **+135,919 USDT (≈190 BNB)** |
| Bug class | Spot-price manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-d3xai_exp/d3xai_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "d3xai_exp" (rewrite)

Flash 20M USDT → pump D3XAT/USDT pair 356× → desk's `price()` spikes → 20 desk sells at ~469 USDT/D3XAT → dump & repay → +135,919 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-d3xai_exp` forks BSC at block **57,780,984**:

- PoC: balance log 135,946.03 − 26.54 = **+135,919 USDT** (tx `0x26bcefc1…591f`).
- Registry notes: classes `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
