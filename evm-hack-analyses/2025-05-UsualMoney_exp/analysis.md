# 2025-05 — Usual Money (ETH): `VaultRouter.deposit(...)` unwraps USD0++→USD0 and swaps to sUSDS through a **caller-supplied ParaSwap `swapData`** with only the caller's own `minTokensToReceive` as slippage floor — passed as **1** and routed to an attacker-created USD0/sUSDS pool seeded a block earlier: 15.925 WETH

**Incident summary:** `VaultRouter` (`0xE033cb1bB400C0983fA60ce62f8eCDF6A16fcE09`, Ethereum, Solidity `^0.8.20`, OZ upgradeable) exposes `deposit(augustus, USD0++, amountIn, minTokensToReceive, …, swapData)`: it **unwraps USD0++ 1:1 into USD0** and swaps to sUSDS **via ParaSwap using a `swapData` blob the caller fully controls** (`_convertUSD0ppToTokens` :329-351, `_executeParaswap` :388-440). The only slippage protection is the caller-provided `minTokensToReceive` — and the attacker passed **1**. Because the caller picks the ParaSwap route, the attacker pointed the swap at a **brand-new Uniswap V3 USD0/sUSDS pool it created and seeded one block earlier**, initialized at an arbitrary price: caller-supplied swap venue + ineffective slippage floor → value siphoned into attacker-owned pool and reclaimed (involves the USD0/USD0++ Curve pool `0x1d08E7adC263CfC70b1BaBe6dC5Bb339c16Eec52`).

Attack (Ethereum mainnet, block **22,575,930**, **May 27, 2025**, tx `0x585d8be6a0b07ca2f94cfa1d7542f1a62b0d3af5fab7823cbcf69fb243f271f8`; attacker EOA `0x2ae2f691642bb18cd8deb13a378a0f95a9fee933`, contract `0xf195b8800b729aee5e57851dd4330fcbb69f07ea`):
1. creates and seeds a Uniswap V3 USD0/sUSDS pool at a skewed price;
2. calls `VaultRouter.deposit(...)` with `swapData` routing ParaSwap through that pool and `minTokensToReceive = 1` — the router's USD0++ is unwrapped to USD0 and sold into the attacker pool for almost nothing;
3. reclaims the cheap sUSDS/backing; attacker ETH after **16.1255 ETH**; net attributable **≈15.925 WETH (~$43K)**.

**Loss: ~$43K (15.925 WETH).** Bug class: **caller-supplied swap venue + ineffective slippage floor → value siphoned into attacker-owned pool and reclaimed**.

| Field | Value |
|---|---|
| Date | May 27, 2025 (block **22,575,930**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `VaultRouter` `0xE033cb1bB400C0983fA60ce62f8eCDF6A16fcE09` (^0.8.20) |
| Victim source | VaultRouter/WrappedDollarVault deposit path; Curve USD0/USD0++ `0x1d08E7ad…Eec52` |
| Attacker | EOA `0x2ae2f691…e933` / contract `0xf195b880…7ea` |
| Attack tx | `0x585d8be6a0b07ca2f94cfa1d7542f1a62b0d3af5fab7823cbcf69fb243f271f8` |
| Loss | **≈15.925 WETH (~$43K)** |
| Bug class | Fake swap venue + minTokens=1 |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-UsualMoney_exp/UsualMoney_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "UsualMoney_exp" (rewrite)

Create skewed USD0/sUSDS pool → `deposit(swapData→attacker pool, minTokens=1)` → siphon USD0 → reclaim → 15.925 WETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-UsualMoney_exp` forks Ethereum at block **22,575,930**:

- PoC: attacker ends 16.1255 ETH; **≈15.925 WETH (~$43K)** (tx `0x585d8be6…71f8`).
- Registry notes: classes `vuln/defi/slippage · vuln/logic/missing-check`.
