# 2024-12 — LABUBU (BSC): hand-rolled `_transfer` caches **both** balances and writes them back independently — when `sender == recipient` the recipient write (stale pre-debit snapshot) overwrites the debit, so `transfer(self, amount)` **credits** the caller `amount` LABUBU out of thin air: flash the V3 pool's whole LABUBU reserve, self-transfer 30×, swap the surplus: 17.40 BNB

**Incident summary:** **`LABUBU`** (`0x2fF960F1D9AF1A6368c2866f79080C1E0B253997`, BSC, Solidity v0.8.28, optimizer off) is a small hand-rolled BEP20 (does **not** inherit OZ ERC20; 8 decimals, fixed totalSupply 1.6e18, SafeMath). Its `_transfer` (LABUBU.sol:119-141) reads **both** the sender's and recipient's balance into locals at the top, then writes them back independently — when `sender == recipient` the two writes target the *same* slot, and the recipient write (which runs second, using the stale pre-debit snapshot) overwrites the sender write: `_balances[self] = senderBalance − amount` then `_balances[self] = recipientBalance + amount = old balance + amount`, so every self-transfer **credits** the caller `amount` LABUBU out of thin air while `totalSupply` is never touched. Class: self-transfer balance inflation (read-before-write of a cached balance).

Attack (BSC, block **44,751,945**, **December 10, 2024** (~13:19 UTC), tx `0xb06df371029456f2bf2d2edb732d1f3c8292d4271d362390961fdcc63a2382de`; attacker EOA `0x27441c62dbe261fdf5e1feec7ed19cf6820d583b`, contract `0x2ff0cc42e513535bd56be20c3e686a58608260ca`; pools: LABUBU/VOVO PancakeSwap **V3** `0xe70294c3D81ea914A883ad84fD80473C048C028C`, VOVO/wBNB **V2** pair `0xb98f5322a91019311af43cf1d938AD0c59A6148a`):
1. flash-borrows the entire LABUBU reserve of the V3 pool (`415636276381601458`) so it holds `amount0`;
2. self-transfers **30 times** inside the callback (`transfer(address(this), amount0)`), each inflating its balance by `amount0` → ends with `31 × amount0 = 12,884,724,567,829,645,198` LABUBU;
3. repays the flash loan (`amount0 + fee0 = 416,675,367,072,555,462`), leaving a free surplus of **12,468,049,200,757,089,736** LABUBU;
4. swaps the surplus LABUBU → VOVO on the V3 pool (`exactInputSingle`) → ~1.26e28 VOVO, then VOVO → wBNB on the V2 pair and unwraps;
5. net **17.403082890323102166 BNB (~$12,048)**.

**Loss: 17.40 BNB (~$12,048).** Bug class: **self-transfer balance inflation (read-before-write of a cached balance)**.

| Field | Value |
|---|---|
| Date | December 10, 2024 (block **44,751,945**) |
| Chain / block | BSC |
| Vulnerable contract | `LABUBU` `0x2fF960F1D9AF1A6368c2866f79080C1E0B253997` (v0.8.28) |
| Pools | V3 LABUBU/VOVO `0xe70294c3…028C`; V2 VOVO/wBNB `0xb98f5322…148a` |
| Attacker | EOA `0x27441c62…583b` / contract `0x2ff0cc42…60ca` |
| Attack tx | `0xb06df371029456f2bf2d2edb732d1f3c8292d4271d362390961fdcc63a2382de` |
| Loss | **17.403 BNB (~$12,048)** |
| Bug class | Self-transfer inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LABUBU_exp* reproduction, 2024-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LABUBU_exp" (rewrite)

Flash whole V3 LABUBU reserve → self-transfer 30× inflates balance → swap surplus to VOVO → V2 wBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-12-LABUBU_exp` forks BSC at block **44,751,945**:

- PoC: 31 × 415636276381601458 LABUBU after 30 self-transfers; **+17.403082890323102166 BNB** (tx `0xb06df371…82de`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/incorrect-order-of-operations`.
