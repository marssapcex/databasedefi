# 2022-04 — Rari Capital / Fei Protocol Fuse: seven pools drained of ~$80M in one morning — ETH borrow sends `receive()` a callback that `exitMarket`s the collateral before the debt is booked

**Incident summary:** **Rari Capital** (merged into **Fei Protocol**) ran **Fuse** — a permissionless Compound-v2 fork where anyone can create isolated lending pools. On **Saturday 30 April 2022** between ~9:00 and 9:35 UTC (about 2:20 AM PT), **seven Fuse pools (8, 18, 27, 127, 144, 146 and 156)** were exploited in quick succession for a total of **~$80M**. Per the Fuse post-mortem, the attack relied on **borrowing ETH**, which in Compound-style `CEther` is sent with **`.call.value()()`** — allowing arbitrary code execution inside the recipient's fallback/receive function. In that callback the attacker called **`exitMarket()`** on the `Comptroller` — a function that was **not covered by the local/global reentrancy lock** on most of the Fuse codebase — removing the collateral market from the account *before* the borrow state was updated. Using **three accounts per pool** (account 1 flash-loaned ETH as supply; accounts 2 and 3 flash-loaned stablecoins as supply), the attacker borrowed all pre-attack ETH liquidity plus the flash-loaned ETH and released their collateral first; on the exploited Arbitrum pool the reentrancy occurred on ETH **redemption** (ETH was not borrowable there). Losses per Rekt: **6,037.81 ETH, 20,251,603 FEI, 14,278,991 DAI, 1,948,952 LUSD, 10,055,556 USDC, 132,960 USDT, 31,616 RAI, 13,101,365 FRAX, 2,765,891 UST — total ~$79,749,026** (~$80M); the Rari team paused borrowing globally, preventing tens of millions more. Attacker address `0x6162…6157f`; attack contracts `0xE39f3C…`, `0x32075b…`; mainnet attack tx `0xab48…76530`, Arbitrum `0x3212d0…`; some funds went to Tornado Cash. **FeiRari offered a $10,000,000 no-questions-asked whitehat bounty** (12.5%) via an on-chain message to the Tribe DAO Timelock. **The fix:** `CEther`'s `.call.value()()` (no gas limit) was replaced with **`.transfer()`** (2300-gas cap) and the checks-effects-interactions ordering corrected. The registry's bundled PoC (`2022-04-Rari_exp`) reproduces a **different leg with the same family of outcome in Pool 127**, built around a **mis-configured collateral oracle** (USDC priced off the ETH/USD Chainlink feed) with a 150,000,000 USDC zero-fee Balancer flash loan at block **14,684,813** — details in the Addendum.

| Field | Value |
|---|---|
| Date | 30 April 2022, ~9:00–9:35 UTC (fork block **14,684,813** in the registry PoC) |
| Chain / block | Ethereum mainnet (+ an Arbitrum deployment; ~100 ETH) |
| Vulnerable contracts | Rari Fuse pools — `CEther` (`\call.value()()` ETH send with no gas cap) + `Comptroller.exitMarket()` not covered by the reentrancy lock; pool list 8, 18, 27, 127, 144, 146, 156; registry PoC target: Pool 127 Comptroller (Unitroller) `0x3f2D1BC6D02522dbcdb216b2e75eDDdAFE04B16F`, `MasterPriceOracle` `0xe10242…1493` |
| Attacker | `0x6162…6157f`; attack contracts `0xE39f3C…`, `0x32075b…`; PoC test contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | mainnet `0xab48…76530`; Arbitrum `0x3212d0…203ef`; registry PoC fork block **14,684,813** |
| Loss | **~$80M** — 6,037.81 ETH, 20,251,603 FEI, 14,278,991 DAI, 1,948,952 LUSD, 10,055,556 USDC, 132,960 USDT, 31,616 RAI, 13,101,365 FRAX, 2,765,891 UST (~$79,749,026); registry PoC: 1,977 ETH from fETH-127 |
| Bug class | Reentrancy (borrow/redemption with ETH `.call.value()()` callback → unprotected `exitMarket` before debt accounting) — plus, in the registry's Pool 127 reproduction, a collateral-oracle mis-configuration (USDC priced from the ETH/USD Chainlink feed) |

## Sources (analysis articles)

1. **Rari / Fuse (Jack Longarzo)** — *Fuse Exploit Post Mortem*, 14 May 2022 — <https://medium.com/@JackLongarzo/fuse-exploit-post-mortem-76ce18d8974>
2. **Rekt** — *Fei Rari — REKT 2*, 1 May 2022 — <https://rekt.news/fei-rari-rekt>
3. **Swivel** — *FeiRari Vulnerability Post-Mortem* — <https://swivel.substack.com/p/rari-vulnerability-post-mortem>

> The sections below are full English rewrites of these articles (facts, figures and addresses preserved; wording are our own).

---

## 1. Rari / Fuse — "Fuse Exploit Post Mortem" (rewrite)

On **Saturday April 30 at around 2:20 AM PT**, seven Fuse pools (**8, 18, 27, 127, 144, 146, and 156**) were exploited in quick succession. When alerted, the Rari Capital team executed its emergency-response plan and **paused borrowing globally**, which prevented the exploit from being executed on other pools, saving tens of millions of dollars. A total of approximately **$80 million** was stolen from these seven Fuse pools.

The attack relied on **borrowing ETH**, which used **`.call.value()()`**, allowing for **arbitrary code execution and unlimited gas spend in a fallback function**. The attacker was able to call **`exitMarket()`** on the Comptroller in the reentrancy — a function that was **not protected by the local/global reentrancy lock** on most of the Fuse codebase. Thus the attacker was capable of executing an ETH borrow and **releasing their collateral before the borrow state of the account was updated**. As ETH was not borrowable in this pool, the exploited pool on **Arbitrum** relied on reentrancy on **ETH redemption**.

