# 2023-09 — DAppSocial: `withdrawTokensWithAlt` **increases** the depositor ledger instead of decreasing it — the balance goes `0 → −1e6` (a credit, not a debit), so `withdrawTokens(entire contract balance)` drains every other depositor: 10,335.88 USDT + 6,592.36 USDC (~$16K)

**Incident summary:** **`DAppSocial`** (`0x319Ec3AD98CF8b12a8BE5719FeC6E0a9bb1ad0D1`, unverified 0.8.x) is a token escrow: users `depositTokens` to credit an internal ledger, `withdrawTokens` to pull back, and a delegated path lets account A `lockTokens(altAccount, length)` so the alt can call `withdrawTokensWithAlt(token, A, amount)`. The flaw is in **`withdrawTokensWithAlt`**: instead of **decreasing** the depositor's ledger when tokens leave, it **increases** it (a sign flip). The trace shows the ledger going **negative by exactly the withdrawn amount** (`0 → −1,000,000` for a `1e6` withdraw) — the contract now believes the depositor is *owed* more. With the ledger inverted, `withdrawTokens` happily sends the entire escrow balance.

Attack (Ethereum mainnet, fork block **18,048,982**, September 2023, tx `0xbd72bccec6dd824f8cac5d9a3a2364794c9272d7f7348d074b580e3c6e44312e`; attacker EOA `0x7d9bc45a9abda926a7ce63f78759dbfa9ed72e26`, contract `0xe897c0f9443785f8d4f0fa6e92a81066b3fbfee2` + helper `0xa8c6e7352b13815f6bfa87c7ffaaa6e3a7bfa849`; only 5 USDT + 5 USDC seed capital):
1. deposits `2e6` of a token (USDT, then USDC);
2. `lockTokens(attackerEOA, 0)` from the helper, registering the alt relationship;
3. calls `withdrawTokensWithAlt(token, helper, 1e6)` — pulls `1e6` out **and** the inverted update drives the ledger to `−1e6`;
4. calls `withdrawTokens(token, <entire contract balance>)` — drains **10,335.88 USDT** and **6,592.36 USDC**;
5. forwards loot to the EOA, `selfdestruct`s the helper → **10,339.88 USDT + 6,596.36 USDC ≈ $16K**.

**Loss: ~$16K (10,335.88 USDT + 6,592.36 USDC).** Bug class: **sign-flip/inverted accounting — withdrawal adds to the user balance ledger instead of subtracting**.

| Field | Value |
|---|---|
| Date | September 2023 (fork block **18,048,982**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DAppSocial` `0x319Ec3AD98CF8b12a8BE5719FeC6E0a9bb1ad0D1` (unverified) |
| Stolen tokens | USDT `0xdAC17F95…1ec7`, USDC `0xA0b86991…eB48` |
| Attacker | EOA `0x7d9bc45a…2e26` / contract `0xe897c0f9…fee2` |
| Attack tx | `0xbd72bccec6dd824f8cac5d9a3a2364794c9272d7f7348d074b580e3c6e44312e` |
| Loss | **10,335.88 USDT + 6,592.36 USDC (~$16K)** |
| Bug class | Inverted ledger in `withdrawTokensWithAlt` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DAppSocial_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DAppSocial_exp" (rewrite)

`withdrawTokensWithAlt` credits ledger instead of debiting → `withdrawTokens(all)` drains escrow → **~$16K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-DAppSocial_exp` forks Ethereum at block **18,048,982**:

- PoC: ledger `0 → −1e6`; drained 10,335.88 USDT + 6,592.36 USDC (tx `0xbd72bcce…312e`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/arithmetic/underflow`.
