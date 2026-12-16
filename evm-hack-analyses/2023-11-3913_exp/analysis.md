# 2023-11 — 3913 (T3913): a transfer **to** a pair runs `burnPairs()` moving 15/100000 × intervals of the pair's balance into six smart vaults, and a transfer **from** a pair pays the recipient's inviter **6% of the amount out of `_smartVault_invite`** — donate to the pair, `skim()` (pair→helper fires the bonus), pull the tokens back: the balance grows 650.5e27 → 873.3e27 for free, +31,354.82 BUSD

**Incident summary:** **`3913` (`T3913`)** (`0xd74F28c6E0E2c09881Ef2d9445F158833c174775`, Solidity v0.8.10, opt 200) is a deflationary MLM/dividend token whose `_transfer` (lines 909-995) wires three payouts onto plain ERC20 transfers: (1) **LP auto-burn** — any transfer **to** a pair calls `burnPairs()` (853-891), moving a slice (`15/100000 × intervals`) of the pair's `_balances` into six SmartVaults, the largest `_smartVault_invite` (`0x570C19331c1B155C21ccD6C2D8e264785cc6F015`); (2) **invite bonus** — any transfer **from** a pair calls `_inviteBonus(to, amount)` (997-1007), paying the recipient's inviter **6%** (`_inviteRate = 600 / RBASE`) of the transferred amount **out of `_smartVault_invite`**; (3) `balanceOf(pair)` returns the pair's real `_balances` (pairs exempt from `burnAmount`, line 683), so a donation makes the pair's balance exceed its reserve and Pancake `pair.skim(to)` ships the surplus out — re-entering `_transfer(pair → to)` and firing the invite bonus **again**.

Attack (BSC, block **33,132,467**, **2 November 2023**, tx `0x8163738d6610ca32f048ee9d30f4aa1ffdb3ca1eddf95c0eba086c3e936199ed`; attacker EOA `0xb29f18b89e56cc0151c7c17de0625a21018d8ae7`, contract `0x783fbea45b32eaaa596b44412041dd1208025e83`; BUSD/3913 pair `0x715762906489D5D671eA3eC285731975DA617583`, secondary 9419/3913 pair `0xd6d66e1993140966e6029815eDbB246800928969`):
1. each cycle: donate the whole 3913 balance into the pair (fires `burnPairs()` → tops up `_smartVault_invite`), then `pair.skim(helper)` — the pair→helper transfer fires `_inviteBonus`, paying the attacker +6% from the invite vault — then pull the tokens back;
2. the invite vault refills from the same flow, so the attacker's balance grows every cycle: **650.5e27 → 873.3e27** over ~10 iterations;
3. dumps into the BUSD pool → final BUSD **31,354.821282527587092356**, **+31,354.82 BUSD (~$31.4K)** (one of several attack txs).

**Loss: ~$31.4K (31,354.82 BUSD).** Bug class: **broken token accounting — permissionless mint-equivalent via `skim()`-triggered invite bonus + LP burn**.

| Field | Value |
|---|---|
| Date | Nov 2, 2023 (block **33,132,467**) |
| Chain / block | BSC |
| Vulnerable contract | `3913` (`T3913`) `0xd74F28c6E0E2c09881Ef2d9445F158833c174775` (v0.8.10, opt 200) |
| Victim pool | BUSD/3913 pair `0x715762906489D5D671eA3eC285731975DA617583` |
| Invite vault | `_smartVault_invite` `0x570C1933…F015` |
| Attacker | EOA `0xb29f18b8…8ae7` / contract `0x783fbea4…5e83` |
| Attack tx | `0x8163738d6610ca32f048ee9d30f4aa1ffdb3ca1eddf95c0eba086c3e936199ed` |
| Loss | **+31,354.82 BUSD** |
| Bug class | `skim()` invite-bonus feedback loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *3913_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "3913_exp" (rewrite)

Donate → `skim(helper)` fires 6% invite bonus from vault → refill loop → 650.5e27 → 873.3e27 → **+31,354.82 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-3913_exp` forks BSC at block **33,132,467**:

- PoC: final BUSD 31,354,821,282,527,587,092,356 = **31,354.82 BUSD** (tx `0x8163738d…99ed`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/incorrect-state-transition`.
