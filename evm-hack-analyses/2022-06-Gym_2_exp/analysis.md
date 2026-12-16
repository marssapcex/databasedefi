# 2022-06 — Gym Network SinglePool: `depositFromOtherContract()` credits a stake without taking payment, so fake deposits withdraw 8,000,000 GYMNET from the pool

**Incident summary:** **Gym Network** (GymDeFi) is a BSC yield aggregator built on Alpaca Finance. Two days after it launched an updated **Single Pool** contract with a **"Claim and Pool"** feature, it was exploited on **8 June 2022** (fork block **18,501,049**). The vulnerable contract is the **`GymSinglePool`** implementation `0x0288FBA0BF19072d30490A0F3C81cD9B0634258a` behind proxy `0xA8987285E100A8b557F06A7889F79E0064b359f2` (Solidity v0.8.12, optimizer 200 runs), which held ≈**40,181,847 GYMNET** (`0x3a0d9d7764FAE860A659eb96A500F1323b411e68`) of pooled stake/rewards. PeckShield: **"the bug is due to the lack of caller verification, which is exploited to increase the balance without making any payment. This allows the hacker to create fake deposits to the contract, which are processed despite the attacker not spending any coins. The hacker can then simply withdraw their balance of falsely credited deposits."** In the registry's reproduction, the attacker calls **`depositFromOtherContract()`** (a deposit path intended to be called by another Gym contract after transferring tokens in) **without transferring any tokens** — it **mints the stake position without a `transferFrom` on the caller** — and then withdraws: **8,000,000 GYMNET drained** from the pool's own reserves (PeckShield/BlockSec). The live exploiter `0xb2c035eee03b821cbe78644e5da8b8eaa711d2e5` (funded via Tornado Cash, example tx `0x8432c1…`) swapped the stolen GYMNET into **~7.5k BNB** (~$2.1M at the time): **2k BNB (~$570k) sent to Tornado Cash**, **3k BNB (~$855k) remained on the BSC address**, and **2.5k BNB swapped to 387 ETH (~$700k) and bridged to Ethereum**. GYMNET fell ~**90%** as the attacker dumped, later recovering to ~70% of pre-hack price. The project had been audited by **CertiK and PeckShield in May**, but the faulty code was introduced **two days before** the hack. The registry PoC runs at block 18,501,049 with a PoC harness pinning Solidity 0.8.10. (This is **not** the 10 April 2022 `LiquidityMigrationV2` hack — that is a separate entry, `2022-04-Gym_1_exp`.)

| Field | Value |
|---|---|
| Date | 8 June 2022 (fork block **18,501,049**) |
| Chain / block | BSC |
| Vulnerable contract | `GymSinglePool` impl `0x0288FBA0BF19072d30490A0F3C81cD9B0634258a` behind proxy `0xA8987285E100A8b557F06A7889F79E0064b359f2` (Solidity v0.8.12, optimizer 200 runs) — `depositFromOtherContract()` missing token transfer/caller verification |
| Stolen asset | GYMNET `0x3a0d9d7764FAE860A659eb96A500F1323b411e68`; victim: the proxy itself, holding ≈**40,181,847 GYMNET** |
| Attacker | live exploiter `0xb2c035eee03b821cbe78644e5da8b8eaa711d2e5`; PoC uses `address(this)` (any EOA can call) |
| Attack tx | live example tx `0x8432c1…` (BSC) |
| Loss | **8,000,000 GYMNET** drained from the pool (~**$1.5–1.9M** at spot; live converted to **~7.5k BNB ≈ $2.1M**) |
| Bug class | Missing `transferFrom`-in on deposit + self-approval → unbacked stake position, withdrawable as a free token mint against the pool's reserves |

## Sources (analysis articles)

1. **Rekt** — *Gym Network — REKT* (10 June 2022) — <https://rekt.news/gymnet-rekt>
2. **PeckShield** — alert on the Gym Network exploit, 8 June 2022 (quoted in the Rekt article)

> The section below is a full English rewrite of the Rekt article (facts, figures and addresses preserved; wording are our own).

---

## 1. Rekt — "Gym Network — REKT" (rewrite)

**Gym Network offers "a perfect workout for your tokens" but has pushed itself to failure, losing $2.1M.** A recently introduced feature led to a loss of **$2.1M** from the project, crashing the price of GYMNET as the stolen tokens were sold off. The official announcement states that the team has already fixed the issue and plans to recover losses. **The project's two audits were completed last month.** The BSC-based yield aggregator, built on top of Alpaca Finance, introduced a vulnerable **"Claim and Pool"** feature in its updated **Single Pool Contract** two days ago.

**PeckShield states:** "The bug is due to the **lack of caller verification**, which is exploited to increase the balance without making any payment." This allows the hacker to create **fake deposits** to the contract, which are processed despite the attacker not spending any coins. The hacker can then simply **withdraw their balance of falsely credited deposits**.

**Exploiter's address:** `0xb2c035eee03b821cbe78644e5da8b8eaa711d2e5`. **Example exploit tx:** `0x8432c1…`. The attacker was funded via **Tornado Cash**, and their exploit contracts swapped the stolen GYMNET into a total of **~7.5k BNB**: **2k BNB (~$570k) sent to Tornado Cash**; **3k BNB (~$855k) remained on the exploiter's BSC address**; **2.5k BNB swapped to 387 ETH (~$700k) and bridged to an ETH address**. Gym Network quickly confirmed the source of the vulnerability, posting a message in their Telegram group. Although **GYMNET dropped ~90%** as the exploiter dumped the stolen tokens, it has since recovered to ~70% of its pre-hack price. The project was audited by both **CertiK and PeckShield in May**, however the faulty code was introduced **two days ago**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-Gym_2_exp` reproduces the bug at **BSC block 18,501,049**:

- The PoC calls **`depositFromOtherContract()`** on the `GymSinglePool` proxy `0xA8987285E100A8b557F06A7889F79E0064b359f2` (impl `0x0288FBA0BF19072d30490A0F3C81cD9B0634258a`) **without transferring GYMNET in**; the contract credits a stake position without any `transferFrom`, and the attacker immediately withdraws — draining **8,000,000 GYMNET** from the pool's ≈40,181,847 GYMNET reserve. GYMNET spot at the fork block was ≈0.000674 WBNB ≈ $0.194/token (≈$1.5–1.9M nominal).
- Live: exploiter `0xb2c035eee03b821cbe78644e5da8b8eaa711d2e5`, funded via Tornado Cash, tx `0x8432c1…`; proceeds ~7.5k BNB (2k BNB to Tornado, 3k BNB held, 2.5k BNB → 387 ETH bridged); GYMNET −90%.
- Registry notes: `GymSinglePool` Solidity v0.8.12, optimizer 200 runs; a "Claim and Pool" feature added two days before the attack (audits in May did not cover it).
