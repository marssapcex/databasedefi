# 2024-06 — JokInTheBox Staking (ETH): `unstake(stakeIndex)` sets the per-stake `unstaked = true` flag **but never checks it before paying out**, and copies the stake to `memory` so `amountStaked` is never zeroed — the same stake can be unstaked again and again (295 times) until `totalStaked -= amount` underflows: +9.28 ETH

**Incident summary:** **`JokInTheBoxStaking`** (`0xA6447f6156EFfD23EC3b57d5edD978349E4e192d`, Ethereum mainnet, Solidity v0.8.25, optimizer off) lets users stake the **JOK** token (`0xA728Aa2De568766E2Fa4544Ec7A77f79c0bf9F97`, v0.8.9) for a lock period and claim rewards off-chain via signed `withdraw()`, plus principal via `unstake()`. State: `mapping(address => Stake[]) public stakes` (append-only, line 244), each `Stake` carrying `bool unstaked`, `amountStaked`, `lockPeriod`, `stakedDay`, `unstakedDay` (235-241), and a single global `totalStaked` (245). **`unstake(stakeIndex)`** is supposed to return a stake's tokens once: it sets `unstaked = true` (line 424) **but never checks that flag before paying out**, and it reads the stake into a `memory` copy and always transfers `currentStake.amountStaked` — a value never zeroed. So a single stake of `N` JOK can be unstaked over and over; the only thing that stops it is the unrelated `totalStaked -= currentStake.amountStaked` (line 427), a Solidity-0.8 checked subtraction that reverts once cumulative pretend-withdrawals exceed the global `totalStaked`.

Attack (Ethereum mainnet, fork block **20,054,628**, **June 2024**, tx `0xe8277ef6ba8611bd12dc5a6e7ca4b984423bc0b3828159f83b466fdcf4fe054f`; attacker EOA `0xfcd4acbc55df53fbc4c9d275e3495b490635f113`, contract `0x9d3425d45df30183fda059c586543dcdeb5993e6`; JOK/WETH pair `0xaA1d422A2…`):
1. buys a small bag of JOK with 0.2 ETH from the pool;
2. `stake()`s the entire bag once (lock period `1` = no real lock, just >1 day);
3. warps 3 days forward so the lock check passes;
4. calls **`unstake(0)` in a loop until it reverts** — **295 successful withdrawals**, each pulling the same **366,060,210 JOK** out of the contract;
5. sells the accumulated **~107.99 billion JOK** back into the pool for WETH: **+9.28 ETH (~$33–34K)**; the pool's WETH side drained ~11.6 → ~2.1 WETH.

**Loss: ~9.28 ETH.** Bug class: **missing state guard / replay — a stake can be unstaked unlimited times (no `unstaked` check)**.

| Field | Value |
|---|---|
| Date | June 2024 (fork **20,054,628**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `JokInTheBoxStaking` `0xA6447f6156EFfD23EC3b57d5edD978349E4e192d` (v0.8.25) |
| Token / pool | JOK `0xA728Aa2D…F97`; JOK/WETH pair `0xaA1d422A2…` |
| Attacker | EOA `0xfcd4acbc…f113` / contract `0x9d3425d4…93e6` |
| Attack tx | `0xe8277ef6ba8611bd12dc5a6e7ca4b984423bc0b3828159f83b466fdcf4fe054f` |
| Loss | **+9.28 ETH** |
| Bug class | Re-un-stake replay |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *JokInTheBox_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "JokInTheBox_exp" (rewrite)

Stake once → 295× `unstake(0)` (no `unstaked` check) → dump 107.99B JOK → **+9.28 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-JokInTheBox_exp` forks Ethereum at block **20,054,628**:

- PoC: 295 withdrawals of 366,060,210 JOK; net **+9.281 ETH** (tx `0xe8277ef6…054f`).
- Registry notes: classes `vuln/logic/missing-check · vuln/logic/incorrect-state-transition`.
