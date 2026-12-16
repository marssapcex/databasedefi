# 2021-11 — MonoX Finance: swapping MONO for MONO (`tokenIn == tokenOut`) ratchets the pool's own price to ~1,000× and drains $31M

**Incident summary:** MonoX Finance is a DeFi protocol using a **single-token liquidity pool** design: instead of pairs, deposited tokens are grouped into a virtual pair with the **vCASH** stablecoin, and the AMM ("Monoswap") prices swaps against that virtual pair. On **30 November 2021** an attacker exploited two flaws in `Monoswap.swapExactTokenForToken`: (1) the function **never checked that the input and output token were different**, so `swapExactTokenForToken(MONO, MONO, ...)` is accepted; (2) the price update (`_getNewPrice` called with `TxType.SELL` for `tokenInPrice` and `TxType.BUY` for `tokenOutPrice`) calls `_updateTokenInfo` for the out-token **after** computing the in-price; when both tokens are MONO, the **tokenOutPrice update overwrites the tokenInPrice update**, and because the four inputs to the price formula are the same token, the BUY-side price is always higher than the SELL-side price — so each self-swap **ratchets MONO's recorded price upward**. The attacker first used `Monoswap.removeLiquidity` → `_removeLiquidityHelper`, which let anyone remove **any user's** liquidity unchecked, to pull the MONO-side liquidity of three LPs (≈ 1,670.76 + 152.97 + 99,940.74 MONO) and then re-supply a tiny amount of their own, shrinking the pool's MONO reserve to nearly nothing (so even a tiny MONO amount moves the price enormously); then they **repeatedly called `swapExactTokenForToken` with MONO→MONO (55 times on Ethereum)** to inflate MONO's price (the swap amount each time is the pool's MONO reserve **minus 1**, which maximizes the price in `_getNewPrice` — the denominator approaches 1); finally they called `swapTokenForExactToken` to trade the hyper-valued MONO for every other asset in the pools, and transferred the proceeds out. On Ethereum alone the loot included **> $18M WETH, $8.2M USDC, $9.1M USDT, 1.9M WMATIC (on Polygon)**, 36.1 WBTC, 143.4k MONO, 1.2k LINK, 3.1k GHST, 5.1M DUCK, 4.1k MIM, 274.9 IMX and more — **over $31 million** across Ethereum and Polygon (some counts ~$34M). SlowMist put the total at over $31M; the attacker "did not fully understand" nothing here — the same address `0xEcbE385F78041895c311070F344b55BfAa953258` ran both the Ethereum and Polygon legs with the same contracts. The registry PoC replays the core on a mainnet fork at block **13,715,025** using **~0.1 ETH** of seed capital to drain **4,000,000 USDC** from the MONO/USDC pool.

| Field | Value |
|---|---|
| Date | 30 November 2021 (fork block **13,715,025**) |
| Chain / block | Ethereum mainnet (+ Polygon); Monoswap proxy `0xC36a7887786389405EA8DA0B87602Ae3902B88A1` (impl `0x66e7…ee63`); `MonoXPool` vault proxy `0x59653E37F8c491C3Be36e5DD4D503Ca32B5ab2f4` (impl `0x7164…8b45`) |
| Vulnerable contract | `Monoswap` — `swapExactTokenForToken` / `swapTokenForExactToken`, `_getNewPrice`, `removeLiquidity` → `_removeLiquidityHelper`; built with Solidity v0.8.2 (optimizer, 200 runs) |
| Victim asset | `MonoToken` (MONO) `0x2920f7d6134f4669343e70122cA9b8f19Ef8fa5D` and **every single-token pool** (USDC pool pid 2 held 4,041,432.64 USDC at the fork block) |
| Attacker EOA | `0xecbe385f78041895c311070f344b55bfaa953258` (live hack; attack contract `0x80a96cf16f0fbb76c2d2dfdb8b25c8c6b9b5b4e3`) |
| Attack tx | `0x9f185c75bb0d3c0c282d8aef333c2a82a89c0c3043b6cd9d8ed4a26afd6f8e89` (Ethereum; Polygon leg `0x5a03b9c0…04d5d`) |
| Loss | **~$31M** total (SlowMist: close to **$34M**, incl. ~2.1k WETH, 1.9M WMATIC, 36.1 WBTC, 143.4k MONO, $8.2M USDC, $9.1M USDT, 1.2k LINK, 3.1k GHST, 5.1M DUCK, 4.1k MIM, 274.9 IMX); PoC single-pool drain: **4,000,000 USDC** |
| Bug class | Broken AMM price accounting — a token can be swapped *for itself*, and the swap's price update ratchets the token's price upward on every call (unbounded self-referential price inflation) |

## Sources (analysis articles)

1. **SlowMist** — *Detailed analysis of the $31 Million MonoX Protocol Hack*, 3 December 2021 — <https://slowmist.medium.com/detailed-analysis-of-the-31-million-monox-protocol-hack-574d8c44a9c8>
2. **Beosin (Eagle-Eye)** — *A Full Analysis of the MonoX Attack*, 1 December 2021 — <https://optimaginating.medium.com/a-full-analysis-of-the-monox-attack-ed41e4a6b254>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "Detailed analysis of the $31 Million MonoX Protocol Hack" (rewrite)

On **November 30, 2021**, SlowMist was notified of an attack on the DeFi protocol MonoX. Over **$18 million in WETH** and **$10.5 million in MATIC** tokens were drained; several other tokens — Wrapped Bitcoin, Chainlink, Unit Protocol, Aavegotchi, Immutable X — were also stolen, bringing the total loss to over **$31 million**.

**Root cause.** The leading cause was that the swap contract **did not check whether the transferred and outgoing tokens in the pool were the same**. By taking advantage of this in the price-update function, the hacker could transfer the same token as the outgoing token to artificially pump up the price of the MONO token, then exchange MONO for other assets in the protocol.

**Relevant information.** MonoX is a new DeFi protocol using a single-token design for liquidity pools (rather than pool pairs), grouping deposited tokens into a virtual pair with the **vCASH** stablecoin. The first use case is the AMM system **Monoswap**, launched in October 2021. Attacker addresses: `0xecbe385f78041895c311070f344b55bfaa953258` and `0x8f6a86f3ab015f4d03ddb13abb02710e6d7ab31b`; attack contracts `0xf079d7911c13369e7fd85607970036d2883afcfd` and `0x119914de3ae03256fd58b66cd6b8c6a12c70cfb2`; attack txs `0x9f14d093a2349de08f02fc0fb018dadb449351d0cdb7d0738ff69cc6fef5f299` (Ethereum) and `0x5a03b9c03eedcb9ec6e70c6841eaa4976a732d050a6218969e39483bb3004d5d` (Polygon).

**Step by step.**
1. The hacker used `Monoswap.swapExactTokenForToken` to swap **0.1 WETH for 79.986094311542621010 MONO**.
2. Using a contract they created, the hacker could **drain all the assets within a pool and replace them with their own liquidity** to cause maximum damage. Looking at the code: on lines 471–510 of `Monoswap.sol`, when liquidity is removed, the `removeLiquidity` function calls `_removeLiquidityHelper`; **neither function carries any authentication**, so it lets the contract remove **any user's** liquidity directly in the pool. Examples from the trace: removing `0x7b9aa6`'s liquidity → 1,670.7572297649224 MONO + 6.8622171986812230290 vCASH to `0x7b9aa6`; removing `cowrie.eth`'s liquidity → 152.9745213857155 MONO + 0.628300423692773565 vCASH to `cowrie.eth`; removing `0xab5167`'s liquidity → 99,940.7413658327 MONO + 410.478879590637971405 vCASH to `0xab5167`. They then provided liquidity to the MONO pool **from attack contract 1**.
3. The attacker then called `Monoswap.swapExactTokenForToken` **55 times** to inflate the price of MONO continuously. `swapExactTokenForToken` is the main reason for this incident: the attacker deposits MONO knowing that **`tokenIn` and `tokenOut` are the same token**. In `swapIn` the amount is computed via `getAmountOut`, and `_getNewPrice` computes `tokenInPrice` and `tokenOutPrice`. For `tokenInPrice` the `txType` passed is **`TxType.SELL`**; for `tokenOutPrice` it is **`TxType.BUY`**. Because the four variables in the price-calculation formula are the same, the incoming and exiting tokens are the same, so `tokenOutPrice` is greater than `tokenInPrice`. Since `tokenIn` and `tokenOut` are the same token, `swapIn` calls `_updateTokenInfo` again after calculating the price: **the update of `tokenOutPrice` overwrites the updated `tokenInPrice`**, which leads to an increase in the price of this token.
4. Finally, the attacker called **`swapTokenForExactToken`** to swap MONO for other tokens in the pool. To determine the price, `swapOut` is called inside `swapTokenForExactToken` and `getAmountIn` is used to call `swapOut`. `tokenInPoolPrice` represents the price of MONO in the pool; due to the recent pump, `tokenInPrice` also increased, which causes the required `amountIn` to decrease in value — letting the MONO token be exchanged for the other tokens in the protocol.
5. The attacker finally transferred the stolen gains to `0x8f6a86f3ab015f4d03ddb13abb02710e6d7ab31b`. The same method was used on Polygon. According to SlowMist's AML statistics, MonoX Finance lost close to **$34 million**, including about **2.1k WETH, 1.9m WMATIC, 36.1 WBTC, 143.4k MONO, $8.2m USDC, $9.1m USDT, 1.2k LINK, 3.1k GHST, 5.1m DUCK, 4.1k MIM, and 274.9 IMX**.

**Summary.** The hacker exploited MonoX because the same token was used for `tokenIn` and `tokenOut`. With the same tokens in `swapTokenForExactToken`, the updated `tokenOut` supersedes the `tokenIn` price update, driving MONO's price up and letting MONO buy most of the assets in the protocol.

---

## 2. Beosin Eagle-Eye — "A Full Analysis of the MonoX Attack" (rewrite)

On **November 30**, BEOSIN Eagle-Eye detected that MonoX, an automated market maker protocol, suffered a flash-loan attack with a loss of about **USD 31 million**. MonoX confirmed on Twitter that its contract was attacked. The attackers used the same address `0xEcbE385F78041895c311070F344b55BfAa953258` to attack MonoX on **Ethereum and Polygon**, with the same contracts deployed on both chains.

Beosin's analysis: the attacker exploited a **token-exchange price override vulnerability** in the `Monoswap` contract, repeatedly exchanging the same token to increase MONO's price. Earlier in the sequence the attacker manipulated the MONO reserve in `Monoswap` down to a very small value (via the unchecked `removeLiquidity` path), so a very low amount of MONO could move the price faster. In the last step of the token-update process, **the code does not consider the case where the same token is exchanged**: the price-update of the output token (line 841) overwrites the update of the input token (line 830). Analyzing one exchange transaction, the amount of each swap is **the total MONO in the pool minus 1** — the swap amount that maximizes the MONO price (`_getNewPrice` line 527, where the denominator is 1). Because the pool's total MONO was made low, the attacker ensured sufficient balance for the exchange through the earlier step of acquiring MONO.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-11-Mono_exp` reproduces the exploit on a mainnet fork at block **13,715,025**:

- The PoC seeds with **~0.1 ETH** of MONO, drains the Monoswap MONO/USDC pool (pool id 2, holding **4,041,432.64 USDC** at the fork block) and extracts a hard-coded **4,000,000 USDC** — the single-pool version of the ~$31M multi-pool live attack.
- Live attacker EOA `0xecbe385f78041895c311070f344b55bfaa953258`; attacker contract `0x80a96cf16f0fbb76c2d2dfdb8b25c8c6b9b5b4e3`; attack tx `0x9f185c75bb0d3c0c282d8aef333c2a82a89c0c3043b6cd9d8ed4a26afd6f8e89`; Monoswap proxy `0xC36a7887…88A1` (impl Solidity 0.8.2, optimizer 200 runs), `MonoXPool` vault proxy `0x59653E37…b2f4`.
- Registry notes: the same attack was executed on Polygon (`0x5a03b9c0…`); loss totals vary by tracker ($31M–$34M).
