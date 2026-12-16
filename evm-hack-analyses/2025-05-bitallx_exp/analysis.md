# 2025-05 — BitallxSC (BSC): public `BitallxPayOut(token, wallet[], amount[], totalSendAmount)` checks allowance/balance only against **`totalSendAmount`** and never against **`sum(amount[])`** — pass `totalSendAmount = 0` and `amount = [contract's whole USDT balance]`: transferFrom(you→you, 0) passes, payout sends the treasury: 2,029.47 USDT

**Incident summary:** `BitallxSC` (`0xa5f3728767F834C591eE99C8C5854b752F39C385`, BSC, `v0.8.30`, optimizer 1 run 200) is a thin BEP-20 payout/treasury contract holding ~**2,029.47 USDT** (at `0x55d398326f99059fF775485246999027B3197955`) intended to back `claimReward` and payouts. Alongside an `onlyPublisher` `claimReward(wallet, amount)` and an `onlyOwner` `verifyCTreasury(...)` sweep, it exposes **`BitallxPayOut(tokencontract, wallet[], amount[], totalSendAmount)`** — a public, unguarded batch-payout helper. Its checks are array-length match, `allowance(msg.sender, this) >= totalSendAmount`, `balanceOf(msg.sender) >= totalSendAmount`; then `transferFrom(msg.sender, …)` **and it pays out each `amount[i]` from the contract's own balance**. It **never checks that `sum(amount[]) == totalSendAmount`** (missing validation / missing check, missing auth). The fatal assumption is "deposit-then-distribute": that funds it pays out are always funded by the caller's `totalSendAmount`.

Attack (BSC, fork block **49,758,338**, **May 2025**, tx `0x1fe893e4d8370a8d6da590b32f66bd032217bac2e56bd2bf0de2a9df9c7117dd`; attacker EOA `0xF499F7a82De632CFd194025A51C88d1b44C8155e`, contract `0x81e631FaC80CdaC59b1A5BBC5667AaaCB238965F`):
1. calls `BitallxPayOut(USDT, [attackContract], [victimBalance], 0)`;
2. `totalSendAmount = 0` passes both `allowance >= 0` and `balanceOf >= 0`; `transferFrom(msg.sender, …, 0)` is a no-op;
3. payout loop transfers the per-recipient `amount[]` = the contract's entire **2,029.47 USDT** to the attacker.

**Loss: 2,029.47 USDT.** Bug class: **public, unguarded payout function checks allowance/balance only against `totalSendAmount` but never that the per-recipient `amount[]` sums are bounded by `totalSendAmount`**.

| Field | Value |
|---|---|
| Date | May 2025 (fork block **49,758,338**) |
| Chain / block | BSC |
| Vulnerable contract | `BitallxSC` `0xa5f3728767F834C591eE99C8C5854b752F39C385` (v0.8.30) |
| Attacker | EOA `0xF499F7a8…155e` / contract `0x81e631Fa…965F` |
| Attack tx | `0x1fe893e4d8370a8d6da590b32f66bd032217bac2e56bd2bf0de2a9df9c7117dd` |
| Loss | **2,029.47 USDT** |
| Bug class | `totalSendAmount` vs `sum(amount[])` mismatch |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-bitallx_exp/bitallx_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "bitallx_exp" (rewrite)

`BitallxPayOut(USDT, [attacker], [victimBalance], 0)` → checks pass at 0 → pays out 2,029.47 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-bitallx_exp` forks BSC at block **49,758,338**:

- PoC: **2,029.473999999999986e18 wei (~2,029.47 USDT)** (tx `0x1fe893e4…17dd`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation · vuln/logic/missing-check`.
