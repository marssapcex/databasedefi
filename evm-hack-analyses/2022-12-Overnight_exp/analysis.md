# 2022-12 — Overnight Finance USD+: `redeem()` pays against `totalNetAssets() − netAssetValue()`, both read off the spot composition of the Synapse nUSD stable pool — a flash-loaned one-sided add / 9× imbalanced remove skews NAV, mint+redeem nets +144,303 USDC in one block

**Incident summary:** **`USD+`** (Overnight `USD+` Exchange proxy `0x73cb180bf0521828d8849bc8CF2B920918e23032`, impl `0x7dc48fec48cfd5448a54915ae0b1c30a3ce57502`, Avalanche C-Chain) is a rebasing/yield stablecoin: you `buy()` it with USDC and you can `redeem()` it back. The protocol decides how much real value sits behind every `USD+` by reading the *current* value of its strategy positions, partly parked as liquidity in the **Synapse nUSD stable-pool** (`SwapFlashLoan` `0xED2a7edd7413021d440b09D654f3b87712abAB66`, Solidity v0.7.x Saddle/Synapse stableswap fork). The two view functions trusted are **`netAssetValue()`** (`0xc2c84ca763572c6aF596B703Df9232b4313AD4e3`) and **`totalNetAssets()`** (`0x9Af655c4DBe940962F776b685d6700F538B90fcf`); `redeem()` pays out against the gap `totalNetAssets() − netAssetValue()`, the "headroom" of redeemable value — and both numbers depend on the **spot composition of the Synapse pool**, freely manipulable inside a single transaction.

Attack (Avalanche C-Chain, fork block **23,097,846**, 2022-12-02, fork timestamp `1669941485`; attacker contract `0xfe2c4cb637830b3f1cdc626b99f31b1ff4842e2c`; flash loans Aave V2 `0x4F01AeD1…A5A2C` USDC.e + Aave V3 `0x794a6135…814aD` USDC), repeatedly:
1. borrows extra USDC.e against a Benqi deposit to amplify capital;
2. **adds** all of it to the Synapse pool one-sidedly (USDC.e only);
3. **removes liquidity imbalanced 9 times** to drag the pool's internal `D`/virtual-price into a distorted state that over-values `USD+`'s holdings;
4. calls `USDplus.buy(USDC, …)` — routing the deposit through `Swap.addLiquidity(USDC.e)` — padding the position;
5. redeems at the manipulated NAV, then unwinds and repays the flash loans.

**Loss (this PoC, single fork block): +144,303 USDC net to the attacker (36,000 → 180,303 USDC). The full real-world incident across the protocol was ~$1.6M.** Bug class: **price-oracle manipulation — spot-AMM-priced NAV + mint/redeem in the same flash-loan**.

| Field | Value |
|---|---|
| Date | 2022-12-02 (fork block **23,097,846**, timestamp `1669941485`) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | Overnight `USD+` Exchange proxy `0x73cb180b…b23032` (impl `0x7dc48fec…57502`) |
| NAV oracles abused | `netAssetValue()` `0xc2c84ca7…3AD4e3`; `totalNetAssets()` `0x9Af655c4…B90fcf` |
| Manipulated price source | Synapse nUSD `SwapFlashLoan` `0xED2a7edd7413021d440b09D654f3b87712abAB66` |
| Attacker contract | `0xfe2c4cb637830b3f1cdc626b99f31b1ff4842e2c` |
| Flash-loan sources | Aave V2 pool `0x4F01AeD1…A5A2C` (USDC.e) + Aave V3 pool `0x794a6135…814aD` (USDC) |
| Loss | **+144,303 USDC PoC net; ~$1.6M real-world** |
| Bug class | Price-oracle manipulation — spot-AMM-priced NAV + mint/redeem |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Overnight_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Overnight_exp" (rewrite)

`USD+` mints on `buy()` and pays on `redeem()` against `totalNetAssets() − netAssetValue()`, both derived from the current value of strategy positions including the **Synapse nUSD stable pool** — a manipulable spot composition.

1. Stack Aave V2 (USDC.e) + Aave V3 (USDC) flash loans; amplify via Benqi.
2. Add USDC.e one-sided to the Synapse pool, then remove liquidity imbalanced **9 times** to distort `D`/virtual price.
3. `USDplus.buy(USDC, …)` via `addLiquidity(USDC.e)`, padding the position at the skewed NAV.
4. `redeem()` at the manipulated NAV, unwind, repay → **+144,303 USDC** in one fork block (36,000 → 180,303).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-Overnight_exp` forks Avalanche at block **23,097,846**:

- PoC: Aave V2+V3 flash loans → Benqi amplification → one-sided add + 9× imbalanced remove on Synapse nUSD `0xED2a…AB66` → `buy`/`redeem` USD+ → **+144,303 USDC** (real-world ~$1.6M).
- Registry notes: Synapse pool v0.7.x; bug class "price-oracle manipulation — spot-AMM-priced NAV + mint/redeem in the same flash-loan".
