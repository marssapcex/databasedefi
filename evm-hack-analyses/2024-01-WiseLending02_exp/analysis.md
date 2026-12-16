# 2024-01 — Wise Lending (first write-up): deposit mints shares rounding **down**, withdraw-by-amount burns shares rounding **up**, and `_compareSharePrice` only reverts when the share price **decreases** — donation + `pseudoTotalPool = 2, totalDepositShares = 1` dust state, then ~21 rounds of deposit(2·P − 1)→mint 1 share / withdraw(1)→burn 1 share leave underlying behind and inflate the price; phantom collateral borrows wstETH: ~$464K

**Incident summary:** **`WiseLending`** (`0x37e49bf3749513A02FA535F0CbC383796E8107E4`, Solidity =0.8.23, opt 280) is a share-based money market: each pool tracks `pseudoTotalPool` (notional underlying) and `totalDepositShares` (receipt shares), share price = `pseudoTotalPool / totalDepositShares`. The two conversion helpers round in **opposite, attacker-favourable directions**: **deposit** converts amount→shares rounding **down** (`_handleDeposit → calculateLendingShares(_maxSharePrice: false)`, WiseCore.sol:123-129); **withdraw-by-amount** converts amount→shares rounding **up** (`_preparationsWithdraw → calculateLendingShares(_maxSharePrice: true)`, MainHelper.sol:153-158). The only guard, `_compareSharePrice` (WiseLending.sol:210-230), **reverts only if the share price decreases** — and the asymmetry only ever inflates it, so every step passes.

Attack (Ethereum mainnet, fork at **18,983,652**, Jan 2024, tx `0x04e16a79ff928db2fa88619cdd045cdfc7979a61d836c9c9e585b3d6f6d8bc31`; attacker EOA `0xb90cf1d740b206b6d80854bc525e609dc42b45dc`, contract `0x91c49cc7fbfe8f70aceeb075952cd64817f9d82c`; victim pool `PendlePowerFarmToken` PLP-stETH-Dec2025 `0xB40b073d7E47986D3A45Ca7Fd30772C25A2AD57f`; prize wstETH `0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0`):
1. seeds a fresh pool 1:1, then **donates** an equal amount of pool token directly to `WiseLending` — the `_cleanUp` sweep folds it into `pseudoTotalPool` while `totalDepositShares` is unchanged → share price doubles;
2. withdraws all its shares → pool left at `pseudoTotalPool = 2, totalDepositShares = 1`;
3. runs ~**21 rounds** of `depositExactAmount(pseudoTotalPool*2 − 1)` (mints exactly **1** share, floor) → `withdrawExactAmount(1)` (burns exactly **1** share, ceil, removing only 1 wei) — each round donates underlying while share count stays 1, inflating the price arbitrarily;
4. the inflated share backs a phantom collateral position that borrows **wstETH** from the pool → ~**$464,000** across the drained pools.

**Loss: ~$464K.** Bug class: **share-accounting rounding asymmetry → share-price inflation → broken collateral valuation**.

| Field | Value |
|---|---|
| Date | Jan 2024 (fork at **18,983,652**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WiseLending` `0x37e49bf3749513A02FA535F0CbC383796E8107E4` (0.8.23, opt 280) |
| Victim pool | `PendlePowerFarmToken` `0xB40b073d…D57f` |
| Borrowed asset | wstETH `0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0` |
| Attacker | EOA `0xb90cf1d7…45dc` / contract `0x91c49cc7…d82c` |
| Attack tx | `0x04e16a79ff928db2fa88619cdd045cdfc7979a61d836c9c9e585b3d6f6d8bc31` |
| Loss | **~$464,000** |
| Bug class | Rounding asymmetry + donation share inflation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WiseLending02_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WiseLending02_exp" (rewrite)

Donation → pool 2/1 → 21 rounds of floor-mint / ceil-burn 1 share → price inflated → borrow wstETH → ~$464K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-WiseLending02_exp` forks Ethereum at block **18,983,652**:

- PoC: dust state `pseudoTotalPool = 2, totalDepositShares = 1`; ~21 rounds; ~$464,000 (tx `0x04e16a79…bc31`).
- Registry notes: classes `vuln/arithmetic/rounding-direction · vuln/arithmetic/rounding`.
