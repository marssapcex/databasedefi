# 2023-08 — EAC: a **public, unauthenticated** `_swapUForToken(uint256)` (selector `0xe6a24c3f`) makes the fund contract spend **its own 14,300 USDT** buying EAC — sandwich that forced buy on a 3,511.79-EAC pool with a 300,000 USDT DODO flash loan and sell back: +6,376.86 USDT

**Incident summary:** The EAC project's fund/"PlanA" contract behind proxy `0xa08a40e0F11090Dcb09967973DF82040bFf63561` (impl v0.8.9, opt 1) exposes a **public, unauthenticated** function **`_swapUForToken(uint256 amountIn)`** (selector `0xe6a24c3f`) that makes the fund spend **its own USDT** to buy EAC (`0x64f291DE10eCd36D5f7b64aaEbC70943CFACE28E`, Solidity v0.8.13) on the EAC/USDT PancakeSwap pair `0x6901c75C9A0B18687bD6f5764fE7fdD1dbCc316c` (the EAC token itself calls `PlanA()` on every taxed buy/sell, lines 793-798 and 800-811). The pool was **extremely thin** — only **3,511.79 EAC** vs 139,983.37 USDT — so the forced buy could be sandwiched.

Attack (BSC, block **31,273,019**, **29 August 2023**, tx `0x477f9ee698ac8ae800ffa012ab52fd8de39b58996245c5e39a4233c1ae5f1baa`; attacker EOA `0x27e981348c2d1f5b2227c182a9d0ed46eed84946`, contract `0x20dcf125f0563417d257b98a116c3fea4f0b2db2`; DODO DPP flash loan 300,000 USDT fee-free):
1. flash-loans **300,000 USDT**, swaps it all into EAC (pool EAC reserve 3,511.79 → 1,119.21), holding 2,320.81 EAC;
2. calls **`_swapUForToken(14,300e18)`**: the fund spends its own **14,300 USDT** buying EAC at the inflated price (USDT reserve 439,983 → 454,283; EAC 1,119.21 → 1,084.06) — strictly improving the attacker's exit price;
3. sells 2,320.81 EAC back for **306,376.86 USDT**;
4. repays the 300,000 USDT loan → **+6,376.86 USDT (~29 BNB, ~$6.4K)**, from the fund's 14,300 USDT plus pool liquidity.

**Loss: ~6,377 USDT (~$6.4K).** Bug class: **missing access control on a fund-spending function + thin-pool price manipulation (sandwich around a forced victim buy)**.

| Field | Value |
|---|---|
| Date | August 29, 2023 (block **31,273,019**) |
| Chain / block | BSC |
| Vulnerable contract | Fund/PlanA proxy `0xa08a40e0F11090Dcb09967973DF82040bFf63561` (impl v0.8.9) — `_swapUForToken` |
| Token / pool | EAC `0x64f291DE…E28E`; EAC/USDT pair `0x6901c75C…316C` |
| Attacker | EOA `0x27e98134…4946` / contract `0x20dcf125…2db2` |
| Flash-loan source | DODO DPP `0x26d0c625…5618` (300,000 USDT) |
| Attack tx | `0x477f9ee698ac8ae800ffa012ab52fd8de39b58996245c5e39a4233c1ae5f1baa` |
| Loss | **+6,376.86 USDT** |
| Bug class | Permissionless `_swapUForToken` sandwich |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EAC_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EAC_exp" (rewrite)

300K USDT flash buy → `_swapUForToken(14,300e18)` forces fund buy → sell 2,320.81 EAC for 306,376.86 USDT → **+6,376.86 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-EAC_exp` forks BSC at block **31,273,019**:

- PoC: fund **14,300 USDT** force-spent; **+6,376.86** profit (tx `0x477f9ee6…1baa`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/defi/sandwich-attack · vuln/oracle/spot-price`.
