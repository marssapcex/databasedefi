# 2023-07 — WGPT (AiWGPTToken): the sell-side `transferFrom` hook calls `router.removeLiquidity()` on **protocol-owned LP** and sends the withdrawn BUSD-T + WGPT to the token contract — not back to the pool — then the attacker `skim()`s the imbalance: loop 540× and dump, netting 76,944.26 BUSD-T (~$80K)

**Incident summary:** **`AiWGPTToken` (WGPT)** (`0x1f415255f7E2a8546559a553E962dE7BC60d7942`, Solidity v0.6.12, optimizer off) is a hand-rolled deflationary ERC20 (owner-registered `_swapPairList` lines 339-341; `burnToken = true`, `burnRate = 2000` = 20% at the fork block; 5% buy fee `buyRate = 500` lines 397-399). Its `transferFrom` hook runs a self-managed burn on sells into a registered pair that calls the PancakeSwap router to **`removeLiquidity()` using LP tokens the WGPT contract itself holds** (lines 369-381 → `sellburnToken` 410-415 → `removeLp` 416-425). The LP amount comes from a manipulable, mis-scaled price (`callPrice()` returns `lpPrice * 2` plus flat `lpNumber = 1e15`, lines 403-409, 411). The withdrawn BUSD-T + WGPT go **to the WGPT contract**, not back to the pool — each sell physically removes real liquidity that the attacker then sweeps with `skim()`.

Attack (BSC, block **29,891,709**, **2023-07-12**, tx `0x258e53526e5a48feb1e4beadbf7ee53e07e816681ea297332533371032446bfd`; attacker EOA `0xdC459596aeD13B9a52FB31E20176a7D430Be8b94`, contract `0x5336a15f27b74f62cc182388c005df419ffb58b8`; WGPT/BUSD-T pair `0x5a596eAE0010E16ed3B021FC09BbF0b7f1B2d3cD`):
1. **flash-borrows** a large BUSD-T stack (nested DODO DPP loans + a 76,727 BUSD-T PancakeSwap-V3 flash);
2. **buys ~64,680 WGPT** with 200,000 BUSD-T;
3. **loops 540 times**: transfer ~1% of WGPT into the pair → hook fires `removeLiquidity()` ejecting BUSD-T + WGPT to the WGPT contract → `skim()` the pair to harvest the imbalance — siphoning real BUSD-T while the WGPT balance barely shrinks;
4. dumps remaining WGPT for a final **306,951 BUSD-T**; repays all flash loans → **+76,944.26 BUSD-T** (~$80K).

**Loss: ~$80K (76,944.26 BUSD-T).** Bug class: **token transfer hook that calls `router.removeLiquidity()` on protocol-owned LP, draining the pool on every sell (broken AMM accounting / mis-priced self-burn)**.

| Field | Value |
|---|---|
| Date | 2023-07-12 (block **29,891,709**) |
| Chain / block | BSC |
| Vulnerable contract | `AiWGPTToken` `0x1f415255f7E2a8546559a553E962dE7BC60d7942` (v0.6.12) |
| Victim pool | WGPT/BUSD-T pair `0x5a596eAE0010E16ed3B021FC09BbF0b7f1B2d3cD` |
| Attacker | EOA `0xdC459596…8b94` / contract `0x5336a15f…58b8` |
| Attack tx | `0x258e53526e5a48feb1e4beadbf7ee53e07e816681ea297332533371032446bfd` |
| Loss | **+76,944.26 BUSD-T (~$80K)** |
| Bug class | Sell hook removeLiquidity + skim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WGPT_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WGPT_exp" (rewrite)

540× [1% WGPT sell → hook `removeLiquidity` → `skim()`] → dump → **+76,944.26 BUSD-T**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-WGPT_exp` forks BSC at block **29,891,709**:

- PoC: 0 start → **76,944.26 BUSD-T** after (tx `0x258e5352…6bfd`).
- Registry notes: classes `vuln/defi/slippage · vuln/oracle/spot-price · vuln/access-control/missing-auth`.
