# 2023-02 — Orion Protocol: a malicious token's `transfer` callback re-enters `depositAsset()` while `swapThroughOrionPool` is mid-flight, double-crediting the attacker's virtual ledger — withdraw ~5.69M USDT against a ~2.84M flash loan, net 2,836,206.95 USDT (1,651.25 WETH)

**Incident summary:** **Orion** runs a brokerage-style exchange: users `depositAsset` real ERC20s into Orion's wallet and Orion keeps a per-user **virtual balance ledger** (`getBalance`), reconciled against `IERC20(asset).balanceOf(address(this))` as a **delta** before/after each transfer. `swapThroughOrionPool` pulls the input from Orion's wallet and swaps via Orion's Uniswap-V2 fork (**OrionPool**). The fatal gap: `OrionPoolV2Pair.swap` performs an **optimistic out-transfer** of the output token (`_safeTransfer`) **before** the invariant check — so an attacker-controlled token's `transfer` callback can re-enter Orion mid-swap, while its **real** USDT balance has already been inflated by the flash loan sitting in the attacker's wallet (which `depositAsset.transferFrom` then pulls in) — and Orion **credits the attacker's ledger from that inflated delta**. Vulnerable contract: Orion exchange proxy `0xb5599f568D3f3e6113B286d010d2BCa40A7745AA`, active logic impl `0x98a877bb507f19Eb43130B688F522a13885Cf604` (proxy v0.6.8, opt off; OrionPool factory v0.7.4, opt on).

Attack (Ethereum mainnet, block **16,542,147**, 2 Feb 2023, tx `0xa6f63fcb6bec8818864d96a5b1bb19e8bd85ee37b2cc916412e720988440b2aa`; parallel BSC tx `0xfb153c572e304093023b4f9694ef39135b6ed5b2515453173e81ec02df2e2104`; PoC `ContractTest` `0x7FA9385b…1496`; malicious `ATKToken` `0x5615dEB7…b72f`):
1. mints malicious token `ATK`, lists two OrionPool pairs (ATK/USDT, ATK/USDC), deposits a small amount of genuine USDC into Orion to seed a virtual balance, then flash-borrows **~2.84M USDT** from the WETH/USDT Uniswap-V2 pair `0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852`;
2. inside the flash callback calls `Orion.swapThroughOrionPool(10_000, 0, [USDC, ATK, USDT], true)` — Orion routes two hops; on the first (USDC→ATK), the ATK/USDC pair sends ATK out and **`ATK.transfer` sees the attacker now holds >1 USDT and re-enters**;
3. the callback calls **`Orion.depositAsset(USDT, attacker's entire flash-loaned balance)`** — Orion's real USDT balance is inflated by the flash loan (pulled in via `transferFrom`) and Orion **credits the attacker's virtual ledger with that delta**;
4. after the nested call returns and the swap completes, the attacker calls `Orion.withdraw(USDT, …)` and pulls out **~5.69M USDT** — nearly double what was in play — repays the ~2.85M flash loan, keeps **2,836,206.95 USDT**, then swaps through Uniswap V3 into **1,651.247682 WETH**.

**Loss: ~$2.84M USDT on Ethereum (plus a parallel BSC incident).** Bug class: **cross-function reentrancy — Orion credits its internal balance ledger from a delta over `balanceOf(self)`, and that accounting is updated before the AMM's out-transfer of an attacker-controlled token completes; a malicious token's `transfer` callback re-enters `depositAsset` and double-credits**.

| Field | Value |
|---|---|
| Date | Feb 2, 2023 (block **16,542,147**) |
| Chain / block | Ethereum mainnet (+ BSC) |
| Vulnerable contract | Orion exchange proxy `0xb5599f568D3f3e6113B286d010d2BCa40A7745AA` (impl `0x98a877bb…8Cf604`) |
| Victim pool | Orion USDT brokerage ledger; seed flash from WETH/USDT pair `0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852` |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496`; malicious `ATKToken` `0x5615dEB7…b72f` |
| Attack txs | ETH `0xa6f63fcb6bec8818864d96a5b1bb19e8bd85ee37b2cc916412e720988440b2aa`; BSC `0xfb153c572e304093023b4f9694ef39135b6ed5b2515453173e81ec02df2e2104` |
| Loss | **~2,836,206.95 USDT (1,651.25 WETH)** |
| Bug class | Cross-function reentrancy via malicious token → ledger double-credit |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Orion_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Orion_exp" (rewrite)

Orion's ledger updates as deltas of `IERC20(asset).balanceOf(orion)`. `OrionPoolV2Pair.swap` sends the output token before the invariant check, so an attacker token's `transfer` hook re-enters `Orion.depositAsset(USDT, flashLoanBalance)` mid-swap; Orion sees its real USDT balance inflated and credits the attacker's ledger accordingly. Withdrawing ~5.69M against the ~2.84M flash loan leaves **2,836,206.95 USDT** (→ 1,651.247682 WETH).

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-Orion_exp` forks Ethereum at block **16,542,147**:

- PoC: 2.84M USDT flash → `swapThroughOrionPool([USDC, ATK, USDT])` → `ATK.transfer` callback → `depositAsset(USDT, 2.84M)` double-credit → withdraw ~5.69M → repay → **2,836,206.95 USDT** (tx `0xa6f63fcb…b2aa`).
- Registry notes: Orion proxy v0.6.8 opt off; OrionPool factory v0.7.4 opt on; classes `vuln/reentrancy/cross-contract`.