To steal as much of the available liquidity as possible, the attacker executed the following across all seven pools: using **3 accounts per pool**, the attacker first flash-loaned ETH as supply on account 1 and flash-loaned stablecoins as supply on accounts 2 and 3; then accounts 2 and 3 borrowed all of the pre-attack ETH liquidity plus the flash-loaned ETH amount via the reentrancy exploit.

A fix to the reentrancy vulnerability has been deployed. In the `CEther` contract, `.call.value()()` (which has no gas limit) was replaced with **`.transfer()`**, which has a hard **2300 gas limit**, preventing reentrancy logic from executing. Additionally, the **checks-effects-interactions** pattern was corrected so that the borrow state of the account is updated prior to the transfer logic. Following the vote to reimburse the recent exploit there will be no insurance on Fuse.

---

## 2. Rekt — "Fei Rari — REKT 2" (rewrite)

Between approximately **9:00 and 9:35 AM UTC on April 30th**, seven of Rari's Fuse pools were drained for a total of **~$80M**. Despite claiming "none of the arbitrum pools are vulnerable", the losses there were minimal (~100 ETH). The attack steps (Pool 127): deposited **150,000,000 USDC** as collateral into the fUSDC-127 contract (a vulnerable fork version of the Compound protocol), then borrowed **1,977 ETH** via `borrow()`, repaid the flash loan and transferred the rest to their address as profit, routing some onward to **Tornado Cash**.

**Affected Fuse pools:** 8, 18, 27, 127, 144, 146, 156. **Attacker's address:** `0x616275…`. **Attack contracts:** `0xE39f3C…`, `0x32075b…`. **Arbitrum attack tx:** `0x3212d0…`. **Total funds lost:** 6,037.8139071514 ETH, 20,251,603.11559831 FEI, 14,278,990.684390573 DAI, 1,948,952.1788665 LUSD, 10,055,556.328173 USDC, 132,959.9008 USDT, 31,615.8714 RAI, 13,101,364.94 FRAX, 2,765,891 UST — **total estimated value: $79,749,026**.

With the launch of the FeiRari market there were "a handful of new faces" lending through the markets; the FeiRari team offered a **very significant whitehat bounty of $10,000,000** for the return of funds and messaged the attacker on-chain: "We noticed you may be considering the no-questions-asked $10m offer. If you wish to take us up on this, please deposit the remaining funds to the Tribe DAO Timelock `0xd51dbA7a94e1adEa403553A8235C302cEbF41a3c`". With a bounty representing 12.5% of the vulnerability itself, Rari's attacker may yet return funds.

---

## 3. Swivel — "FeiRari Vulnerability Post-Mortem" (rewrite)

The vulnerability has resulted in bad debt across pools **8, 18, 27, 127, 144, 146, 156**. While the Rari team at first believed this vulnerability was limited in scope, it appears to extend to their **Arbitrum** deployment as well. Attacker `0x6162…6157f`; attack transaction `0xab48…76530`; Arbitrum transaction `0x3212…203ef`. **Total funds lost: ETH ~6,100, FEI ~20,250,000, DAI ~14,300,000, FRAX ~13,100,000, USDC ~10,100,000, UST ~2,800,000, LUSD ~2,000,000, USDT ~130,000, RAI ~32,000 — total ~$80,110,000.** The FeiRari team offered a $10,000,000 whitehat bounty and sent the attacker the Tribe DAO Timelock message quoted above.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Rari_exp` bundles a self-contained Foundry reproduction forked at block **14,684,813** whose framing is a **Pool 127 collateral-oracle mis-configuration**: the pool's `MasterPriceOracle` (`0xe10242…1493`) prices **fUSDC-127** (`0xEbE0d1cb6A0b8569929e062d67bfbC07608f0A47`) from the **ETH/USD Chainlink aggregator** — `getUnderlyingPrice(fUSDC-127)` returns `352,606,520,000,000,000,000,000,000` (Chainlink answer `352606520000000` = $3,526.065, the ETH/USD feed) — making 1 USDC count as ~3,526× its value as collateral.

- **Flow in the PoC:** flash-borrow **150,000,000 USDC** from the **Balancer Vault** `0xBA12222222228d8Ba445958a75a0704d566BF2C8` (zero fee); mint **15,000,000 USDC** into fUSDC-127 (`mint(15_000_000_000_000)` → `73,052,983,984,028` fUSDC) and `enterMarkets([fUSDC])`; `borrow(1977 ether)` from fETH-127 (`0x26267e41CeCa7C8E0f143554Af707336f27Fa051`) — the pool's entire **1,977 ETH** reserve; the ETH transfer triggers the attacker's `receive()` → **`exitMarket(fUSDC)`**; `redeemUnderlying(15_000_000_000_000)` gets the 15M USDC back; repay the Balancer loan in full. Net: **1,977 ETH ≈ $6.97M** at $3,526.06/ETH.
- **Relation to the live incident:** the public post-mortems (Fuse, Rekt, Swivel) attribute the 30 April drain of the seven pools to **reentrancy via the ETH `.call.value()` callback into the unprotected `exitMarket`**; the registry PoC isolates Pool 127 and reproduces the same "borrow ETH → callback → exitMarket → redeem collateral" shape, with the oracle mis-pricing as the amplifying condition in its trace. Compiled with Solidity v0.5.17 (proxies: Unitroller → Comptroller `0xe16db3…`, fUSDC → CErc20Delegate `0x67Db14…`, fETH → CEtherDelegate `0xd77E28…`).
