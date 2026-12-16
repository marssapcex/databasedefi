# 2025-01 — Mosca (BSC): `exitProgram()` pays `user.balance + user.balanceUSDT + user.balanceUSDC` in real stablecoins but resets **only `user.balance = 0`** — `balanceUSDC`/`balanceUSDT` are never zeroed, so one `buy(1000 USDC)` credit of 985.22 is paid out (~986.78 USDC) on every `exitProgram()` loop: ~11,198 USDC

**Incident summary:** **`Mosca`** (`0x1962b3356122d6A56f978e112d14f5E23a25037D`, BSC, Solidity v0.8.20, optimizer 200) is an MLM-style "citizenship" program keeping per-user internal balances `balance` (MOSCA credit), `balanceUSDT`, `balanceUSDC` (Mosca.sol:175-187), topped up via `join()`/`buy()` and cashed out via `exitProgram()`. **The exit path is broken:** `exitProgram()` → `withdrawAll(addr)` pays the user `user.balance + user.balanceUSDT + user.balanceUSDC` in real USDC (or USDT if USDC is short) (918-934); after paying, `exitProgram()` resets **only `user.balance = 0`** and `user.enterprise = false` (823-824) — it **never zeroes `balanceUSDC` or `balanceUSDT`**. Broken accounting: withdrawal does not clear the credited balance (double/infinite withdrawal of unbacked internal credit).

Attack (BSC, block **45,519,929**, **2025-01-06** (`Joined` ts 1736140963), tx `0x4e5bb7e3f552f5ee6ee97db9a9fcf07287aae9a1974e24999690855741121aff`; attacker EOA `0xb7d7240c207e094a9be802c0f370528a9c39fed5`, contract `0x851288dcfb39330291015c82a5a93721cc92507a`; PancakeSwap V3 flash `0x92b7807bF19b7DDdf89b706143896d05228f3121`):
1. calls `buy(1000 USDC, fiat)` once → mints a `balanceUSDC` credit of **985.22e18** (493-496);
2. loops `join()` + `exitProgram()`: each `exitProgram()` keeps paying the **same ~986.78 USDC** because the 985.22 `balanceUSDC` credit is never deleted, while each cheap `join()` re-tops the small `balance` field — paying 30 USDC per join (≈21 stays, 9 to owner) for ~986.78 received (**~32× per cycle**);
3. repeats until the contract's USDC and USDT reserves are empty — **+11,198.018227 USDC** measured, **~$19K** combined.

**Loss: ~$19K (11,198 USDC).** Bug class: **broken accounting — withdrawal does not clear the credited balance (double/infinite withdrawal of unbacked internal credit)**.

| Field | Value |
|---|---|
| Date | 2025-01-06 (block **45,519,929**) |
| Chain / block | BSC |
| Vulnerable contract | `Mosca` `0x1962b3356122d6A56f978e112d14f5E23a25037D` (v0.8.20) |
| Victim reserves | Mosca's USDC `0x8AC7…580d` and USDT `0x55d398…7955` balances |
| Flash source | PancakeSwap V3 `0x92b7807bF19b7DDdf89b706143896d05228f3121` |
| Attacker | EOA `0xb7d7240c…fed5` / contract `0x851288dc…507a` |
| Attack tx | `0x4e5bb7e3f552f5ee6ee97db9a9fcf07287aae9a1974e24999690855741121aff` |
| Loss | **+11,198.02 USDC (~$19K)** |
| Bug class | Un-cleared `balanceUSDC` on exit |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Mosca_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Mosca_exp" (rewrite)

`buy(1000 USDC)` once → loop `join()` + `exitProgram()` → ~986.78 USDC each time, `balanceUSDC` never cleared.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-Mosca_exp` forks BSC at block **45,519,929**:

- PoC: USDC balance 30 → 11,228 (**+11,198.018227**); ≈$19K combined (tx `0x4e5bb7e3…1aff`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/incorrect-state-transition`.
