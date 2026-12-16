# 2025-02 — INVISTECH (BSC): its `_transfer` charges the buy tax **from the pair's own balance** on buys — removing more tokens from the pair than the swap recorded — so the pair's spot price is wrecked on every buy: flash-buy a large INVT position and dump it back: 5.14 WBNB

**Incident summary:** **INVISTECH** (`INVT`, `0xAa217F7BaB90100419B99c027AdCf5f0a005C192`, BSC, verified `^0.8.x`) is a fee-on-transfer BEP-20 paired with WBNB in a PancakeSwap V2 pool. It adds Pausable/Ownable, an **`isPair` registry** (`setPair(addr, bool)`; taxable iff `isPair[sender] || isPair[recipient]`) and buy/sell tax + 5-way distribution — `_sellTaxPercentage` when `isPair[sender]`, `_buyTaxPercentage` when `isPair[recipient]`. **The `_transfer` deducts tax from the pair's own balance on buys**, removing more tokens from the pair than the swap recorded, which distorts the pair's spot price (fee-manipulation / fee-calculation / spot-price classes). The attacker combined a **3,000 WBNB PancakeSwap V3 flash loan** with a helper holding USDT: (1) flash-buys a large INVT position (which also drains the pair's INVT via the broken fee); (2) sells it back at the distorted price; (3) repays the flash loan — permissionless single-tx exploit, no privileged role, no oracle, just the token's own broken fee math interacting with a standard Uniswap-V2-style pair.

Attack (BSC, block **46,946,670**, **2025-02**, tx `0x92126f0bde98d360b37b7074fea6f41fd47fd19d1cced134681ff64b1aef56b8`; attacker EOA `0x52e38d496f8d712394d5ed55e4d4cdd21f1957de`, contract `0x3f364b486b99dd1433287d3b1aa49addfe94f790`):
- attacker before: `0.000000000000000000 WBNB`; after: **`5.137937396574487084 WBNB`** — net **~5.14 BNB** (~$5.14K).

**Loss: ~5.14 BNB.** Bug class: **a fee-on-transfer token whose `_transfer` deducts tax from the pair's own balance on buys, removing more tokens from the AMM pair than the swap recorded, which makes the pair's spot price manipulable**.

| Field | Value |
|---|---|
| Date | 2025-02 (block **46,946,670**) |
| Chain / block | BSC |
| Vulnerable contract | INVISTECH (INVT) `0xAa217F7BaB90100419B99c027AdCf5f0a005C192` |
| Attacker | EOA `0x52e38d49…57de` / contract `0x3f364b48…f790` |
| Attack tx | `0x92126f0bde98d360b37b7074fea6f41fd47fd19d1cced134681ff64b1aef56b8` |
| Loss | **5.137937396574487084 WBNB (~5.14 BNB)** |
| Bug class | Buy-tax charged from pair reserves |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-INVISTECH_exp/INVISTECH_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "INVISTECH_exp" (rewrite)

3,000 WBNB V3 flash → flash-buy INVT (tax drains pair balance) → sell back → 5.14 WBNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-INVISTECH_exp` forks BSC at block **46,946,670**:

- PoC: **+5.137937396574487084 WBNB** (tx `0x92126f0b…56b8`).
- Registry notes: classes `vuln/defi/fee-manipulation · vuln/logic/fee-calculation · vuln/oracle/price-manipulation`.
