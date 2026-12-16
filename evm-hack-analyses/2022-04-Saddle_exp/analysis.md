# 2022-04 — Saddle Finance sUSD metapool: `MetaSwapUtils` prices LP tokens without the base virtual price, and flash-loan round-trips drain ~$11M

**Incident summary:** **Saddle Finance** is a Curve-style AMM on Ethereum. Its **sUSD v2 MetaPool** (`0x824dcD7b044D60df2e89B1bB888e66D8BCf41491`, logic impl `0x88cc4aa0…`) pairs **sUSD** with the Saddle sUSD-V2 LP token (which itself wraps the Curve sUSD base pool `0xA5407eA…`). On **30 April 2022** — the same day as the Rari/Fei hack — three attack transactions (plus a whitehat rescue) took roughly **$11M** from the sUSD metapool. The cause was a **known-but-imperfectly-patched bug in an old version of the `MetaSwapUtils` library**: line **424** of the swap math **omits the base virtual price of the LP token**, unlike line 277 where the check is correctly implemented. Over time the LP token's **virtual price** grows as fees accrue, but **`swap()` did not account for the virtual price** — the math is correct for deposits, withdrawals and swaps of underlying tokens; the error exists **only when swapping a token for the LP token** (and back). Attackers ran **flash-loan-assisted sUSD ↔ saddleUSD-V2 swaps** in the metapool, manipulating the LP token's price so it could be swapped back for **more sUSD** than went in. A **whitehat (BlockSec)** rescued **~$3.8M / 1,357 ETH** of the total; the blackhat took **3,375 ETH** (tx `0x2b023d…`) and **557 ETH** (tx `0xe7e047…`); exploiter `0x63341b…`, funded via Tornado Cash. The same vector had previously hit Saddle forks **Nerve** and **Synapse** — Saddle had published a report in November 2021 after an $8.2M near-miss on Synapse and patched `MetaSwapUtils` in December 2021, but the fix "wasn't implemented into metapool swaps properly". **Immunefi's write-up** gives the exact math: a 14.8M sUSD round-trip yields over 16.8M sUSD — "an increase of over 2 million sUSD from a simple flaw". The registry PoC (`2022-04-Saddle_exp`, fork block **14,684,306**) demonstrates the mechanism end-to-end for a **2,048.92 USDC** net extraction using a zero-fee **Euler flash loan** (`0x07df2ad9878F8797B4055230bbAE5C808b8259b3`).

