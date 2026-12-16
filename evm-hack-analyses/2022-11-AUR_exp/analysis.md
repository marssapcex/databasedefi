# 2022-11 — Aurum Finance (AUR): `changeRewardPerNode()` has no access control, so anyone sets the node reward to the pool's whole balance, claims it, and swaps 49.85 BNB out

**Incident summary:** **Aurum Finance** — node-staking token `AurumNodePool` `0x70678291bDDfd95498d1214BE368e19e882f7614` (Solidity v0.8.13, optimizer 200 runs) and reward token `AURUMFinance` (AUR) `0x73A1163EA930A0a67dFEFB9C3713Ef0923755B78` — left its **node-reward parameter setter unprotected**: **`changeRewardPerNode()` is a state-mutating setter with no access control**, so any caller can set the per-node reward to any value. On **22 November 2022** (BSC, fork block **23,282,134**; txs `0xb3bc6ca257387eae1cea3b997eb489c1a9c208d09ec4d117198029277468e25d` and `0x7f031e8543e75bd5c85168558be89d2e08b7c02a32d07d76517cdbb10e279782`) attacker EOA `0x10f7DbB36F9399A9eA8BAa46056C6DdBeaE76250` (per AnciliaInc):
1. calls **`changeRewardPerNode(...)`** to set the reward rate high (to the pool's full AUR balance);
2. claims the node reward — the pool pays out its **entire AUR balance**;
3. swaps the AUR into the **AUR/WBNB PancakeSwap pair** `0xE6B2A82fF7f3414EDC7EF95c42a6014913F8Fd61` for **49.85 BNB**.

**Loss: ~$13.4K — 49.85 BNB** (the entire AUR balance of the node pool, swapped to BNB). Bug class: **missing access control on a state-mutating setter (reward parameter)**.

| Field | Value |
|---|---|
| Date | 22 November 2022 (fork block **23,282,134**) |
| Chain / block | BSC |
| Vulnerable contract | `AurumNodePool` `0x70678291bDDfd95498d1214BE368e19e882f7614` (v0.8.13, optimizer 200) — unprotected `changeRewardPerNode()` |
| Drained asset | `AURUMFinance` (AUR) `0x73A1163EA930A0a67dFEFB9C3713Ef0923755B78` |
| Liquidity pool | AUR/WBNB PancakeSwap pair `0xE6B2A82fF7f3414EDC7EF95c42a6014913F8Fd61` |
| Attacker | EOA `0x10f7DbB36F9399A9eA8BAa46056C6DdBeaE76250` (per AnciliaInc) |
| Attack txs | `0xb3bc6ca257387eae1cea3b997eb489c1a9c208d09ec4d117198029277468e25d`, `0x7f031e8543e75bd5c85168558be89d2e08b7c02a32d07d76517cdbb10e279782` |
| Loss | **~$13.4K — 49.85 BNB** (whole AUR balance of the node pool) |
| Bug class | Missing access control on a state-mutating setter (reward parameter) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AUR_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **Ancilia Inc.** — alert on the AUR exploit (Nov 2022) — <https://twitter.com/AnciliaInc>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AUR_exp" (rewrite)

`AurumNodePool` exposes **`changeRewardPerNode()`** with **no access control** — a state-mutating setter for the reward parameter. Anyone can call it to set the reward-per-node to the pool's entire AUR balance, claim the reward once, and sell the AUR into the **AUR/WBNB** pair `0xE6B2A82f…Fd61` for **49.85 BNB**. The whole flow is a couple of transactions with no flash loan.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-AUR_exp` forks BSC at block **23,282,134**:

- PoC: `changeRewardPerNode()` → claim → pool's entire AUR balance → swap into AUR/WBNB pair → **49.85 BNB (~$13.4K)** (txs `0xb3bc6ca2…e25d`, `0x7f031e85…9782`).
- Registry notes: Solidity v0.8.13, optimizer 200 runs; PoC built on Solc 0.8.34; bug class "missing access control on a state-mutating setter (reward parameter)".
