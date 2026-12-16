# 2023-03 — Poolz Finance: `CreateMassPools` sums the amount array with raw `+` in Solidity 0.6.12 — `[2²⁵⁶ − pool + 2, pool]` wraps `getArraySum` to 1 wei so only 1 wei is pulled in while both pools register full amounts, and `WithdrawToken` empties the vesting contract: ~51.858 WBNB in PoC (~$390K across MNZ/SIP/WOD/ECIO)

**Incident summary:** **Poolz `LockedDeal`** (`0x8BfAA473a899439d8E07BF86a8C6cE5De42fE54B`, Solidity v0.6.12, optimizer 200 runs) is a token-vesting contract compiled with 0.6.12, which **does not revert on integer overflow**. The vesting logic uses `SafeMath` almost everywhere — but `CreateMassPools` first computes the total deposit via **`getArraySum(...)` with raw `+`**. A crafted two-element amount array wraps modulo 2²⁵⁶ to **1**: `overflow_data = type(uint256).max − pool_balance + 2`, so `overflow_data + pool_balance = 2²⁵⁶ + 1 ≡ 1`. `CreateMassPools` calls `TransferInToken(token, msg.sender, getArraySum(...))`, pulling only **1 wei** of the token, yet the per-pool `CreatePool` loop still registers both pools with the **full** amounts.

Attack (BSC, block **26,475,403**, 15 Mar 2023; DODO `DPPAdvanced` `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` flash loan 1 WBNB; PoC `ContractTest` `0x7FA9385b…1496`):
1. crafts `[overflow_data, pool_balance]` with `overflow_data = 2²⁵⁶ − 1 − pool_balance + 2` → raw sum ≡ 1;
2. `CreateMassPools` pulls **1 wei** but registers two pools with the full amounts; the attacker sets `_Owner = address(this)` and `_FinishTime = now`, so the second pool (`lastPoolId`) is immediately withdrawable;
3. calls **`WithdrawToken(lastPoolId)`** → the contract transfers its **entire on-chain balance** of the token (the vesting balance of other users);
4. repeats for **MNZ, SIP, WOD, ECIO**, sells each drained token back to WBNB via PancakeSwap; PoC ends with **51.858 WBNB** after repaying the 1 WBNB loan; the live incident totalled **~$390K**.

**Loss: ~$390K (51.858 WBNB in the PoC).** Bug class: **integer overflow in unchecked arithmetic — `getArraySum` sums pool amounts with raw `+` (no SafeMath), so a crafted two-element amount array wraps to ~1 while each individual pool is still credited at full face value**.

| Field | Value |
|---|---|
| Date | 2023-03-15 (block **26,475,403**) |
| Chain / block | BSC |
| Vulnerable contract | Poolz `LockedDeal` `0x8BfAA473a899439d8E07BF86a8C6cE5De42fE54B` (v0.6.12, opt 200) — `getArraySum` |
| Victim vault | `LockedDeal` vesting balances of MNZ/WOD/SIP/ECIO |
| Flash source | DODO `DPPAdvanced` `0x6098A5638d8D7e9Ed2f952d35B2b67c34EC6B476` (1 WBNB) |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496` |
| Loss | **~$390K (51.858 WBNB PoC)** |
| Bug class | Unchecked integer overflow in `getArraySum` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *poolz_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "poolz_exp" (rewrite)

`CreateMassPools` pulls `getArraySum(amounts)` via raw `+` in Solidity 0.6.12. With `amounts = [2²⁵⁶ − 1 − pool_balance + 2, pool_balance]` the sum wraps to 1 wei, but both pools are created with full face value and `_Owner = attacker`, `_FinishTime = now`. `WithdrawToken(lastPoolId)` drains the contract's entire balance of that token; repeated for MNZ/SIP/WOD/ECIO and sold. PoC: **51.858 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-poolz_exp` forks BSC at block **26,475,403**:

- PoC: DODO 1 WBNB → overflow array → 1-wei deposit → `WithdrawToken` MNZ/SIP/WOD/ECIO → sell → **51.858 WBNB**.
- Registry notes: LockedDeal v0.6.12 opt 200; classes `vuln/arithmetic/overflow · vuln/logic/missing-check`.
