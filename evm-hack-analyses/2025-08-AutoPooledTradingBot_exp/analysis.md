# 2025-08 — AutoPooledTradingBot (ETH): `withdrawInvestment()` reduces only `user.totalWithdrawn` and **never burns `user.shares`**, while `emergencyWithdrawAll()` pays from `shares` — deposit once, withdraw twice: 0.1522 ETH

**Incident summary:** `AutoPooledTradingBot` (`0x879e993e2E37DE3b47F38C13858e1f337D51448B`, Ethereum, v0.8.24, optimizer 200, not a proxy) is an ETH "auto-trading pool": `deposit(referrer)` computes shares via `_calculateShares(msg.value)` (`ethAmount * totalShares / totalETH`, or `ethAmount` for the first depositor), grows `tradingPool.totalETH/totalShares`, and credits `user.shares`, `user.totalInvested` (:2730-2741 struct, :2820-2906). Two exit paths exist: `withdrawInvestment()` (earnings withdrawal capped at 90%) and `emergencyWithdrawAll()`. **The fatal design error: the two paths bookkeep against disjoint state — `withdrawInvestment()` computes its payout from `user.totalInvested` / `user.totalWithdrawn` only, never burns `user.shares`, never decrements `tradingPool.totalShares`, so `emergencyWithdrawAll()` then pays the same position again** (incorrect state transition / state update / missing validation).

Attack (Ethereum mainnet, fork block **23,160,803**, **2025-08**, tx `0x9ec3fb4ac39e179c6a4f5323f2f757faca7b71718fc9f752153387c9204cee3d`; attacker EOA `0x8A6ce2d90EE1199F815628970a90dF73e12B5057`, contract `0xe033880fed8A54C1F37230cC3b25aCFB1c9d4185`; WETH-SPX Uni V2 pair flash 0.192 ETH):
1. flash-borrows **0.192 ETH**;
2. deposits it, then calls `withdrawInvestment()` and `emergencyWithdrawAll()` back-to-back, getting paid twice for the same shares;
3. repays the flash swap (0.192577 ETH incl. 0.3% fee);
4. net **0.152158266800401203 ETH** (on-chain 0.15198 ETH).

**Loss: 0.1522 ETH.** Bug class: **two withdrawal paths operate on disjoint accounting: `withdrawInvestment` never burns shares, so the same position is paid twice**.

| Field | Value |
|---|---|
| Date | 2025-08 (fork block **23,160,803**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AutoPooledTradingBot` `0x879e993e2E37DE3b47F38C13858e1f337D51448B` (v0.8.24) |
| Attacker | EOA `0x8A6ce2d9…5057` / contract `0xe033880f…4185` |
| Attack tx | `0x9ec3fb4ac39e179c6a4f5323f2f757faca7b71718fc9f752153387c9204cee3d` |
| Loss | **0.1522 ETH** |
| Bug class | Double withdrawal without burning shares |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-AutoPooledTradingBot_exp/AutoPooledTradingBot_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "AutoPooledTradingBot_exp" (rewrite)

Flash 0.192 ETH → deposit → `withdrawInvestment()` + `emergencyWithdrawAll()` → paid twice → 0.1522 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-AutoPooledTradingBot_exp` forks Ethereum at block **23,160,803**:

- PoC: **0.152158266800401203 ETH** (on-chain 0.15198 ETH) (tx `0x9ec3fb4a…ee3d`).
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/logic/state-update · vuln/logic/missing-validation`.
