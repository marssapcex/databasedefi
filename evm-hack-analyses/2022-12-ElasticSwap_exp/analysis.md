# 2022-12 — ElasticSwap: `removeLiquidity` clamps `quoteTokenReserveQty` to 0/2 wei while the real balance stays full, so `swapQuoteTokenForBaseToken` prices output off a near-zero implied quote reserve — 187,460.63 USDC.e drained from the TIC/USDC.e `Exchange`

**Incident summary:** **ElasticSwap's `Exchange`** (proxy `0x4ae1Da57f2d6b2E9a23d07e264Aa2B3bBCaeD19A`, impl `0xE3C08c95aa81474f44Bee23f8C45d470ddaD37Be`, Solidity v0.8.4, optimizer on, 100,000 runs) keeps an **`InternalBalances`** struct (`baseTokenReserveQty`, `quoteTokenReserveQty`, `kLast`) separate from the real ERC-20 balances so it can cope with elastic-supply ("rebase") tokens. The swap `swapQuoteTokenForBaseToken` calls `MathLib.calculateBaseTokenQty` feeding it **both** the live token balance *and* the internal reserves. When the internal `baseTokenReserveQty` exceeds the live balance (a "rebase-down / quote-decay" state), `calculateBaseTokenQty` "fixes" the curve by deriving an `impliedQuoteTokenQty` from `internalBase/internalQuote` and then uses the **real base balance as the output reserve** while using the **near-zero implied quote reserve as the input reserve**.

The attacker does not need a rebase token — they manufacture the decay state via `addLiquidity`/`removeLiquidity`: LP-mint math sets internal reserves off the *deposited* quantities, but **`removeLiquidity` clamps `quoteTokenReserveQty` to 0 when the returned qty exceeds the internal qty**. By adding liquidity that inflates only the **base** reserve and then removing it, the attacker drives `internalBalances.quoteTokenReserveQty` down to **2 wei** while tens of thousands of real TIC remain in the pool. The pricing ratio `internalBase/internalQuote` explodes and `impliedQuoteTokenQty` becomes tiny, so a tiny quote input receives nearly the entire real base balance.

Attack (Avalanche C-Chain, fork block **23,563,709**, Dec 2022; reference Ethereum tx `0xb36486f032a450782d5d2fac118ea90a6d3b08cac3409d949c59b43bcd6dbb8f`, Dec 14 2022 — the original ElasticSwap attack on Ethereum stole ~$850K; real attack EOA `0xaef4aCB1245136B7D0C5C517528C7B7D3B8d24A7`, original attacker contract `0x5Cd6365F0e6c514D25ecaC9c4e9Dc4e55b9DAB41`): add-liquidity/remove-liquidity sequence pins the internal quote reserve to 2 wei, then a `swapQuoteTokenForBaseToken` call pays out **187,460.63 USDC.e** (plus 40,607.38 TIC residual).

**Loss (this PoC): 187,460.63 USDC.e drained from the TIC/USDC.e pool (+ 40,607.38 TIC residual); the original Ethereum incident ~$850K.** Bug class: **AMM internal-accounting manipulation — swap output computed against attacker-controllable internal reserve that can be zeroed out, breaking `x·y = k`**.

| Field | Value |
|---|---|
| Date | Dec 2022 (vuln window; reference ETH tx Dec 14, 2022) |
| Chain / block | Avalanche C-Chain, fork block **23,563,709** |
| Vulnerable contract | `Exchange` proxy `0x4ae1Da57f2d6b2E9a23d07e264Aa2B3bBCaeD19A` (impl `0xE3C08c95…37Be`) |
| Victim pool | TIC/USDC.e `Exchange` (base TIC, quote USDC.e) |
| Attacker EOA | `0xaef4aCB1245136B7D0C5C517528C7B7D3B8d24A7` (real); PoC `0x7FA9385b…1496` |
| Attacker contract | original `0x5Cd6365F0e6c514D25ecaC9c4e9Dc4e55b9DAB41` |
| Reference tx | `0xb36486f032a450782d5d2fac118ea90a6d3b08cac3409d949c59b43bcd6dbb8f` (Ethereum) |
| Loss | **187,460.63 USDC.e + 40,607.38 TIC** (ETH original ~$850K) |
| Bug class | AMM internal-accounting manipulation — zeroed internal reserve breaks `x·y = k` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ElasticSwap_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ElasticSwap_exp" (rewrite)

`Exchange` tracks an `InternalBalances` struct separate from real token balances for rebase tokens. `swapQuoteTokenForBaseToken` → `MathLib.calculateBaseTokenQty` receives both the live balance and internal reserves. When internal base exceeds live base, `calculateBaseTokenQty` derives an `impliedQuoteTokenQty` from `internalBase/internalQuote` and uses the real base balance as output reserve with the tiny implied quote reserve as input.

The attacker manufactures that state with `addLiquidity`/`removeLiquidity`: `removeLiquidity` clamps `quoteTokenReserveQty` to 0 when the returned qty exceeds the internal qty. Add liquidity inflating only base, remove it → internal quote reserve = **2 wei** while tens of thousands of real TIC remain. Then a `swapQuoteTokenForBaseToken` pays out **187,460.63 USDC.e** (+ 40,607.38 TIC residual).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-ElasticSwap_exp` forks Avalanche at block **23,563,709**:

- PoC: add/remove liquidity pins `internalBalances.quoteTokenReserveQty` to 2 wei → `swapQuoteTokenForBaseToken` → **187,460.63 USDC.e + 40,607.38 TIC** (reference ETH tx `0xb36486f0…bb8f`).
- Registry notes: Solidity v0.8.4 optimizer on, 100,000 runs; bug class "AMM internal-accounting manipulation — swap output computed against attacker-controllable internal reserve that can be zeroed out, breaking `x·y = k`".
