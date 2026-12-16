# 2023-01 — Thoreum Finance: `transfer(self, balance)` credits the sender's own dividend so each self-transfer grows the balance ~×1.7 — 15 loops turn 390.94 THOREUM into 1,119,045.88, sold in 28 chunks for +6.11 WBNB in one tx (≈2,000 BNB across the incident)

**Incident summary:** **Thoreum** (`0xce1b3e5087e8215876aF976032382dd338cF8401`, ERC1967 proxy, Solidity v0.8.2+commit.661d1103, optimizer 200 runs; hidden implementation `0x79Fe086a4C03C5E38FF8074DEA9Ee0a18dC1AF4F`, unverified) is a **dividend-distributing fee-on-transfer token**. On every `transfer` the implementation routes a slice of the moved amount into the **WBNB/Thoreum pair** `0xd822E1737b1180F72368B2a9EB2de22805B67E34` (Biswap-style `swapFee` pair), force-swaps it to WBNB, and credits that WBNB as a dividend to holders via a `feeDistribution` hook (`0x04eFD7…`); holders' `balanceOf` scales to reflect owed dividends. The fatal flaw: **crediting the dividend to the sender of the transfer**. When an address calls `THOREUM.transfer(myself, myBalance)`, the dividend bookkeeping credits the sender's (== recipient's) balance with the freshly accrued dividend — the credit outweighs the burned fee, so the net balance **grows ~×1.7 per call**, compounding.

Attack (BSC, fork block **24,913,171**, Jan 2023, tx `0x3fe3a1883f0ae263a260f7d3e9b462468f4f83c2c88bb89d1dee5d7d24262b51`; attacker EOA `0x1ae2dc57399b2f4597366c5bf4fe39859c006f99`, contract `0x7d1e1901226e0ba389bfb1281ede859e6e48cc3d`, PoC repro `Exploit` `0x5615dEB798BB3E4dFa0139dFa1b3D433Cc23b72f`):
1. swaps **0.003 BNB** of seed WBNB into **390.94 THOREUM** via the Biswap router;
2. loops `THOREUM.transfer(self, balance)` **15 times** — balance compounds 390.94 → 664.60 → 1,129.83 → … → **1,119,045.88 THOREUM** (×2,862 inflation from a 0.003 BNB seed);
3. sells the inflated THOREUM back to WBNB in **27 × 40,000-THOREUM** chunks plus a final 39,045.88 THOREUM remainder;
4. ends at 18.353615404486036395 WBNB vs 12.243663930925804503 at start — **+6.109951473560231892 WBNB** for this single tx.

**Loss: ~2,000 BNB across the full Jan-2023 incident; 6.109951473560231892 WBNB extracted in this reproduction tx.** Bug class: **dividend/rebase fee-on-transfer token whose `transfer()` accrues WBNB dividends to the sender, so a `transfer(self, balance)` self-transfer inflates the caller's balance ~1.7× per call**.

| Field | Value |
|---|---|
| Date | Jan 2023 (fork block **24,913,171**) |
| Chain / block | BSC |
| Vulnerable contract | Thoreum proxy `0xce1b3e5087e8215876aF976032382dd338cF8401` (impl `0x79Fe086a…AF4F`, v0.8.2, opt 200) |
| Victim pool | WBNB/Thoreum pair `0xd822E1737b1180F72368B2a9EB2de22805B67E34` |
| Attacker EOA | `0x1ae2dc57399b2f4597366c5bf4fe39859c006f99` |
| Attacker contract | `0x7d1e1901226e0ba389bfb1281ede859e6e48cc3d` |
| Attack tx | `0x3fe3a1883f0ae263a260f7d3e9b462468f4f83c2c88bb89d1dee5d7d24262b51` |
| Loss | **+6.109951 WBNB this tx; ~2,000 BNB total incident** |
| Bug class | Self-transfer dividend inflation (~×1.7 per `transfer(self, balance)`) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ThoreumFinance_exp* reproduction, 2023-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ThoreumFinance_exp" (rewrite)

Each THOREUM transfer pushes a fee slice into the WBNB/Thoreum pair, swaps it to WBNB, and distributes it as a dividend — crediting the **sender**. Calling `transfer(self, myBalance)` therefore credits the caller's own dividend, growing the balance ~×1.7 per call.

0.003 BNB → 390.94 THOREUM → 15 self-transfers → 1,119,045.88 THOREUM → sold in 27× 40,000 + 39,045.88 chunks → **+6.109951473560231892 WBNB**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-01-ThoreumFinance_exp` forks BSC at block **24,913,171**:

- PoC: 0.003 BNB seed → 390.94 THOREUM → 15× self-transfer → 1,119,045.88 THOREUM → 28 sells → **+6.109951 WBNB** (tx `0x3fe3a188…2b51`).
- Registry notes: proxy v0.8.2 opt 200; classes `vuln/logic/incorrect-state-transition · vuln/logic/reward-calculation`.
