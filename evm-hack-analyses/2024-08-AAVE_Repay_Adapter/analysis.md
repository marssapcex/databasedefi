# 2024-08 — AAVE ParaSwap Repay Adapter (ETH): `_buyOnParaSwap` approves ParaSwap's `TokenTransferProxy` for the collateral and **never resets it**, then does `address(augustus).call(buyCalldata)` with attacker-controlled calldata checked only by the adapter's own balance deltas — `SimpleSwap` runs arbitrary `callees` (guards trivially bypassable): drain every token the adapter still holds (~$56K total; PoC 0.426 wstETH)

**Incident summary:** `ParaSwapRepayAdapter` (`0x02e7B8511831B1b02d9018215a0f8f500Ea5c6B3`, Aave V3 periphery, Solidity v0.8.10) lets an Aave user repay debt with collateral: `swapAndRepay` (96-139) pulls aTokens, withdraws collateral into the adapter, sells it on ParaSwap (`_buyOnParaSwap`), re-deposits remainder, repays. **`BaseParaSwapBuyAdapter._buyOnParaSwap`** (42-110) has two compounding flaws: (1) **it grants ParaSwap's `TokenTransferProxy` an approval for the collateral and never resets it to 0 after the swap** (76-78) — approve-to-zero is done *before*, never *after*; (2) **it blindly executes attacker-supplied calldata** via `address(augustus).call(buyCalldata)` (94), validating the swap only by **the adapter's own balance deltas** (103-107). ParaSwap's `AugustusSwapper` (`0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57`) → `SimpleSwap` router lets the caller pass arbitrary `callees` + `exchangeData` and runs them with a raw `call` (SimpleSwap.sol:228-361); the only guards — "don't call the TokenTransferProxy" and "no `transferFrom` selector in `exchangeData`" — are trivially bypassable.

Attack (Ethereum mainnet, fork at **20,624,703**, August 2024, tx `0xc27c3ec61c61309c9af35af062a834e0d6914f9352113617400577c0f2b0e9de`; attacker EOA `0x6ea83f23795f55434c38ba67fcc428aec0c296dc`, contract `0x5e2FFf7bBc7c634992170fF18240b8f10c4D48C6`, deploying `0x78B0168a18eF61D7460FAbb4795e5f1A9226583E`; post-mortem SolidityScan):
1. **call 1** to `swapAndRepay` (collateral = wstETH) primes the lingering `TokenTransferProxy` allowance — crafted swap sets `fromToken = WETH` with `fromAmount = 0`, callee = attacker's `withdraw()` handing ParaSwap a token to satisfy the delta check;
2. **call 2** abuses the leftover approval through the router's arbitrary `callees`: the ParameterSwap path moves the adapter's residual collateral (e.g. `transferFrom` via an allowed helper contract) to the attacker;
3. PoC steals **0.425966524925658359 wstETH** (≈$1.24k at the fork); the same routine drains every token left in the adapter — **~$56,000** total across tokens (USDT, WBTC, etc.).

**Loss: ~$56,000.** Bug class: **stale ERC20 approval + unchecked arbitrary external call inside a "swap" that lets an attacker substitute a fake counterparty for the real one**.

| Field | Value |
|---|---|
| Date | August 2024 (fork **20,624,703**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ParaSwapRepayAdapter` `0x02e7B8511831B1b02d9018215a0f8f500Ea5c6B3` (v0.8.10) |
| Victim | The adapter itself (leftover dust balances) |
| Abused swapper | `AugustusSwapper` `0xDEF171Fe…eE57` → `SimpleSwap` router |
| Attacker | EOA `0x6ea83f23…96dc` / contract `0x5e2FFf7b…48C6` |
| Attack tx | `0xc27c3ec61c61309c9af35af062a834e0d6914f9352113617400577c0f2b0e9de` |
| Loss | **0.4259665 wstETH (PoC); ~$56K total** |
| Bug class | Lingering approval + arbitrary call |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AAVE_Repay_Adapter* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AAVE_Repay_Adapter" (rewrite)

Prime `TokenTransferProxy` allowance via crafted swap, then use SimpleSwap's arbitrary callee call to pull the adapter's dust tokens.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-AAVE_Repay_Adapter` forks Ethereum at block **20,624,703**:

- PoC: **0.425966524925658359 wstETH** (≈$1.24k); whole incident ~$56K across tokens (tx `0xc27c3ec6…e9de`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/missing-validation`.
