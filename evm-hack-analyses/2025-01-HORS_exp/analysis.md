# 2025-01 — HORS (BSC): an unverified helper custodian exposes `0xf78283c7(token, recipient, lpToken)` with **no access control** — it approves `recipient` to spend the helper's entire `lpToken` balance and then calls `recipient.addLiquidity(...)` — an arbitrary external call into the fully attacker-controlled recipient: 14.80 WBNB

**Incident summary:** The HORS project deployed a helper contract at `0x6f3390c6C200e9bE81b32110CE191a293dc0eaba` (BSC, **UNVERIFIED**, three external selectors `0x7494d122`, `0xc1459c03`, `0xf78283c7`) that **custodied the LP tokens** of the HORS/WBNB PancakeSwap v2 pair `0xd5868B2e2B510A91964AbaFc2D683295586A8C70` (HORS "Horse Coin" `0x1Bb30f2AD8Ff43BCD9964a97408B74f1BC6C8bc0`, hand-rolled ERC20, HORS.sol:46-68). Selector **`0xf78283c7`** takes three caller-supplied addresses `(token, recipient, lpToken)` and, with **no access control and no validation of caller or recipient**: (1) approves `recipient` to spend the helper's **entire** `lpToken` balance (`lpToken.balanceOf(helper) = 70,710,678,118,654,752,440,083,436`), then (2) calls **`recipient.addLiquidity(lpToken, token, lpBalance, 0, lpBalance, 0, helper, deadline)`** — an external call into a **fully attacker-controlled** address. Class: missing access control + arbitrary external callback into an attacker-supplied address that is first granted token approval.

Attack (BSC, block **45,587,949** (fork **45,587,948**), **Wed 8 Jan 2025 14:04:41 UTC**, tx `0xc8572846ed313b12bf835e2748ff37dacf6b8ee1bab36972dc4ace5e9f25fed7`; attacker EOA `0x8Efb9311700439d70025d2B372fb54c61a60d5DF`, contract `0x75ff620FF0e63243e86b99510cDbaD1D5e76524E`; PancakeSwap v3 flash `0x172fcD41E0913e95784454622d1c3724f546f849` 0.1 WBNB):
1. calls `0xf78283c7` with its own contract as `recipient`; the helper approves it for the full LP balance and calls `recipient.addLiquidity(...)`;
2. the attacker's `addLiquidity` hook simply `transferFrom(helper → attacker, lpBalance)` — taking all the LP tokens;
3. redeems via PancakeRouter (`removeLiquidity` → `pair.burn`) for HORS + **14.799349453861436868 WBNB**; repays the 0.1 WBNB flash; keeps ~14.8 WBNB (~$10.4K) — the entire HORS/WBNB liquidity.

**Loss: 14.799 WBNB (~$10.4K).** Bug class: **missing access control + arbitrary external callback into an attacker-supplied address that is first granted token approval**.

| Field | Value |
|---|---|
| Date | 8 Jan 2025 (block **45,587,949**) |
| Chain / block | BSC |
| Vulnerable contract | Helper `0x6f3390c6C200e9bE81b32110CE191a293dc0eaba` (unverified) |
| Victim pool | HORS/WBNB pair `0xd5868B2e2B510A91964AbaFc2D683295586A8C70` |
| Token | HORS `0x1Bb30f2AD8Ff43BCD9964a97408B74f1BC6C8bc0` |
| Attacker | EOA `0x8Efb9311…d5DF` / contract `0x75ff620F…524E` |
| Attack tx | `0xc8572846ed313b12bf835e2748ff37dacf6b8ee1bab36972dc4ace5e9f25fed7` |
| Loss | **14.799 WBNB (~$10.4K)** |
| Bug class | Unprotected `0xf78283c7` + callback |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HORS_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HORS_exp" (rewrite)

Call `0xf78283c7` with own contract → helper approves LP and calls back → `transferFrom` LP → removeLiquidity.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-HORS_exp` forks BSC at block **45,587,948**:

- PoC: helper LP balance 70,710,678,118,654,752,440,083,436; **+14.799349453861436868 WBNB** (tx `0xc8572846…fed7`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/dependency/unsafe-external-call`.
