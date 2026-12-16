# 2022-12 — MUBank / MUMUG: `mu_bond()` and `mu_gold_bond()` quote tokens from the live Trader Joe reserves of MU/USDC.e and MU/MUG — a flash-swap of ~100% of MU craters the MU price so the bond pays inflated MU/MUG out of reserves — 48,670.71 USDC.e

**Incident summary:** **`MuBank`** (`0x4aA679402c6afcE1E0F7Eb99cA4f09a30ce228ab`, Solidity `^0.8.9`) is an algorithmic-stablecoin-style contract selling ecosystem tokens **MU** (`0xD036414fa2BCBb802691491E323BFf1348C5F4Ba`) and **MuGold/MUG** (`0xF7ed17f0Fb2B7C9D3DDBc9F0679b2e1098993e81`) for approved stablecoins at a "bond" price. `mu_bond()` and `mu_gold_bond()` let anyone deposit stablecoin (USDC.e) and receive MU / MuGold at a price **quoted off the instantaneous reserves of the Trader Joe MU/USDC.e and MU/MUG pairs** — no TWAP, no committed-price snapshot, no freshness check; the quote is computed view-style against whatever the pools currently hold. Because the **MU/MUG Trader Joe pair supports flash-swaps** (`swap(amount0Out, …, data)` callback path), an attacker can borrow **~100% of the MU** from that pair, run it through the MU/USDC.e pool to **crater the MU/USDC price**, and *then* call `mu_bond` / `mu_gold_bond`: with the MU/USDC reserve ratio at its extreme, the internal pricing formula `bondAmount ≈ average(getAmountIn, getAmountOut)` returns a wildly inflated amount of MU/MUG per stablecoin. MuBank pays that inflated amount out of its own reserves, the attacker swaps the loot back, repays the flash-swap, and keeps **~48,670.71 USDC.e**.

Attack (Avalanche, block **23,435,294**, 9 December 2022, tx `0xab39a17cdc200c812ecbb05aead6e6f574712170eafbd73736b053b168555680`; attacker contract PoC `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; EOA not identified in the PoC header): the entire sequence executes inside the pair's `joeCall` flash-swap callback — single-transaction, no capital at risk beyond gas.

**Loss: ~48,670.71 USDC.e drained from MUBank's reserves (MU + MUG tokens).** Bug class: **unsanitized AMM-spot oracle — bonding functions read manipulated pool reserves (manipulable price oracle / stale snapshot)**.

| Field | Value |
|---|---|
| Date | Dec 9, 2022 (block **23,435,294**) |
| Chain / block | Avalanche |
| Vulnerable contract | `MuBank` `0x4aA679402c6afcE1E0F7Eb99cA4f09a30ce228ab` (`^0.8.9`) — `mu_bond()` / `mu_gold_bond()` |
| Victim | MUBank reserves (held MU `0xD036414f…F4Ba`, MUG `0xF7ed17f0…3e81`) |
| Attacker contract | PoC `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | `0xab39a17cdc200c812ecbb05aead6e6f574712170eafbd73736b053b168555680` |
| Loss | **~48,670.71 USDC.e** |
| Bug class | Unsanitized AMM-spot oracle — bonding reads manipulated reserves |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MUMUG_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MUMUG_exp" (rewrite)

`MuBank.mu_bond()` / `mu_gold_bond()` sell MU/MUG for stablecoin at a price quoted off the instantaneous Trader Joe MU/USDC.e and MU/MUG pair reserves — no TWAP, no snapshot. Since the MU/MUG pair supports flash-swaps (`joeCall`), the attacker borrows ~100% of MU, routes it through MU/USDC.e to crater MU's price, then calls the bond functions: `bondAmount ≈ average(getAmountIn, getAmountOut)` returns an inflated MU/MUG amount, paid from MuBank reserves. Swap the loot back, repay the flash-swap, keep **~48,670.71 USDC.e**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-MUMUG_exp` forks Avalanche at block **23,435,294**:

- PoC: MU/MUG pair flash-swap ~100% MU → crater MU/USDC.e price via Trader Joe → `mu_bond`/`mu_gold_bond` pay inflated MU/MUG → unwind → **48,670.71 USDC.e** (tx `0xab39a17c…5680`).
- Registry notes: MuBank `^0.8.9`; bug class "unsanitized AMM-spot oracle — bonding functions read manipulated pool reserves".
