# 2023-10 — BelugaDex: Platypus/Wombat-style stableswap where the **deposit → cross-asset-swap → withdraw** sequence is not value-neutral — drive one asset's coverage ratio far above 1 and the other far below, then burn LP at the distorted ratio (262,774.94 LP removes 384,867.83 liability, ~46% premium), loop 10×: 59.13 ETH

**Incident summary:** BelugaDex `Pool` (proxy `0x15A024061c151045ba483e9243291Dee6Ee5fD8A` → impl `0xa403ed95cf10efeffa8128b47b6da8d5e6a27261`, proxy Solidity v0.8.9, opt 200) is a Platypus/Wombat-style single-sided stableswap: each asset (`USDT_LP` `0xCFf307451E52B7385A7538f4cF4A861C7a60192B`, `USDC_LP` `0x7CC32EE9567b48182E5424a2A782b2aa6cD0B37b`) tracks `cash` and `liability`; both swap prices and withdrawal returns are functions of the **coverage ratio `r = cash / liability`**. The exploit is that the **deposit → cross-asset-swap → withdraw** sequence is not value-neutral: skewing coverage far from 1 and then burning LP redeems against the *distorted* ratio for more underlying than deposited — the first withdrawal burns 262,774.94 LP and removes 384,867.83 liability (~46% premium paid by honest LPs).

Attack (Arbitrum, fork block **140,129,166**, **12 October 2023**, tx `0x57c96e320a3b885fabd95dd476d43c0d0fb10500d940d9594d4a458471a87abe`; attacker EOA `0x4843e00ef4c9f9f6e6ae8d7b0a787f1c60050b01`, contract `0x9e8675365366559053f964be5838d5fca008722c`):
1. Balancer Vault flash loan of **299,067.75 USDT + 247,143.54 USDC.e** (0 fee);
2. runs deposit → swap → withdraw **10 times** with hard-coded withdraw sizes (`potentialWithdraws[10]`);
3. each iteration siphons extra USDT/USDC.e out of the pools;
4. net **+38,694.599631 USDT + 57,485.297554 USDC.e → +59.134753734 ETH (~$175K)**.

**Loss: ~$175K (59.13 ETH).** Bug class: **stableswap coverage-ratio accounting manipulation — withdraw returns more value than the LP represents after a deliberately skewed cross-asset swap**.

| Field | Value |
|---|---|
| Date | October 12, 2023 (fork block **140,129,166**) |
| Chain / block | Arbitrum |
| Vulnerable contract | BelugaDex `Pool` proxy `0x15A024061c151045ba483e9243291Dee6Ee5fD8A` → impl `0xa403ed95…7261` (v0.8.9, opt 200) |
| Victim assets | USDT_LP `0xCFf30745…192B`, USDC_LP `0x7CC32EE9…B37b` |
| Attacker | EOA `0x4843e00e…0b01` / contract `0x9e867536…722c` |
| Attack tx | `0x57c96e320a3b885fabd95dd476d43c0d0fb10500d940d9594d4a458471a87abe` |
| Loss | **+59.13 ETH (~$175K)** |
| Bug class | Coverage-ratio manipulation loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BelugaDex_exp* reproduction, 2023-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BelugaDex_exp" (rewrite)

Balancer flash → 10× [deposit, skew swap, withdraw] → 262,774.94 LP → 384,867.83 liability → **+59.13 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-10-BelugaDex_exp` forks Arbitrum at block **140,129,166**:

- PoC: **+38,694.599631 USDT + 57,485.297554 USDC.e** → **+59.134753734 ETH** (tx `0x57c96e32…7abe`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/defi/slippage · vuln/logic/price-calculation`.
