# 2023-02 — BonqDAO / AllianceBlock: a 10 TRB TellorFlex stake posts wALBT = $5,000,000,000 → 0.1 wALBT mints 100,514,098.34 BEUR; next block wALBT = $0.0000001 liquidates 33 troves and seizes 419,133,872.92 wALBT — ~$88M

**Incident summary:** **BonqDAO** is a Polygon CDP (Liquity-style "Trove") protocol that prices its collateral **wALBT** (`0x35b2ECE5B1eD6a7a99b83508F8ceEAB8661E0632`, 1:1 wrapper of AllianceBlock ALBT) straight off a **TellorFlex** oracle (`0x8f55D884CAD66B79e1a131f6bCB0e66f4fD84d5B`, Solidity v0.8.3, optimizer 300 runs). TellorFlex is a reporter/stake oracle: anyone may `submitValue(queryId, value, …)` as long as they staked ≥ `stakeAmount` of TRB. BonqDAO then reads the **latest** submitted value (`getCurrentValue`) — **no dispute window, no TWAP, no sanity band** — to value collateral and trigger liquidations. The stake bond (**10 TRB**, a few dollars) is negligible next to the value riding on the price.

Attack (Polygon, blocks **38,792,977–38,793,028**, 2 Feb 2023; attacker EOA `0xcAcf2D28B2A5309e099f0C6e8C60Ec3dDf656642`, contract `0xed596991ac5f1aa1858da66c67f7cfa7e54b5f1`; TroveFactory `0x3bB7fFD08f46620beA3a9Ae7F096cF2b213768B3`):
1. **Tx1 — print BEUR** (`0x31957ecc43774d19f54d9968e95c69c882468b46860f921668f2c55fadd51b19`, block 38,792,978, reporter `0xbaf48429…fe8a`): stake 10 TRB and `submitValue` wALBT/USD = **5,000,000,000** (true ≈ $0.20). With price pumped, **0.1 wALBT** collateral can borrow the maximum **100,000,000 BEUR**; with the 0.514% borrowing fee the debt is **100,514,098.34 BEUR**;
2. **Tx2 — steal everyone's ALBT** (`0xa02d0c3d16d6ee0e0b6a42c3cc91997c2b40c87d777136dedebe8ee0f47f32b1`, block 38,793,029, reporter `0xb5c0ba8e…ede5`): post wALBT/USD = **0.0000001** (1e-7). Every honest wALBT trove is instantly under-collateralized; the attacker walks the linked trove list and calls `liquidate()` on **33 troves**, seizing **419,133,872.92 wALBT** (largest single liquidation 114,660,429.67 wALBT);
3. ends with **≈98,653,480.52 BEUR** retained unbacked.

**Loss: ~$88M — 100,514,098.34 BEUR minted (≈98.65M retained) + ~113,813,998.37 ALBT (wALBT) seized.** Bug class: **oracle manipulation — the TRB stake bond required to post a TellorFlex price was orders of magnitude cheaper than the extractable profit**.

| Field | Value |
|---|---|
| Date | Feb 2, 2023 (blocks **38,792,977–38,793,028**) |
| Chain / block | Polygon |
| Vulnerable contract | TellorFlex `0x8f55D884CAD66B79e1a131f6bCB0e66f4fD84d5B` (v0.8.3, opt 300) |
| Victim protocol | BonqDAO `OriginalTroveFactory` `0x3bB7fFD08f46620beA3a9Ae7F096cF2b213768B3`; collateral wALBT `0x35b2ECE5B1eD6a7a99b83508F8ceEAB8661E0632` |
| Attacker EOA / contract | `0xcAcf2D28B2A5309e099f0C6e8C60Ec3dDf656642` / `0xed596991ac5f1aa1858da66c67f7cfa7e54b5f1` |
| Malicious reporters | `0xbaf48429b4d30bdfad488508d3b528033331fe8a` (Tx1), `0xb5c0ba8ed0f4fb9a31fccf84b9fb3da639a1ede5` (Tx2) |
| Attack txs | `0x31957ecc43774d19f54d9968e95c69c882468b46860f921668f2c55fadd51b19`, `0xa02d0c3d16d6ee0e0b6a42c3cc91997c2b40c87d777136dedebe8ee0f47f32b1` |
| Loss | **~$88M** (100,514,098.34 BEUR + 419,133,872.92 wALBT seized) |
| Bug class | Cheap-stake TellorFlex price manipulation (no dispute window/TWAP) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BonqDAO_exp* reproduction, 2023-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **BlockSec** — BonqDAO / AllianceBlock exploit analysis — <https://twitter.com/BlockSecTeam>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BonqDAO_exp" (rewrite)

BonqDAO prices wALBT straight from TellorFlex's latest submitted value — anyone with 10 TRB staked can `submitValue`, and there is no dispute window, TWAP, or sanity band.

- **Tx1**: post wALBT = 5e9 → 0.1 wALBT collateral mints 100,000,000 BEUR (+0.514% fee = 100,514,098.34 BEUR).
- **Tx2**: post wALBT = 1e-7 → 33 honest troves liquidated, seizing 419,133,872.92 wALBT (largest 114,660,429.67).

---

## 2. BlockSec — BonqDAO / AllianceBlock exploit analysis (rewrite)

BlockSec traced the two Polygon txs an attacker used to first inflate then collapse the Tellor-based wALBT price, minting ~100M BEUR and liquidating the remaining troves.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-02-BonqDAO_exp` forks Polygon at blocks **38,792,977–38,793,028**:

- PoC: 10 TRB stake → `submitValue` wALBT $5e9 → 100,514,098.34 BEUR → next block wALBT 1e-7 → 33 liquidations → 419,133,872.92 wALBT → ≈98,653,480.52 BEUR retained (txs `0x31957ecc…1b19`, `0xa02d0c3d…32b1`).
- Registry notes: TellorFlex v0.8.3 optimizer 300; classes `vuln/oracle/price-manipulation · vuln/oracle/single-source`.
