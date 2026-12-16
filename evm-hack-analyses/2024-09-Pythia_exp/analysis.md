# 2024-09 — Pythia Staking (ETH): `AbstractRewards` ships `adjustPointsForTransfer(from, to, shares)` to carry the reward debt with a share transfer — **but `PythiaTokenStaking` never calls it** and doesn't override `_update` — so `SPythia.transfer()` moves the balance while leaving the sender's negative `pointsCorrection` behind and giving the recipient **zero reward debt**: a fresh helper looks like a genesis holder and claims the full accumulated reward: ~21 ETH

**Incident summary:** **`PythiaTokenStaking`** (`0xe2910b29252F97bb6F3Cc5E66BfA0551821C7461`, Ethereum) is a single-sided staking pool where you deposit PYTHIA (`0x66149ab384Cc066FB9E6bC140F1378D1015045E9`) via `stake(amount)` and receive an ERC20 receipt token **SPythia** (the contract *is* that ERC20), with rewards in PYTHIA paid pro-rata to SPythia via the "magnified dividend" math of `AbstractRewards` and a growing `shareBasedPoints` accumulator (`PythiaEscrowRewards` `0x0EF1C026c6Ed555432a39Ae2b5D8c246e75eF75e`). Staking mints SPythia and books a "reward debt" (`pointsCorrection`) so you can't claim rewards accrued before you staked. **The fatal mistake:** `AbstractRewards` *ships* a helper `adjustPointsForTransfer(from, to, shares)` (AbstractRewards.sol:60-64) to move the reward debt alongside any share transfer — **but `PythiaTokenStaking` never calls it**; it only adjusts points inside `mint`/`burn` (PythiaTokenStaking.sol:63-71) and does **not** override OpenZeppelin's ERC20 `_update`. A plain `SPythia.transfer(...)` therefore moves the balance (which drives the reward formula) while leaving the sender's negative `pointsCorrection` behind and giving the **recipient zero reward debt** — a fresh address receiving SPythia looks to the reward math like it has held those shares since genesis: `getCumulativePayouts(fresh) = shareBasedPoints * balance / SCALING_FACTOR` with no correction term, so it can immediately claim the **entire accumulated reward** on the full balance.

Attack (Ethereum mainnet, tx `0x7e19f8edb1f1666322113f15d7674593950ac94bbc25d2aff96adabdcae0a6c3`; attacker EOA `0xd861e6f1760d014d6ee6428cf7f7d732563c74c0`, contract `0x542533536e314180e1b9f00b2c046f6282eb3647`; PYTHIA/WETH pair `0xb0128508DfAF85D49F119D59F46E2aAC40391dcE`):
1. buys PYTHIA with 0.5 ETH, `stake`s → mints 348.75 SPythia;
2. `transfer`s the SPythia to a brand-new `Helper` contract (reward debt **not** carried);
3. Helper `claimRewards()` → pulls the full cumulative PYTHIA reward (21.86 PYTHIA in cycle 1);
4. Helper ships the PYTHIA reward **and** the SPythia back to the attacker;
5. attacker `stake`s the freed PYTHIA reward → mints *more* SPythia; repeats **30×** — each cycle the growing balance is re-claimed in full;
6. turns 0.5 ETH into **880.10 SPythia** (2.52× inflation) plus 531.35 PYTHIA escrowed; ~**21 ETH** total per the PoC header.

**Loss: ~21 ETH.** Bug class: **reward-debt reset via receipt-token transfer (missing points adjustment / state update)**.

| Field | Value |
|---|---|
| Date | September 2024 |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `PythiaTokenStaking` `0xe2910b29252F97bb6F3Cc5E66BfA0551821C7461` |
| Reward / escrow | `PythiaEscrowRewards` `0x0EF1C026c6Ed555432a39Ae2b5D8c246e75eF75e` |
| Token | PYTHIA `0x66149ab384Cc066FB9E6bC140F1378D1015045E9` |
| Liquidity | PYTHIA/WETH pair `0xb0128508DfAF85D49F119D59F46E2aAC40391dcE` |
| Attacker | EOA `0xd861e6f1…74c0` / contract `0x54253353…3647` |
| Attack tx | `0x7e19f8edb1f1666322113f15d7674593950ac94bbc25d2aff96adabdcae0a6c3` |
| Loss | **~21 ETH** |
| Bug class | Missing reward-debt adjustment on transfer |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Pythia_exp* reproduction, 2024-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Pythia_exp" (rewrite)

`SPythia.transfer` to fresh helper resets reward debt to zero → claim full cumulative PYTHIA → restake → repeat 30×.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-09-Pythia_exp` reproduces the September 2024 incident:

- PoC: 0.5 ETH → 880.10 SPythia + 531.35 PYTHIA; 30 loops; **~21 ETH** (tx `0x7e19f8ed…a6c3`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/reward-calculation`.
