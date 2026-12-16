# 2023-11 — TrustPad `LaunchpadLockableStaking`: `receiveUpPool` increments the global counter **only the first time** an account locks, while `withdraw` decrements it **every call** — loop `receiveUpPool(self, X)` + `withdraw(self, X)` 30× to drive the counter down, open a 1-wei lock, call `stakePendingRewards()` and the desynced accounting awards a fictitious balance drawn from the real reward reserve: ~$155K

**Incident summary:** **`LaunchpadLockableStaking`** (Transparent proxy `0xE613c058701C768E0d04D1bf8e6a6dc1a0C6d48A`, impl `0x129F4ac8…7657`, Solidity v0.8.2) is the staking/IDO-allocation pool behind TrustPad, holding **TPAD** (`0xADCFC6bf853a0a8ad7f9Ff4244140D10cf01363C`, v0.8.4). It exposes an "up-pool" credit path **`receiveUpPool(account, amount)`** which pulls `amount` TPAD from the caller and registers a lock for `account`, and a matching **`withdraw(amount)`** which returns the TPAD and removes the lock. The pool keeps a global accounting counter (storage slot 216) that participates in reward apportionment — and the two functions are **not symmetric** with respect to it: `receiveUpPool` increments the counter **only the first time** a given account opens a lock (`userInfo.amount`: 0 → amount), whereas `withdraw` decrements it **every single time** it is called.

Attack (BSC, fork 33,260,104 → attack block **33,260,391**, **Nov 6, 2023**, tx `0x191a34e6c0780c3d1ab5c9bc04948e231d742b7d88e0e4f85568d57fcdc03182`; attacker EOA `0x1a7b15354e2F6564fcf6960c79542DE251cE0dC9`, contract `0x1694d7faBF3b28F11D65DEeB9F60810daa26909a`; funded with just 0.02 BNB → ~41.3 TPAD):
1. loops `receiveUpPool(self, X)` → `withdraw(self, X)` — the same TPAD in and out — **30 times**: balance unchanged each cycle, global counter driven down by one per cycle → reward bookkeeping badly out of sync;
2. opens one final **1-wei lock** and calls `stakePendingRewards()`;
3. the desynced accounting awards a fictitious balance the attacker withdraws against the contract's real **29,420,091.579 TPAD** reward reserve → net capital cost ≈ 0 (gas + seed), loss ~**$155K**.

**Loss: ~$155K (TPAD reward reserve).** Bug class: **stateful reward-accounting desync (asymmetric deposit/withdraw counter) → reward-pool theft**.

| Field | Value |
|---|---|
| Date | Nov 6, 2023 (blocks **33,260,104 → 33,260,391**) |
| Chain / block | BSC |
| Vulnerable contract | `LaunchpadLockableStaking` proxy `0xE613c058…d48A` (impl `0x129F4ac8…7657`) |
| Reward token | TPAD `0xADCFC6bf853a0a8ad7f9Ff4244140D10cf01363C` |
| Attacker | EOA `0x1a7b1535…0dC9` / contract `0x1694d7fa…909a` |
| Attack tx | `0x191a34e6c0780c3d1ab5c9bc04948e231d742b7d88e0e4f85568d57fcdc03182` |
| Loss | **~$155K (TPAD reserve)** |
| Bug class | Counter desync in `receiveUpPool`/`withdraw` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TrustPad_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TrustPad_exp" (rewrite)

30× `receiveUpPool`/`withdraw` counter drain → 1-wei lock → `stakePendingRewards()` → withdraw from 29.42M TPAD reserve.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-TrustPad_exp` forks BSC at block **33,260,104**:

- PoC: final pool balance **29,420,091.579 TPAD**; net capital ≈ 0 (tx `0x191a34e6…3182`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/reward-calculation`.
