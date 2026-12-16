# 2022-12 — DFS: fee-on-transfer `_transfer` skips the sender debit when the fee branch is skipped, so `pair.skim(pair)` to self doubles the excess each call — ~97 DFS becomes ~398,265 DFS, drained for 1,452 USDT

**Incident summary:** The **DFS token** (`0x2B806e6D78D8111dd09C58943B9855910baDe005`, Solidity v0.8.0) implements a custom `_transfer` that, whenever the PancakeSwap pair is the `from` or `to`, tries to take a 0.5% fee. The branching is written so that **if the fee branch is skipped (fee disabled, or sender fee-excluded), the sender's balance is never debited at all — yet the recipient is always credited at the end of the function**. That asymmetry is harmless for ordinary transfers, but fatal when **`from == to == pair`**: calling **`pair.skim(pair)`** makes the pair send its own excess DFS to itself, and on every call the pair's DFS balance grows by the full excess amount while its stored reserve stays unchanged. Repeating `skim` to self therefore **doubles the excess each iteration** — a permissionless money-printer consistent with the broken token's own rules.

Attack (BSC, block **24,349,821**, 30 December 2022, tx `0xcddcb447d64c2ce4b3ac5ebaa6d42e26d3ed0ff3831c08923c53ea998f598a7c`; attacker EOA `0xb358BfD28b02c5e925b89aD8b0Eb35913D2d0805`, contract `0x87bfd80c2a05ee98cfe188fd2a0e4d70187db137`):
1. flash-borrows USDT from an unrelated USDT/CCDS pair;
2. buys a small amount of DFS and **deposits it into the DFS/USDT pair** `0x4B02D85E086809eB7AF4E791103Bc4cde83480D1` to seed an "excess" (~97 DFS);
3. runs **`skim(pair)` 12 times** to inflate ~97 DFS into **~398,265 DFS**;
4. **dumps that DFS back** into the pair for ~99.9% of its **1,452.31 USDT**;
5. repays the flash loan, keeping **1,452.31 USDT** profit.

No DFS `_transfer` reduced any real balance to fund the credited tokens — they were conjured by the accounting bug. **Loss: ~1,452 USDT (~$1,450) drained from the DFS/USDT pair.** Bug class: **broken ERC20 accounting in fee-on-transfer `_transfer` — missing sender debit when the AMM pair is `from`/`to` and the fee branch is skipped**.

| Field | Value |
|---|---|
| Date | Dec 30, 2022 (block **24,349,821**) |
| Chain / block | BSC |
| Vulnerable contract | `DFS` token `0x2B806e6D78D8111dd09C58943B9855910baDe005` (v0.8.0) — `_transfer` missing sender debit |
| Victim pool | DFS/USDT pair `0x4B02D85E086809eB7AF4E791103Bc4cde83480D1` |
| Attacker EOA | `0xb358BfD28b02c5e925b89aD8b0Eb35913D2d0805` |
| Attacker contract | `0x87bfd80c2a05ee98cfe188fd2a0e4d70187db137` |
| Flash-loan source | USDT/CCDS pair (unrelated) |
| Attack tx | `0xcddcb447d64c2ce4b3ac5ebaa6d42e26d3ed0ff3831c08923c53ea998f598a7c` |
| Loss | **~1,452 USDT (~$1,450)** |
| Bug class | Broken ERC20 accounting — missing sender debit when fee branch skipped |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *DFS_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "DFS_exp" (rewrite)

The DFS token's custom `_transfer` tries to take a 0.5% fee when the PancakeSwap pair is `from` or `to`. If the fee branch is skipped (fee disabled or sender fee-excluded), **the sender is never debited** — yet the recipient is always credited at the end. Harmless normally; fatal when `from == to == pair`: `pair.skim(pair)` sends the pair's excess DFS to itself, growing the pair's DFS balance by the full excess each call while the stored reserve is unchanged. Repeating **doubles the excess per iteration**. The attacker seeded ~97 DFS of excess, ran `skim(pair)` 12 times to reach ~398,265 DFS, and dumped it for ~99.9% of the pair's **1,452.31 USDT**, repaying the flash loan.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-DFS_exp` forks BSC at block **24,349,821**:

- PoC: USDT flash loan from USDT/CCDS pair → seed ~97 DFS excess → 12× `skim(pair)` → ~398,265 DFS → sell → **1,452.31 USDT** (tx `0xcddcb447…8a7c`).
- Registry notes: DFS v0.8.0; attacker contract `0x87bfd80c…b137`; bug class "broken ERC20 accounting in fee-on-transfer `_transfer` — missing sender debit".
