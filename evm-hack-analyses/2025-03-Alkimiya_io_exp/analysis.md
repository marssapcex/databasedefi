# 2025-03 — Alkimiya SilicaPools (ETH): `sState.sharesMinted += uint128(shares)` is a **raw unchecked truncating cast** while `_mint` issues the full `uint256` — pass `shares = 2^128 + 1`: ERC-1155 mints 2^128+1 while `sharesMinted` records **1**, crushing the redemption denominator (`× userShares / sharesMinted`): 1.14 WBTC

**Incident summary:** **`SilicaPools`** (`0xf3F84cE038442aE4c4dCB6A8Ca8baCd7F28c9bDe`, Ethereum, Solidity v0.8.20, optimizer 200) is Alkimiya's market for payout pools: a `PoolParams` (`floor`, `cap`, `index` oracle, start/end, `payoutToken`); users `collateralizedMint` against collateral, receiving paired ERC-1155 *long* and *short* share tokens; `startPool`/`endPool` snapshot the index and compute `balanceChangePerShare`; `redeemLong`/`redeemShort` burn shares for a pro-rata slice. The collateral amount and per-pool `sharesMinted` accumulator are tracked in **`uint128`** storage fields, but the ERC-1155 tokens are minted with the **full `uint256` `shares`**. In `_collateralizedMint`, `sState.sharesMinted += uint128(shares)` (contracts_SilicaPools.sol:837) is a **raw, unchecked truncating cast** (the contract imports OZ `SafeCast` but doesn't use it here). By passing `shares = type(uint128).max + 2 = 2¹²⁸ + 1`, the collateral charge stays tiny while `_mint` issues the full `2¹²⁸ + 1` long and short tokens and `sharesMinted` records `uint128(2¹²⁸ + 1) = 1`. Redemption payout is `… × userShareBalance / sharesMinted` (`PoolMaths.shortPayout`, libraries_PoolMaths.sol:42-54): with the denominator crushed to **1**, a tiny short balance redeems far more collateral than ever deposited.

Attack (Ethereum mainnet, block **22,146,340**, **March 2025**, tx `0x9b9a6dd05526a8a4b40e5e1a74a25df6ecccae6ee7bf045911ad89a1dd3f0814`; attacker `0xF6ffBa5cbF285824000daC0B9431032169672B6e`, attack contract `0x80bf7db69556d9521c03461978b8fc731dbbd4e4`; the original tx was front-run by a MEV bot `Yoink` `0xFDe0d1575Ed8E06FBf36256bcdfA1F359281455A`):
1. flash-loans **1,000 WBTC** from Morpho (1e9 sats);
2. `collateralizedMint` with `shares = 2¹²⁸ + 1` → `sharesMinted = 1`;
3. redeems short shares: denominator 1 makes the payout enormous;
4. repays the flash loan; net **+1.14015390 WBTC (~$95.5K)**.

**Loss: ~$95.5K (1.14015390 WBTC).** Bug class: **unsafe `uint256 → uint128` downcast desyncing accounting from issued ERC-1155 supply**.

| Field | Value |
|---|---|
| Date | March 2025 (block **22,146,340**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SilicaPools` `0xf3F84cE038442aE4c4dCB6A8Ca8baCd7F28c9bDe` (v0.8.20) |
| Attacker | `0xF6ffBa5c…2B6e` / contract `0x80bf7db6…d4e4` |
| Attack tx | `0x9b9a6dd05526a8a4b40e5e1a74a25df6ecccae6ee7bf045911ad89a1dd3f0814` |
| Loss | **+1.14015390 WBTC (~$95.5K)** |
| Bug class | `uint128` truncation of `sharesMinted` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-03-Alkimiya_io_exp/Alkimiya_io_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "Alkimiya_io_exp" (rewrite)

1,000 WBTC Morpho flash → `collateralizedMint(2^128+1)` → sharesMinted = 1 → redeem short for 1.14 WBTC.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-03-Alkimiya_io_exp` forks Ethereum at block **22,146,340**:

- PoC: shares 2^128+1; **+114,015,390 sats = 1.14015390 WBTC** (tx `0x9b9a6dd0…0814`).
- Registry notes: classes `vuln/arithmetic/overflow · vuln/arithmetic/precision-loss`.
