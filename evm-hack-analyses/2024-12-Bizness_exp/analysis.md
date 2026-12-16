# 2024-12 — Bizness Locker (Base): `_feeHandler` **refunds overpaid ETH with a raw `.call` *before* `splitLock` has decremented the original lock's `amount`**, and the Locker has **no reentrancy guard** — the refund callback's `receive()` re-enters `withdrawLock(11)` while the lock still shows its full amount: 4,412,545.597 BIZNESS double-claimed (~$15.7K)

**Incident summary:** The Bizness **`Locker`** (`0xD6A7Cfa86A41b8f40B8DFeb987582A479EB10693`, Base, Solidity v0.8.26, optimizer 1 run, UUPS-upgradeable; token **BIZNESS** `0xF3a605573B93Fd22496f471A88AE45F35C1df5A7`) lets anyone lock ERC20/NFT until an `unlockTime`; each lock is a struct (src_Locker.sol:17-24). **`splitLock`** carves a portion of an existing lock into a new lock, charging a flat ETH fee through `_feeHandler` — and `_feeHandler` **refunds any overpaid ETH to the caller with a raw `.call`** *before* `splitLock` has updated the original lock's `amount` (118-119, 158-160). The Locker has **no reentrancy guard** — a checks-effects-interactions violation.

Attack (Base, block **24,282,214** (forked at **24,282,213**), **Dec 28, 2024**, tx `0x984cb29cdb4e92e5899e9c94768f8a34047d0e1074f9c4109364e3682e488873`; attacker EOA `0x3cc1edd8a25c912fcb51d7e61893e737c48cd98d`, contract `0x0F30AE8f41a5d3Cc96abd07Adf1550A9A0E557b5`):
1. owns an already-unlocked lock (id 11) holding **4,412,545.597 BIZNESS** (PoC seeds this by `transferLock`-ing the live lock to the attack contract);
2. calls `splitLock(11, amount − 1, unlockTime)` and **overpays the 0.01 ETH fee by 0.001 ETH**;
3. `_feeHandler` pays 0.01 ETH to treasury, then refunds 0.001 ETH to the attacker — invoking its `receive()`;
4. inside `receive()`, while lock 11 still shows the **full** `amount` and `withdrawn == false`, it re-enters **`withdrawLock(11)`** — all checks pass (past unlockTime, caller is beneficiary) — and **transfers the full 4,412,545.597 BIZNESS** out, then marks it withdrawn;
5. when the refund returns, `splitLock` resumes at `_lock.amount -= _newAmount` and **creates a brand-new lock (id 12)** crediting the attacker with `amount − 1` BIZNESS;
6. result: `amount` in hand **and** a fresh lock for another `amount − 1` — ~**4,412,545.597 BIZNESS (~$15.7K)** duplicated from every other user's deposits in the shared vault (it held 253,392,136 BIZNESS).

**Loss: ~$15.7K.** Bug class: **reentrancy via ETH-refund callback — checks-effects-interactions violation in `splitLock`**.

| Field | Value |
|---|---|
| Date | Dec 28, 2024 (block **24,282,214**) |
| Chain / block | Base |
| Vulnerable contract | `Locker` impl `0xD6A7Cfa86A41b8f40B8DFeb987582A479EB10693` (v0.8.26) |
| Token | BIZNESS `0xF3a605573B93Fd22496f471A88AE45F35C1df5A7` |
| Attacker | EOA `0x3cc1edd8…d98d` / contract `0x0F30AE8f…57b5` |
| Attack tx | `0x984cb29cdb4e92e5899e9c94768f8a34047d0e1074f9c4109364e3682e488873` |
| Loss | **4,412,545.597 BIZNESS (~$15.7K)** |
| Bug class | Reentrancy in `splitLock` refund |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Bizness_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Bizness_exp" (rewrite)

Overpay fee → refund `.call` re-enters `withdrawLock(11)` → full amount out while `splitLock` still creates lock 12.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-Bizness_exp` forks Base at block **24,282,213**:

- PoC: +4,412,545.597397598114138189 BIZNESS withdrawn + lock 12 for 4,412,545.597…188 (tx `0x984cb29c…8873`).
- Registry notes: classes `vuln/reentrancy/single-function`.
