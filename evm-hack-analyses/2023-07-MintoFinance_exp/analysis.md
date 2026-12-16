# 2023-07 — Minto Finance: `ReferralCrowdsale.buyTokens()` never validates `paymentToken` on the `manualPrice` path — pass your own contract as the token, price 12,100 "USDT" at 0.83/BTCMT, receive 14,724.10 BTCMT **before** the no-op `transferFrom` returns true: +9,682.2 USDT

**Incident summary:** **`ReferralCrowdsale`** (transparent proxy `0xDbF1C56b2aD121Fe705f9b68225378aa6784f3e5`, impl `0x0d116ed40831fef8e21ece57c8455ae3b1e4041b`, Solidity v0.8.16, opt 200) sells BTCMT for stables. `buyTokens` computes the BTCMT amount with `getPrice`, **sends the BTCMT to the buyer first**, and only afterwards pulls payment via `safeTransferFrom(payToken, msgSender, this, payAmount)` (lines 2500-2514) — but it **never validates `paymentToken` on the `manualPrice` price path**. When `dexInfo.manualPrice > 0` the code goes straight to `_buy(purchaseParams.paymentToken, …)` with no `paymentsTokens.contains(payToken)` check (lines 2137-2145); that whitelist only exists on the `else` branch (2155-2159).

Attack (BSC, block **30,214,253**, **2023-07-23 12:36:35 UTC**, tx `0x53be95dc8ffbc80060215133f76f48df35deef3cd7e1803e24b1e2f8aa53440b`; attacker EOA `0xc5001f60db92afcc23177a6c6b440a4226cb58bf`, contract `0xba91db0b31d60c45e0b03e6d515e45fcabc7b1cd`):
1. sets `paymentToken` = **their own contract**, whose `transferFrom(...)` merely `return true` without moving funds;
2. prices `12,100 "USDT"` at the admin `manualPrice` 0.83 USDT/BTCMT ⇒ **14,578.31 BTCMT**;
3. 1% referral bonus ⇒ **14,724.10 BTCMT** sent to the attacker; the "collection" call is a no-op;
4. dumps BTCMT (`0x410a5654…9567`) into the PancakeSwap V3 BTCMT/USDT 0.01% pool `0x11bd737757B86c16646313FdF9e86681dd3F065F` for **9,682.2 USDT (~$9.68K)**.

**Loss: ~$9.68K (14,724.1 BTCMT → 9,682.2 USDT).** Bug class: **missing input validation — unvalidated attacker-controlled `paymentToken` + send-before-collect ordering ⇒ free token minting**.

| Field | Value |
|---|---|
| Date | 2023-07-23 12:36:35 UTC (block **30,214,253**) |
| Chain / block | BSC |
| Vulnerable contract | `ReferralCrowdsale` proxy `0xDbF1C56b2aD121Fe705f9b68225378aa6784f3e5` (impl `0x0d116ed4…041b`, v0.8.16, opt 200) |
| Token / pool | BTCMT `0x410a5654…9567`; PancakeSwap V3 BTCMT/USDT `0x11bd7377…065F` |
| Attacker | EOA `0xc5001f60…58bf` / contract `0xba91db0b…b1cd` |
| Attack tx | `0x53be95dc8ffbc80060215133f76f48df35deef3cd7e1803e24b1e2f8aa53440b` |
| Loss | **+9,682.2 USDT (~$9.68K)** |
| Bug class | Fake `paymentToken` on manualPrice path |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MintoFinance_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MintoFinance_exp" (rewrite)

Fake payment token `transferFrom` returns true → 14,724.10 BTCMT for free → dump in V3 pool → **9,682.2 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-MintoFinance_exp` forks BSC at block **30,214,253**:

- PoC: 12,100 "USDT" × 0.83 + 1% → **14,724.10 BTCMT** → **9,682.2 USDT** (tx `0x53be95dc…440b`).
- Registry notes: classes `vuln/input-validation/missing · vuln/logic/incorrect-order-of-operations`.
