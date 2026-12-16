# 2025-09 — NGP Token (BSC): on every sell the `_update` hook moves the fees **out of the pair's own NGP balance** and calls `pair.sync()` — USDT never leaves but reserveNGP collapses, exploding the NGP→USDT price: ~493,467 USDT in one tx (~2M USDT campaign)

**Incident summary:** `NGP` (`0xd2F26200cD524dB097Cf4ab7cC2E5C38aB6ae5c9`, BSC, Solidity v0.8.28, optimizer 200) is a fee-on-transfer token. On every **sell** (any transfer where `to == mainPair`), its `_update` hook does what a token must never do: it moves the **treasury fee + reward fee portions out of the liquidity pair's own NGP balance** (`super._update(mainPair, treasuryAddress, …)` and `super._update(mainPair, rewardPoolAddress, …)`) and then calls `IUniswapV2Pair(mainPair).sync()` (contracts_Token.sol:294-301). `sync()` forces the pair to accept its current, now-depleted NGP balance as the new reserve — **no USDT leaves the pair**, so `k = reserveUSDT · reserveNGP` collapses and the marginal price of NGP-into-USDT explodes (incorrect order of operations / spot-price).

Attack (BSC, fork at **61,515,894** (`61515895 - 1`), **Sept 2025**, tx `0xc2066e0dff1a8a042057387d7356ad7ced76ab90904baa1e0b5ecbc2434df8e1`; attacker EOA `0x0305ddd42887676ec593b39ace691b772eb3c876`, contract `0x2d2a69bdafe4aad981da4e98721b3b81a0315363`; NGP/USDT Pancake pair `0x20cAb54946D070De7cc7228b62f213Fccf3ffb1E`):
1. takes a **211M USDT flash loan**;
2. engineers a sell where the fee deletion removes nearly *all* of the pair's NGP reserve and `sync()` re-prices the pool;
3. the same swap pays out an enormous USDT output;
4. **~493,467 USDT in this single simulated transaction**; the campaign drained **~2M USDT** across multiple txs.

**Loss: ~493,467 USDT (single tx); ~2M USDT campaign.** Bug class: **broken AMM invariant via a fee mechanism that debits the pair's own reserve and `sync()`s**.

| Field | Value |
|---|---|
| Date | Sept 2025 (fork block **61,515,894**) |
| Chain / block | BSC |
| Vulnerable contract | `NGP` `0xd2F26200cD524dB097Cf4ab7cC2E5C38aB6ae5c9` (v0.8.28) |
| Victim pool | NGP/USDT pair `0x20cAb54946D070De7cc7228b62f213Fccf3ffb1E` |
| Attacker | EOA `0x0305ddd4…c876` / contract `0x2d2a69bd…5363` |
| Attack tx | `0xc2066e0dff1a8a042057387d7356ad7ced76ab90904baa1e0b5ecbc2434df8e1` |
| Loss | **~493,467 USDT single tx (~2M USDT campaign)** |
| Bug class | Fee-from-pair + sync reserve collapse |

## Sources (analysis articles)

1. **Registry write-up** — `2025-09-NGP_exp/NGP_exp.md` — <https://github.com/marssapcex/contracts>
2. SolidityScan — NGP Token Hack Analysis — <https://blog.solidityscan.com/ngp-token-hack-analysis-414b6ca16d96>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "NGP_exp" (rewrite)

Sell → `_update` pays fees from pair's NGP + `sync()` → reserveNGP collapses, USDT intact → 211M flash → ~493,467 USDT out in one tx.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-09-NGP_exp` forks BSC at block **61,515,894**:

- PoC: **~493,467 USDT** in one simulated tx; campaign ~2M USDT (tx `0xc2066e0d…f8e1`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price`.
