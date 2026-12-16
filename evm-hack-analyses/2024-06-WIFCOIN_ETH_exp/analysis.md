# 2024-06 — WIFStaking (ETH): `claimEarned()` pays `amount × apr / 10000` **without any elapsed-time check or lock enforcement** (everything else gates on `endstakeAt`) and only resets a field it never reads — call it in a tight loop in one tx: 392 × 6% of the stake = 1,021,686,633.8 WIF, sell: +3.41 ETH

**Incident summary:** **`WIFStaking`** (`0xA1cE40702E15d0417a6c74D0bAB96772F36F4E99`, Ethereum mainnet, Solidity v0.8.16, optimizer 1000) is a single-token staking contract for **WIF** (9 decimals, `0xBFae33128ecF041856378b57adf0449181FFFDE7`) with four plans configured in the constructor (lines 865-882): plan 0 (0.5%, 15d), 1 (1%, 30d), 2 (3%, 90d), 3 (6%, 180d). **`claimEarned()`** pays staking rewards computed as a **fixed fraction of the staked principal** (`amount × apr / 10000`) but **never checks elapsed time and never enforces the lock period**. Every other reward-paying function (`earnedToken`, `unstake`) gates behind `endstakeAt <= block.timestamp`; `claimEarned` does not (contracts_WIFStaking.sol:999-1031) — it merely resets `stakeAt = block.timestamp` after paying, a value the function never reads. Because payout per call is constant and independent of time, it can be called in a tight loop in a single transaction, harvesting `apr%` of the stake on *every iteration* until the contract runs out of WIF.

Attack (Ethereum mainnet, block **20,103,189**, **2024-06-16** ~08:34 UTC, txs `0xda8f6a4bed7e5689a343d111632d37480c0316f1d20b732803c4bd482823e284` (TX1), `0x58424115…`; attacker EOA `0x394ba273315240510b61ca22ba152e3478a45892`, contract `0x93d4f6f84d242c7959f8d1f1917ddbc9fb925ada`; WIF/WETH pair `0x64571ea88C809abeeA5DdbEb7427eF37F87946D0`):
1. buys **48.27M WIF** with 0.3 ETH on Uniswap V2;
2. stakes all of it into **plan 3** (`stake(3, 48.27M WIF)`, 6% APR, 180-day lock);
3. loops **`claimEarned(3, 10)`** until it reverts — each successful call mints **2,606,343.5 WIF** after a 10% burn: **392 successful claims → 1,021,686,633.8 WIF**; the 393rd reverts `SafeMath: subtraction overflow` (the contract's WIF balance can't cover it);
4. sells all 1.021B WIF back into the WIF/WETH pair → **3.706 ETH**;
5. net **+3.4065 ETH** (0.3 ETH start); the staked 48.27M WIF is abandoned but irrelevant — ~21× the entire pre-existing reward pool.

**Loss: ~3.41 ETH.** Bug class: **missing time/lock gating on reward accrual + repeated claim → reward-pool drain**.

| Field | Value |
|---|---|
| Date | 2024-06-16 (block **20,103,189**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `WIFStaking` `0xA1cE40702E15d0417a6c74D0bAB96772F36F4E99` (v0.8.16) |
| Reward token | WIF `0xBFae33128ecF041856378b57adf0449181FFFDE7` (9 dec) |
| Victim pool | WIF/WETH pair `0x64571ea88C809abeeA5DdbEb7427eF37F87946D0` |
| Attacker | EOA `0x394ba273…5892` / contract `0x93d4f6f8…5ada` |
| Attack tx | `0xda8f6a4bed7e5689a343d111632d37480c0316f1d20b732803c4bd482823e284` |
| Loss | **+3.4065 ETH** |
| Bug class | Ungated `claimEarned` loop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *WIFCOIN_ETH_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "WIFCOIN_ETH_exp" (rewrite)

Stake 48.27M WIF in plan 3 → 392× `claimEarned` pays 6% each → sell 1.021B WIF → **+3.41 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-WIFCOIN_ETH_exp` forks Ethereum at block **20,103,189**:

- PoC: 392 claims × 2,606,343.5 WIF; net **+3.4065 ETH** (tx `0xda8f6a4b…e284`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/logic/missing-check`.
