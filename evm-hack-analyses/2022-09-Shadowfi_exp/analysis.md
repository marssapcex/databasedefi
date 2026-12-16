# 2022-09 — ShadowFi (SDF): anyone could call `burn()` on the pair's SDF balance, so 10.3M SDF is burned, `sync()` reprices, and 8.4 SDF buys the pool's 1,078 WBNB

**Incident summary:** **ShadowFi (SDF)** — token `0x10bc28d2810dD462E16facfF18f78783e859351b` (Solidity v0.8.4, optimizer 200 runs) — had just launched on **BSC** (same-day presale, 2 September 2022) with a **SDF/WBNB PancakeSwap V2 pair** `0xF9e3151e813cd6729D52d9A0C3ee69F22CcE650A`. The SDF token's **`burn()` function was publicly callable with an arbitrary address argument** — "anyone could call the burn function on the liquidity pool contract" (W3IGG); "the SDF token allows the token to be burnt by anybody" (PeckShield). CertiK: "**Due to the public access of `burn()` method, an attacker burned 10.3M SDF in the pair and then `sync`'d the price. Then they swap 8.4 SDF for 1,078 BNB (~$298.2K) and transfer to Tornado Cash.**"
1. the attacker called **`SDF.burn(pair, 10.3M)`** — wiping almost all of the pair's SDF balance;
2. called **`pair.sync()`** so the reserves were updated to the near-zero SDF balance + unchanged WBNB — the price of SDF in WBNB exploded (SDF −98.5% on the open market);
3. **swapped 8.4 SDF for the pool's entire 1,078.62 WBNB (~$298–301K)** and sent the proceeds to **Tornado Cash**.

Loss: **1,078.62 WBNB (≈$300K)**. Bug class: **missing access control on a token-burning function → un-compensated AMM reserve burn → broken `x·y = k` invariant**. (PeckShield tagged the exploiter as NeorderDAO in its internal DB; the same technique — public `burn` on someone else's balance → `sync` → swap — also appears in the HospoWise and later cases.) The registry PoC (`2022-09-Shadowfi_exp`, fork block **20,969,095**, Sept 2, 2022) replays it with the same router `0x10ED43C718714eb63d5aA57B78B54704E256024E`.

| Field | Value |
|---|---|
| Date | 2 September 2022 (block **20,969,095**) |
| Chain / block | BSC |
| Vulnerable contract | `ShadowFi` (SDF) `0x10bc28d2810dD462E16facfF18f78783e859351b` (Solidity v0.8.4, optimizer 200 runs) — public `burn()` |
| Victim pool | SDF/WBNB PancakeSwap V2 pair `0xF9e3151e813cd6729D52d9A0C3ee69F22CcE650A`; router `0x10ED43C718714eb63d5aA57B78B54704E256024E` |
| Attacker | PoC test contract (the original attacker EOA dumped the SDF held by the pair); PeckShield tag: NeorderDAO |
| Attack tx | BSC, 2 September 2022 (block 20,969,095) |
| Loss | **1,078.62 WBNB (≈$300K)** — the pair's whole WBNB liquidity; SDF collapsed −98.5% |
| Bug class | Missing access control on a token-burning function → un-compensated AMM reserve burn → broken `x·y = k` invariant |

## Sources (analysis articles)

1. **CertiK Alert** — Skynet alert thread on ShadowFi, 2 September 2022 — <https://twitter.com/CertiKAlert/status/1565549825889914881>
2. **Web3 is Going Just Great** — *Attacker exploits bug in ShadowFi to empty $300,000 liquidity pool*, 1 September 2022 — <https://www.web3isgoinggreat.com/single/attacker-exploits-bug-in-shadowfi-to-empty-300000-liquidity-pool>
3. **PeckShield Alert** (via getblock.net coverage) — 2 September 2022 — <https://getblock.net/en/news/sdf-price-drops-to-0-after-the-shadowfi-hack>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. CertiK Alert — Skynet alert (rewrite)

"#CertiKSkynetAlert 🚨 We are seeing a **#slippage on @ShadowFi_ — $SDF for over 99%**. Due to the **public access of `burn()` method**, an attacker **burned 10.3M SDF in the pair** and then **`sync`'d the price**. Then they **swap 8.4 SDF for 1,078 BNB (~$298.2K)** and transfer to **@TornadoCash**."

---

## 2. Web3 is Going Just Great — entry (rewrite)

An attacker discovered that **anyone could call the `burn` function on the liquidity pool contract** for the ShadowFi project. They were able to exploit this vulnerability by **calling the `burn` function** and then taking advantage of the **price difference (based on the new circulating supply)** to **remove all 1,078 BNB (~$298,000)** in the project's liquidity pool. The project had only just launched **that same day**, after running a presale of their SDF tokens. The project promised to let people "take your spending away from the floodlights of surveillance capitalism" and apparently involves sending people prepaid Visa cards to help them cash out cryptocurrency without connecting a bank account or providing KYC information.

---

## 3. PeckShield Alert (via getblock.net) (rewrite)

**PeckShield** also confirmed the ShadowFi hack: "PeckShield has detected **@ShadowFi_ suffered an exploit possibly due to a vulnerability of SDF token which allows the token can be burnt by anybody**; the exploiter grabbed **~1,078 $BNB (~$301k)**. $SDF has **dropped 98.5%**." The attacker is tagged as **NeorderDAO** in PeckShield's internal database. The ShadowFi team tweeted: "We have experienced an exploit in our LP contract that has left it at $0. The ShadowFi team is hard at work looking for a solution that works in everyone's best interest. Please have patience while we push through this. All presale proceeds are secured and safe."

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-Shadowfi_exp` forks BSC at block **20,969,095** (Sept 2, 2022):

- The PoC calls the public **`burn()`** on `ShadowFi` `0x10bc28d2…351b` to burn **10.3M SDF held by the pair** `0xF9e3151e…650A`, calls **`sync()`** (reserves rewritten: ~0 SDF / 1,078 WBNB), then **swaps 8.4 SDF for 1,078.62 WBNB (~$300K)** out through the PancakeRouter `0x10ED43C7…024E`.
- Live: proceeds to Tornado Cash; SDF crashed −98.5% to ~$0; same-day launch; the team's presale funds were claimed safe.
- Registry notes: SDF Solidity v0.8.4, optimizer 200 runs; bug class "missing access control on a token-burning function → un-compensated AMM reserve burn → broken `x·y = k` invariant".
