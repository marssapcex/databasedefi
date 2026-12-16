# 2022-07 — LPC Token: `_transfer` caches sender and recipient balances before writing, so a self-transfer overwrites the debit and mints ~0.92× the amount for free — 178 BNB drained

**Incident summary:** **LPC** (`0x1E813fA05739Bf145c1F182CB950dA7af046778d`, Solidity ^0.8.0) is a **fee-on-transfer "social/referral" token** on BSC: on each non-whitelisted transfer, `_calcTransferFees` splits the amount into five buckets — burn 2.0%, feeTo 1.5%, holders dividend 2.0%, referrer 1.5%, referrer's referrer 1.0% (**8% total**; rates set by `setFeeRates(2e7, 15e6, 2e7, 15e6, 1e7, 21_000_000e18)`). Its **`_transfer`** function reads the **sender's and recipient's balances into separate local variables** and writes them back to storage in two separate statements:

```solidity
_balances[sender]    = senderBalance.sub(amount);              // write 1: debit
_balances[recipient] = recipientBalance.add(recipientAmount);  // write 2: credit
```

When **`sender == recipient`** both refer to the **same storage slot**, and both local variables were snapshotted *before* either write — so the second write (`balance + recipientAmount`) **silently clobbers the first** (`balance − amount`): the intended debit never persists. The net effect of a self-transfer of `amount` is `new balance = old + recipientAmount ≈ old + 0.92 × amount` instead of flat. On **24 July 2022** (fork block **19,852,596**; tx `0x0e970ed84424d8ea51f6460ce6105ab68441d4450a80bc8d749fdf01e504ed8c`) the attacker (`0xd9936EA91a461aA4B727a7e3661bcD6cD257481c`, contract `0xcfb7909b7eb27b71fdc482a2883049351a1749d7`) turned this into a money printer:
1. **flash-borrowed essentially the entire LPC reserve** of the **PancakeSwap LPC/USDT pair** (`0x2ecD8Ce228D534D8740617673F31b7541f6A0099`, ≈1,353,900 LPC after the pair's own transfer fees) via `pair.swap(...)`;
2. **self-transferred that whole balance to itself 10 times** — each loop adds ≈**1,245,588 LPC** (`recipientAmount`) for free: balance climbs **1.35M → 13.81M LPC**;
3. **repaid the flash loan** (≈1,635,145 LPC with the 10% Pancake flash fee), keeping **12,174,642 LPC** of pure profit;
4. swapped the minted LPC for USDT/BNB draining the pool: ≈**178 BNB ($45,715)** loss.

The attacker being a **contract** matters: LPC treats contracts as non-reward-holders, so the balance read on a contract returns the raw stored capital with no pending-reward complications, keeping the overwrite math clean and deterministic. The bug class is the classic **aliased storage write in a self-transfer** — the exact Solidity pattern (self-transfer balance overwrite) later identified in Trader Joe's LBToken audit as well. Registry notes: token Solidity `^0.8.0`, PoC `^0.8.10`; source `sources/LPC_1E813f/LPC.sol` (lines 1235–1236) and `_calcTransferFees` (1282–1296).

| Field | Value |
|---|---|
| Date | 24 July 2022 (fork block **19,852,596**) |
| Chain / block | BSC |
| Vulnerable contract | `LPC` token `0x1E813fA05739Bf145c1F182CB950dA7af046778d` (Solidity ^0.8.0) — `_transfer` self-transfer overwrite |
| Victim pool | PancakeSwap LPC/USDT pair `0x2ecD8Ce228D534D8740617673F31b7541f6A0099` |
| Attacker | EOA `0xd9936EA91a461aA4B727a7e3661bcD6cD257481c`; contract `0xcfb7909b7eb27b71fdc482a2883049351a1749d7` |
| Attack tx | `0x0e970ed84424d8ea51f6460ce6105ab68441d4450a80bc8d749fdf01e504ed8c` |
| Loss | **~178 BNB (≈$45,715)** — drained from the LPC/USDT pool; attacker minted 12,174,642 LPC for free |
| Bug class | Aliased storage write in self-transfer (`_balances[sender]` debit overwritten by `_balances[recipient]` credit) → token self-minting |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *LPC_exp* reproduction test (2022-07) — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up and reproduction notes (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LPC_exp" (rewrite)

`LPC._transfer` reads the sender's and recipient's balances into **separate local variables**, then writes them back to storage in two separate statements (`LPC.sol:1235-1236`):

```solidity
_balances[sender]    = senderBalance.sub(amount);             // write 1: debit
_balances[recipient] = recipientBalance.add(recipientAmount); // write 2: credit
```

When `sender == recipient`, both refer to **the same storage slot**, and both `senderBalance` and `recipientBalance` were snapshotted from that slot *before* either write. The second write (`balance + recipientAmount`) silently clobbers the first (`balance − amount`). The intended debit **never persists**. Net effect of a self-transfer of `amount`:

```
new balance = old balance + recipientAmount   (≈ old balance + 0.92·amount)
```

instead of staying flat. The attacker turned this into a money printer:

1. **Flash-borrow** essentially the entire LPC reserve of the PancakeSwap pair (≈1,353,900 LPC after the pair's own transfer fees) via `pair.swap(...)`.
2. **Self-transfer that whole balance to itself 10 times.** Each loop adds ≈1,245,588 LPC (`recipientAmount`) to its own balance for free. Balance climbs **1.35M → 13.81M LPC**.
3. **Repay** the flash loan (≈1,635,145 LPC including the 10% Pancake flash fee), keeping **12,174,642 LPC** of pure profit.
4. **(Per the PoC's closing log) swap the minted LPC for USDT** in the next transaction, draining the pool's USDT — the realized ≈**178 BNB** loss.

The attacker is a **contract**, which matters: LPC treats contracts as non-reward-holders, so the balance read on a contract returns the raw stored capital with no pending-reward complications, making the overwrite math clean and deterministic.

**Background — what the LPC token does.** `LPC` is a fee-on-transfer "social/referral" token. On every non-whitelisted transfer it splits the amount into five fee buckets computed in `_calcTransferFees` (`LPC.sol:1282-1296`) against a `1e9` denominator, with the constructor's `setFeeRates(2e7, 15e6, 2e7, 15e6, 1e7, 21_000_000e18)` (parameters `burnRate, feeRate, holdersRate, parentRate, grandpaRate, burnStopSupply`):

| Bucket | Rate | Fraction of amount |
|---|---:|---:|
| `burnRate` | 20,000,000 | 2.0% |
| `feeRate` (to `feeTo`) | 15,000,000 | 1.5% |
| `holdersRate` (dividend) | 20,000,000 | 2.0% |
| `parentRate` (referrer) | 15,000,000 | 1.5% |
| `grandpaRate` (referrer's referrer) | 10,000,000 | 1.0% |
| **Total fees** | | **8.0%** |

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-LPC_exp` forks BSC at block **19,852,596**:

- The PoC flash-swaps ≈1,353,900 LPC out of the pair `0x2ecD8Ce228D534D8740617673F31b7541f6A0099`, performs **10 self-transfers** (each crediting ≈1,245,588 LPC because the storage write is aliased), repays ≈1,635,145 LPC including the 10% flash fee, and holds **12,174,642 LPC** of profit; swapping it for USDT realizes the **~178 BNB (≈$45,715)** loss.
- Compilers: token Solidity `^0.8.0`, PoC `^0.8.10`; attacker EOA `0xd9936EA91a461aA4B727a7e3661bcD6cD257481c`, contract `0xcfb7909b7eb27b71fdc482a2883049351a1749d7`, tx `0x0e970ed8…ed8c`.
- Registry notes: the attacker being a contract returns the raw stored capital (no pending-reward maths) in the balance read, making the overwrite deterministic; source lines 1235–1236 / 1282–1296.
