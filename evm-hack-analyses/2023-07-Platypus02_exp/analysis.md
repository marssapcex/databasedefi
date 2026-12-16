# 2023-07 — Platypus Finance (2nd hack): deposit into the **impaired** USDC asset (coverage 0.789) mints bonus LP (85,000 → 91,673.87 LP_USDC), then `withdrawFromOtherAsset` redeems it at **par** from the well-covered USDT.e asset (coverage 1.313): +4,472.38 USDC per flash-loan loop (~$51K across txs)

**Incident summary:** Platypus is a single-sided stableswap; each `Asset` LP contract tracks `cash` and `liability`, and `coverage = cash / liability` measures health. Assets in the same aggregate account (USDC, USDT.e, …) are interchangeable at 1:1. Two design decisions compose: (1) **depositing into an under-covered asset mints *more* LP than deposited** ("impairment gain") — at the fork block USDC coverage was **0.789** (cash 689,203.95 / liability 873,821.95), so an 85,000 USDC deposit minted **91,673.872209 LP_USDC** (lines 508-513); (2) **`withdrawFromOtherAsset` lets that LP be redeemed against a *different*, well-covered asset at full value with no impairment** — USDT.e coverage **1.313** (cash 562,535.69 / liability 428,470.18), so `_withdrawFrom` pays the full requested value (lines 677-736). Mint discounted LP in the sick asset, cash out at par against the healthy one.

Attack (Avalanche C-Chain, fork block **32,470,736**, July 2023, tx `0x4b544e5ffb0420977dacb589a6fb83e25347e0685275a3327ee202449b3bfac6` (multiple txs); attacker EOA `0xc64afc460290ed3df848f378621b96cb7179521a`, contract `0x16a3c9e492dee1503f46dea84c52c6a0608f1ed8`; `Pool` proxy `0xbe52548488992Cc76fFA1B42f3A58F646864df45`, impl `0x7e1333a39aBeD9A5664661957B80ba01D2702B1E`, Solidity 0.8.9):
1. Aave V3 flash loan of **85,000 USDC**;
2. **deposit** → **91,673.872209 LP_USDC** (impairment-gain bonus);
3. **`withdrawFromOtherAsset(USDC, USDTe, 91,673.872209, …)`** → burn LP_USDC, receive **89,575.527681 USDT.e** from the well-covered asset;
4. swap back / repay → **+4,472.378061 USDC** per loop; ~$51K overall.

**Loss: ~$51K; PoC +4,472.38 USDC.** Bug class: **broken accounting invariant — coverage-ratio / impairment-gain asymmetry across assets in one aggregate**.

| Field | Value |
|---|---|
| Date | July 2023 (fork block **32,470,736**) |
| Chain / block | Avalanche C-Chain |
| Vulnerable contract | Platypus `Pool` proxy `0xbe52548488992Cc76fFA1B42f3A58F646864df45` (impl `0x7e1333a3…2B1E`, v0.8.9) |
| Victim assets | LP_USDC `0x06f01502…55e9`, USDT.e asset `0xDEA7bf75…C194` |
| Attacker | EOA `0xc64afc46…521a` / contract `0x16a3c9e4…1ed8` |
| Attack tx | `0x4b544e5ffb0420977dacb589a6fb83e25347e0685275a3327ee202449b3bfac6` |
| Loss | **+4,472.38 USDC (~$51K total)** |
| Bug class | Coverage-ratio arbitrage via `withdrawFromOtherAsset` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Platypus02_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Platypus02_exp" (rewrite)

85,000 USDC → 91,673.87 LP_USDC → withdrawFromOtherAsset to USDT.e → 89,575.53 USDT.e → **+4,472.38 USDC**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-Platypus02_exp` forks Avalanche at block **32,470,736**:

- PoC: Aave V3 85,000 USDC → 91,673.872209 LP_USDC → 89,575.527681 USDT.e → **+4,472.378061 USDC**.
- Registry notes: classes `vuln/logic/incorrect-state-transition · vuln/arithmetic/precision-loss`.
