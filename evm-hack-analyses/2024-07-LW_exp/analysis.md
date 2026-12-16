# 2024-07 — LinkingTheWorld (BSC): `_internalSwap` on Solidity 0.7.6 does `_balances[address(this)] -= swapAmount` from a balance of 0 → **underflow to ~uint256.max**, and `transferFrom(address(LW), …)` needs no allowance — then the fee-swap prices off the inflated internal `_balances[_mainPair]` instead of the pair's synced reserves: 7,395.94 BUSDT

**Incident summary:** `DexToken` — "LinkingTheWorld" / **LW** (`0xABC6e5a63689b8542dbDC4b4f39a7e00d4AC30c8`, BSC, Solidity **v0.7.6**, optimizer off; totalSupply 2.1B LW, `_mainPair` `0x35886C6D74ACed4Ed0fbe0b851806278384D9A76` = LW/BUSDT, currency BUSDT `0x55d3…7955`, `_sellFundFee` 800 bps) — is a configurable BSC "tax token". On every taxed sell it converts part of the seller's tokens into BUSDT by calling `pair.swap()` directly inside `_internalSwap()` (contracts_LW.sol:372-401). Two flaws compose: (1) **the token holds ~`type(uint256).max` of itself** — `_internalSwap` does `_balances[address(this)] -= swapAmount` (374) on a **0.7.6 contract with no overflow checks**: the contract's own balance starts at 0, so the *first* fee-swap underflows to ~`uint256(0)`; from then on the contract owns a near-infinite LW balance directly spendable through `transferFrom` (no allowance needed when the contract itself is the `sender`) — and (2) **the fee-swap prices off the contract's own `_balances[_mainPair]`, not the pool's real reserves** — `amountInput = _balances[_mainPair] - reserveInput` (384) is fed to PancakeSwap's `getAmountOut`, while the contract keeps inflating `_balances[_mainPair] += swapAmount` (375) and the pair's synced `reserveInput` lags — an over-stated `amountInput` → over-stated BUSDT `amountOutput` → `pair.swap()` hands out real BUSDT the pool never earned.

Attack (BSC, block **40,287,544**, **2024-07-08** 07:31 UTC, tx `0x96a955304fed48a8fbfb1396ec7658e7dc42b7c140298b80ce4206df34f40e8d`; attacker EOA `0x56b2d55457b31fb4b78ebddd6718ea2667804a06`, contract `0xfe7e9c76affdba7b7442adaca9c7c059ec3092fc`, deploying `Money` at `0x0496824589CD3758119F74560E4Fa97…`):
1. pulls a colossal LW balance out of the token contract via `LW.transferFrom(address(LW), attacker, 1e33)`;
2. triggers the underflow and the inflated-price fee-swap, receiving BUSDT the pair never earned;
3. drains **7,395.94 BUSDT (~$7.4K)** from the LW/BUSDT pair (pair loses 13,255.08 / gains 1.35).

**Loss: ~7,395.94 BUSDT.** Bug class: **unchecked-arithmetic underflow (pre-0.8) → infinite internal balance; AMM fee-swap that prices off the contract's *own* `_balances` mapping instead of real pool reserves**.

| Field | Value |
|---|---|
| Date | 2024-07-08 (block **40,287,544**) |
| Chain / block | BSC |
| Vulnerable contract | `DexToken` (LW) `0xABC6e5a63689b8542dbDC4b4f39a7e00d4AC30c8` (v0.7.6) |
| Victim pool | LW/BUSDT pair `0x35886C6D74ACed4Ed0fbe0b851806278384D9A76` |
| Attacker | EOA `0x56b2d554…4a06` / contract `0xfe7e9c76…92fc` |
| Attack tx | `0x96a955304fed48a8fbfb1396ec7658e7dc42b7c140298b80ce4206df34f40e8d` |
| Loss | **7,395.94 BUSDT** |
| Bug class | Underflow → infinite balance + fake reserves |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LW_exp* reproduction, 2024-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LW_exp" (rewrite)

0.7.6 `_balances[this] -= swapAmount` underflows → `transferFrom(LW, …)` mints attacker a huge balance → fee-swap overpay.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-07-LW_exp` forks BSC at block **40,287,544**:

- PoC: **+7,395.94 BUSDT**; pair −13,255.08 LW / +1.35 (tx `0x96a95530…0e8d`).
- Registry notes: classes `vuln/arithmetic/underflow · vuln/oracle/price-manipulation`.
