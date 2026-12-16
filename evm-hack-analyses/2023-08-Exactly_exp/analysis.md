# 2023-08 — Exactly Protocol: `DebtManager`'s `safePermit` only checks the nonce increments **on the `market` address you pass in** — deploy a fake market whose `permit()` bumps the nonce, send a zeroed unsigned permit, and `_msgSender` becomes any victim; drive `crossDeleverage()` to seize their collateral: +2,549,709 USDC in exaUSDC (~$7.3M total)

**Incident summary:** **`DebtManager`** (impl `0x16748Cb753A68329cA2117a7647aA590317EbF41`, proxy `0x675d410dcf6f343219AAe8d1DDE0BFAB46f52106`, Solidity 0.8.17) is a periphery helper performing leverage/deleverage/roll **for an account** tracked in an internal `_msgSender` variable. Several entry points accept a `Permit` struct naming an arbitrary `account` and set `_msgSender = permit.account` after `safePermit` (lines 759-772). The fatal assumption: **a succeeding `safePermit` is treated as proof `account` authorized the operation** — but the `Market` whose `permit` is called is chosen by the same caller via the `market` argument. Pass a **fake Market you deploy** whose `permit()` merely bumps a nonce, and `safePermit`'s only check (`nonceAfter == nonceBefore + 1`) passes with a **zeroed, unsigned permit** (`deadline = 0, v = 0, r = 0, s = 0`).

Attack (Optimism, fork block **108,375,557**, **18 August 2023**, tx `0x3d6367de5c191204b44b8a5cf975f257472087a9aadc59b5d744ffdef33a520e`; attacker EOA `0x3747dbbcb5c07786a4c59883e473a2e38f571af9`, contract `0x6dd61c69415c8ecab3fefd80d079435ead1a5b4d`; exaUSDC market `0x81C9A7B55A4df39A9B7B5F781ec0e53539694873` + 8 borrower accounts):
1. fake market + zeroed permit → `_msgSender` = victim;
2. drive **`crossDeleverage()`** (lines 344-388) against the victim's real exaUSDC position, routing the swap through a fake-token/USDC Uniswap V3 pool the attacker controls;
3. withdraw the victim's collateral to the attacker: USDC **553,828.81 → 3,103,537.98**, **+2,549,709.17 USDC** in this slice; **~$7.3M** across all Exactly markets.

**Loss: ~$7.3M total (+2.55M USDC in PoC).** Bug class: **broken authentication — spoofable `permit`-driven `_msgSender` allows arbitrary impersonation; downstream collateral seizure**.

| Field | Value |
|---|---|
| Date | August 18, 2023 (fork block **108,375,557**) |
| Chain / block | Optimism |
| Vulnerable contract | `DebtManager` impl `0x16748Cb753A68329cA2117a7647aA590317EbF41` (proxy `0x675d410d…2106`, Solidity 0.8.17) |
| Victim contracts | exaUSDC Market `0x81C9A7B5…4873` + 8 borrower accounts |
| Attacker | EOA `0x3747dbbc…1af9` / contract `0x6dd61c69…5b4d` |
| Attack tx | `0x3d6367de5c191204b44b8a5cf975f257472087a9aadc59b5d744ffdef33a520e` |
| Loss | **+2,549,709.17 USDC (~$7.3M total)** |
| Bug class | Fake-market `safePermit` → arbitrary `_msgSender` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Exactly_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Exactly_exp" (rewrite)

Fake market `permit()` bumps nonce → zeroed permit passes → `_msgSender` = victim → `crossDeleverage()` → **+2,549,709.17 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-Exactly_exp` forks Optimism at block **108,375,557**:

- PoC: USDC 553,828.81 → 3,103,537.98; 8 victims (tx `0x3d6367de…520e`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition`.
