# 2025-01 — Mosca2 (BSC): `join()` credits `baseAmount = ((amount + diff) * 1000) / 1015` where **`diff` is the member's own existing `user.balance` minus a 127e18 floor** — the internal balance nearly **doubles every join** while only ~1,000 tokens are paid in: 7 joins of 1,000 → 109,451e18 credit, then `withdrawFiat()` takes all member deposits: 11,395.25 BUSD + 26,254.20 USDC

**Incident summary:** **`Mosca`** (`0xd8791F0C10B831B605C5D48959EB763B266940B9`, BSC, Solidity v0.8.20, optimizer 200) is an on-chain MLM "membership": members `join(amount, refCode, fiat, enterpriseJoin)` paying USDT/USDC (BUSD on BSC) for an internal credit `users[me].balance`, cashed out via `withdrawFiat(amount, isFiat, fiatToWithdraw)` (802-842). The `join()` credit line (Mosca.sol:342-345) is `uint256 diff = user.balance > 127 * 10**18 ? user.balance - 127 * 10**18 : 0; uint256 baseAmount = ((amount + diff) * 1000) / 1015; user.balance += enterpriseJoin ? baseAmount − ENTERPRISE_JOIN_FEE : baseAmount − JOIN_FEE;` — the crediting amount is `(amount + diff)` where `diff` is **the member's own existing balance** minus a 127e18 floor, so each `join()` re-credits almost the entire current balance on top of the new deposit: the internal balance roughly **doubles every join** while real tokens paid are only ~991 each. **Accounting logic error — internal balance self-compounds on every `join()`, then redeemed for real tokens.**

Attack (BSC, block **45,722,243**, **Jan 13, 2025** (block ts 1736748000 = 06:00 UTC), tx `0xf13d281d4aa95f1aca457bd17f2531581b0ce918c90905d65934c9e67f6ae0ec`; attacker EOA `0xe763da20e25103da8e6afa84b6297f87de557419`, contract `0xedcfa34e275120e7d18edbbb0a6171d8ad3ccf54`):
1. calls `join(1000e18)` **seven times** (paying ~7,000 BUSD total via a DODO flash loan) — `users[attacker].balance` inflates from 0 to **109,451e18** (~15.6× vs. money paid in);
2. calls `withdrawFiat()` against the fake balance — withdrawals bounded only by the contract's physical balance;
3. drains **11,458.25 BUSD** (11,395.25 taken) and **26,254.20 USDC** — **≈$37,649** (~$37.6K).

**Loss: ~$37.6K.** Bug class: **accounting logic error — internal balance self-compounds on every `join()`, then redeemed for real tokens**.

| Field | Value |
|---|---|
| Date | Jan 13, 2025 (block **45,722,243**) |
| Chain / block | BSC |
| Vulnerable contract | `Mosca` `0xd8791F0C10B831B605C5D48959EB763B266940B9` (v0.8.20) |
| Victim | Mosca treasury: 11,458.25 BUSD + 26,254.20 USDC |
| Attacker | EOA `0xe763da20…7419` / contract `0xedcfa34e…cf54` |
| Attack tx | `0xf13d281d4aa95f1aca457bd17f2531581b0ce918c90905d65934c9e67f6ae0ec` |
| Loss | **11,395.25 BUSD + 26,254.20 USDC (~$37.6K)** |
| Bug class | Self-compounding `join()` credit |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Mosca2_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Mosca2_exp" (rewrite)

`join(1000e18)` ×7 → balance 109,451e18 → `withdrawFiat()` drains BUSD + USDC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-Mosca2_exp` forks BSC at block **45,722,243**:

- PoC: **+11,395.25 BUSD + 26,254.20 USDC** ≈ $37,649 (tx `0xf13d281d…e0ec`).
- Registry notes: classes `vuln/arithmetic/overflow · vuln/logic/state-update`.