| Field | Value |
|---|---|
| Date | 30 April 2022 (fork block **14,684,306**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Saddle sUSD V2 MetaPool (proxy) — `0x824dcD7b044D60df2e89B1bB888e66D8BCf41491`; logic impl `0x88cc4aa0dd6cf126b00c012dda9f6f4fd9388b17`; `MetaSwapUtils` line 424 missing base virtual price |
| Victim pool | Saddle sUSD V2 pool — pooled tokens **sUSD** (`0x57Ab1e…`) and the Saddle sUSD-V2 `LPToken` `0x5f86558387293b6009d7896A61fcc86C17808D62`; the LP wraps the Curve sUSD base pool (DAI/USDC/USDT/sUSD) |
| Flash source (PoC) | Euler `flashLoan` `0x07df2ad9878F8797B4055230bbAE5C808b8259b3` (ERC-3156, 0 fee) |
| Attacker | exploiter `0x63341b…` (funded via Tornado Cash); hack txs `0x2b023d…` (3,375 ETH), `0xe7e047…` (557 ETH); BlockSec whitehat tx `0x9549c0…` (1,357 ETH) |
| Loss | **~$11M** (three attack txs) + BlockSec rescue **~$3.8M**; PoC: net **2,048.92 USDC** |
| Bug class | StableSwap metapool virtual-price manipulation — a large flash-loaned round-trip through the metapool captures value because the metapool prices its LP token against a base-pool virtual price that the swap does not reconcile with the live base-pool state |

## Sources (analysis articles)

1. **Immunefi** — *Hack Analysis: Saddle Finance, April 2022*, 17 November 2022 — <https://medium.com/immunefi/hack-analysis-saddle-finance-april-2022-f2bcb119f38>
2. **Rekt** — *Saddle Finance — REKT 2*, 1 May 2022 — <https://rekt.news/saddle-finance-rekt2>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own).

---

## 1. Immunefi — "Hack Analysis: Saddle Finance, April 2022" (rewrite)

**Saddle Finance**, an automated market maker (AMM) on Ethereum, was the victim of a series of transactions on **April 30, 2022**, that exploited deployed smart contracts. Over the course of **three attack transactions**, roughly **$11m** in crypto was taken. One of these three attacks was a **whitehat who rescued roughly 25%** of this total figure from being taken by blackhats. The exploit relied on a **previously known bug that was not sufficiently patched**. The cause of this mispricing is the **omission of math that calculates the value of tokens given, based upon the base virtual price of the LP token**. Over time the LP token's **virtual price grows** as fees are taken. However, the **`swap` function did not account for the virtual price correctly**. Interestingly, the math within the contracts is correct for deposit, withdrawal and swapping of underlying tokens — the error is only present when swapping a token **for an LP token**.

The bug within the pricing was present within the library called **`MetaSwapUtils`**, used for calculating swaps, deposits and withdrawals. Specifically, **line 424** does not calculate the base virtual price of the LP token during calculations, which is inconsistent with **line 277** where this check is correctly implemented. In previous exploits on forks of Saddle — including **Nerve** and **Synapse** — attackers used this pricing inconsistency to drain funds; this specific bug was never exploited directly on Saddle before because Saddle reacted quickly and paused Meta pool swaps before migrating to a supposedly fixed `MetaSwapUtils` (the fix includes LP virtual price scaling at lines 447–451). By **swapping back and forth through the mispriced pool**, we take advantage of the mispricing, which leads to having a lot more sUSD than we started with: in Immunefi's example, **14.8 million becomes a little over 16.8 million — an increase of over 2 million sUSD from a simple flaw**.

---

## 2. Rekt — "Saddle Finance — REKT 2" (rewrite)

**$11M was stolen from Saddle Finance**, with a further **$3.8M taken in a rescue by BlockSec**. "This latest attack makes the Curve knock-off take their second position (#43) on our leaderboard, much higher than their rekt.news debut in January of last year." The funds were taken from the protocol's **sUSDv2 metapool**, in which Synthetix's sUSD is paired with saddleUSD-V2 LP tokens (from the DAI, USDC, USDT pool). The exploit was possible due to a bug in an **old version of the `MetaSwapUtils` library** which doesn't use a **virtual price to calculate the value of the LP token** during metapool swaps. The issue had been fixed in the current version, **but the swap calculation was still using the old version**. The hacker made a series of **flash-loan-assisted sUSD/saddleUSD-V2 swaps** in the metapool, manipulating the price of the LP token which could then be swapped back for more sUSD.

Exploiter's address, initially funded via Tornado Cash: `0x63341b…`. Main hack tx (for **3,375 ETH**): `0x2b023d…`. Second hack tx (for **557 ETH**): `0xe7e047…`. BlockSec whitehat tx (for **1,357 ETH**): `0x9549c0…`. Though funds had begun to move through Tornado Cash, the majority remained in the exploiter's address. In **November** of the previous year, Saddle published a report on the vulnerability after an **$8.2M near-miss for Synapse** protocol, which was using some Saddle code; **BSC-based nerve.fi** were also hit via the same attack vector. The resulting fix to the `MetaSwapUtils` library was made in December, but apparently the code wasn't implemented into metapool swaps properly.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Saddle_exp` reproduces the mispricing at mainnet block **14,684,306**:

- The PoC takes a zero-fee **Euler flash loan** (`0x07df2ad9…59b3`, ERC-3156), loops sUSD ↔ sUSD-V2 LP swaps through the metapool `0x824dcD7b044D60df2e89B1bB888e66D8BCf41491` (impl `0x88cc4aa0…`), and shows the LP-token swap path (`MetaSwapUtils` line 424, missing base virtual price) yielding a **net 2,048.923,767,697 raw USDC (≈2,048.92 USDC)** after repaying the flash loan.
- Compilers: `MetaSwap`/`Swap`/`SwapUtils` Solidity v0.6.12, optimizer on, 10,000 runs; Curve base pool Vyper v0.1.0b17.
- Live: ~**$11M** across three txs; whitehat rescue ~**$3.8M**; exploiter `0x63341b…`; txs `0x2b023d…` (3,375 ETH), `0xe7e047…` (557 ETH), whitehat `0x9549c0…` (1,357 ETH); same vector as Nerve/Synapse.
