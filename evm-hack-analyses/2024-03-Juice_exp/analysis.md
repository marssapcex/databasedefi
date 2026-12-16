# 2024-03 — JuiceStaking: `stake(amount, stakeWeek)` stores the **user-supplied `stakingWeek` verbatim**, and `harvest()` pays `pending + pending·(stakingWeek − 1)·9/100` — pass a huge `stakeWeek` to inflate the bonus without bound: mint 332,238 JUICE and dump into JUICE/WETH: 30.086 ETH

**Incident summary:** **`JuiceStaking`** (`0x8584DdbD1E28bCA4bc6Fb96baFe39f850301940e`, Solidity 0.8.20) pays a staker `pending + bonus`, where `bonus = pending * (stakingWeek - 1) * 9 / 100` (contracts_JuiceStaking.sol:140). The **`stakingWeek` value is passed in verbatim by the user** in `stake(amount, stakeWeek)` — there is no cap and no consistency check against real elapsed weeks — so a huge multiplier inflates the reward unboundedly. Bug class: staking-reward inflation via an **uncapped user-controlled multiplier** (`stakeWeek`).

Attack (Ethereum mainnet, block **19,395,636**, **Mar 9, 2024**, tx `0xc9b2cbc1437bbcd8c328b6d7cdbdae33d7d2a9ef07eca18b4922aac0430991e7`; attacker EOA `0x3fA19214705BC82cE4b898205157472A79D026BE`, contract `0xa8b45dEE8306b520465f1f8da7E11CD8cFD1bBc4`; JUICE `0xdE5d2530A877871F6f0fc240b9fCE117246DaDae`; JUICE/WETH pair `0xBa8381Ed6122829DaA46B0038d980d1c6e17CD7C`):
1. stakes with an inflated `stakeWeek` argument;
2. `harvest()` mints **332,238 JUICE** as inflated reward;
3. dumps the JUICE into the JUICE/WETH pair, draining **~30.6 WETH**;
4. net **+30.086471 ETH (~$54K)**.

**Loss: ~30.086 ETH (~$54K).** Bug class: **staking-reward inflation via an uncapped user-controlled multiplier (`stakeWeek`)**.

| Field | Value |
|---|---|
| Date | Mar 9, 2024 (block **19,395,636**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `JuiceStaking` `0x8584DdbD1E28bCA4bc6Fb96baFe39f850301940e` (0.8.20) |
| Reward token | JUICE `0xdE5d2530A877871F6f0fc240b9fCE117246DaDae` |
| Victim pool | JUICE/WETH pair `0xBa8381Ed6122829DaA46B0038d980d1c6e17CD7C` |
| Attacker | EOA `0x3fA19214…26BE` / contract `0xa8b45dEE…1bBc4` |
| Attack tx | `0xc9b2cbc1437bbcd8c328b6d7cdbdae33d7d2a9ef07eca18b4922aac0430991e7` |
| Loss | **+30.086 ETH** |
| Bug class | Uncapped `stakeWeek` multiplier |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Juice_exp* reproduction, 2024-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Juice_exp" (rewrite)

`stake(amount, hugeStakeWeek)` → `harvest()` mints 332,238 JUICE → dump → **+30.086 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-03-Juice_exp` forks Ethereum at block **19,395,636**:

- PoC: 332,238 JUICE minted; ~30.6 WETH drained; net **+30.086471 ETH** (tx `0xc9b2cbc1…91e7`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/input-validation/missing`.
