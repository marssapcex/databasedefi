# 2023-08 — EHIVE: `stake()` does `staked += amount` **before** `earned += _userEarned(...)` and resets `start` last — pre-plant a 38-day-old `start` with `stake(0)`, then deposit huge principal and the new stake is retroactively paid 38 days of 50% APR; cascade 28 contracts to compound 189.34B → 745.21B EHIVE: +9.33 WETH

**Incident summary:** **`EHIVE`** (`0x4Ae2Cd1F5B8806a973953B76f9Ce6d5FAB9cdcfd`, Solidity v0.8.15, optimizer disabled) has a built-in 50%-APR staking program. `stake()` has a **write-ordering bug** (lines 950-956): when an already-registered staker adds principal it does ① `staked += stakeAmount` → ② `earned += _userEarned(...)` → ③ `start = block.timestamp` (last). `_userEarned` (928-941) computes `earned = staked × 50% × (now − start) / 1 year` — so the **new principal is retroactively credited** with the whole elapsed period since the old `start`. Pre-registering `stake(0)` plants a 38-day-old `start`; depositing huge principal then instantly "earns" ≈5.2% of the full deposit.

Attack (Ethereum, fork block **17,690,497**; prep ≈ 2023-07-14, attack ≈ **21 August 2023** after a 38-day wait, tx `0xad818ec910def08c70ac519ab0fffa084b4178014a91cd8aa2f882d972a511c1`; prep tx `0xd9156f507c701a09d3312e1987383c7c882df50b3127e1adfd74d74052642114`; attacker EOA `0x0195448a9c4adeAf27002C6051c949f3c3234bb5`, contract `0x98c2e1e85f8bf737d9c1450dd26d4a4bf880b892`; EHIVE/WETH pair `0xAE851769593AC6048D36BC123700649827659A82`):
1. pre-deploys **28** `UnstakeContract` instances, each calling `stake(0)` to plant a 38-day-old timestamp;
2. flash-borrows **18 WETH** from Aave, swaps for **191.46 billion EHIVE**;
3. feeds it into a **cascade**: contract `i` re-stakes its full balance (bug → +5.2% minted), unstakes, forwards the larger balance to `i+1` — 28 hops compound **189.34B → 745.21B EHIVE** (≈3.94×);
4. dumps 745.21B EHIVE for **27.33 WETH**, repays 18.009 WETH → final **9.325768301100185740 WETH** net.

**Loss: ~$15K (9.33 WETH).** Bug class: **stake-accounting ordering bug — `staked` increased before `earned` is recomputed, paying freshly deposited principal retroactive APR**.

| Field | Value |
|---|---|
| Date | ~August 21, 2023 (prep ~July 14; fork block **17,690,497**) |
| Chain / block | Ethereum |
| Vulnerable contract | `EHIVE` `0x4Ae2Cd1F5B8806a973953B76f9Ce6d5FAB9cdcfd` (v0.8.15, opt off) |
| Victim pool | EHIVE/WETH pair `0xAE851769593AC6048D36BC123700649827659A82` |
| Attacker | EOA `0x0195448a…4bb5` / contract `0x98c2e1e8…b892` |
| Attack tx | `0xad818ec910def08c70ac519ab0fffa084b4178014a91cd8aa2f882d972a511c1` |
| Loss | **+9.325768 WETH (~$15K)** |
| Bug class | Incorrect ordering in `stake()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EHIVE_exp* reproduction, 2023-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EHIVE_exp" (rewrite)

Plant 38-day `start` via `stake(0)`; 28-hop cascade re-stakes 189.34B → 745.21B EHIVE; dump → **9.325768 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-08-EHIVE_exp` forks Ethereum at block **17,690,497**:

- PoC: 18 WETH Aave flash → 191.46B EHIVE → 745.21B → 27.33 WETH out → **9.325768301100185740 WETH** (tx `0xad818ec9…11c1`).
- Registry notes: classes `vuln/logic/incorrect-order-of-operations · vuln/logic/reward-calculation`.
