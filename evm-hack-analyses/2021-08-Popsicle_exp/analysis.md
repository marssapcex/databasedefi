# 2021-08 — Popsicle Finance (Sorbetto Fragola): transferring a PLP share does not move the reward debt, so rewards are claimed twice

**Incident summary:** Popsicle Finance's **Sorbetto Fragola** is a Uniswap v3 liquidity optimizer: users deposit tokens, receive Popsicle LP (**PLP**) shares, and can later call `collectFees()` to claim the fees their share of the pool has earned. Fees are tracked MasterChef-style: the vault keeps `token0PerShareStored`/`token1PerShareStored` snapshots and per-user `token0Rewards`/`token1Rewards` accumulators, updated on deposit by storing `token0PerSharePaid` per account. **When a PLP token is transferred, however, the recipient's `tokenPerSharePaid` is not synchronised with the sender's** — the `transfer` hook that should move the reward debt is missing. That lets the same share earn the fee increment more than once: on **3–4 August 2021** (tx at 22:53 UTC on 3 August) an attacker deployed three contracts A, B, C and looped, for **eight** Fragola pools: `A.deposit()` (with flash-loaned liquidity), `A.transfer(B)`, `B.collectFees()`, `B.transfer(C)`, `C.collectFees()`, then C transferred the PLP back to A, A withdrew its liquidity, and B and C collected again — the contract believing the attacker had earned fees equal to the pool's whole TVL. Loss: **~$20.7M** (Popsicle) across 8 of the vaults (~85% of Fragola liquidity; e.g. 2,101,236.92 USDT, 2,203,367.84 USDC, 1,318.94 WETH, 48.37 WBTC, 163,646.20 DAI in the single reproduced PoC; press quotes 2.6k WETH, 96 WBTC, 5.4M USDC, 5M USDT, 160k DAI, 10k UNI). The attacker swapped to ETH on Uniswap and passed the funds through Tornado.Cash. Popsicle offered a **$1M bounty** for return, credited BlockSec's analysis, and later repaid victims in nICE. The code had been audited by PeckShield (June 2021); CertiK's audit was in progress.

| Field | Value |
|---|---|
| Date | 3–4 August 2021 (critical tx 22:53 UTC, 3 Aug 2021) |
| Chain / block | Ethereum mainnet; registry PoC forks at **12,955,000** |
| Vulnerable contract | `SorbettoFragola` (PLP vault) — e.g. USDT/WETH vault `0xc4ff55a4329f84f9Bf0F5619998aB570481EBB48` (Solidity v0.7.6, optimizer 800 runs) |
| Victim vaults (8) | `0xc4ff55…`, `0xd63b34…`, `0x0A8143…`, `0x98d149…`, `0xB53Dc3…`, `0x6f3F35…`, `0xDD9011…`, `0xE22EAC…` |
| Attacker EOA | `0xf9E3D08196F76f5078882d98941b71C0884BEa52` |
| Attacker contract | `0xdFb6faB7f4bc9512d5620e679E90D1C91C4EAdE6` (plus helper contracts A, B, C) |
| Attack tx | `0xcd7dae143a4c0223349c16237ce4cd7696b1638d116a72755231ede872ab70fc` |
| Loss | **~$20.7M** across 8 vaults (Popsicle); PoC at fork block: 2,101,236.92 USDT + 2,203,367.84 USDC + 1,318.94 WETH + 48.37 WBTC + 163,646.20 DAI + 6,630.66 UNI; press: 2.6k WETH, 96 WBTC, 5.4M USDC, 5M USDT, 160k DAI, 10k UNI |
| Bug class | Missing reward-debt synchronisation on LP-token `transfer` — double-claiming via un-migrated `tokenPerSharePaid` |

## Sources (analysis articles)

1. **BlockSec** — *The Analysis of the Popsicle Finance Security Incident*, 4 August 2021 — <https://blocksecteam.medium.com/the-analysis-of-the-popsicle-finance-security-incident-9d9d5a3045c1>
2. **Popsicle Finance team** — *Popsicle Finance Post Mortem — After Fragola Hack*, 4 August 2021 — <https://popsiclefinance.medium.com/popsicle-finance-post-mortem-after-fragola-hack-f45b302362e0>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. BlockSec — "The Analysis of the Popsicle Finance Security Incident" (rewrite)

On **Aug 4th, 2021**, Popsicle Finance suffered a huge financial loss (over **$20M**) from an attack. After manual analysis, BlockSec confirms it is a **double-claiming** attack: a loophole in the reward system lets the attacker claim rewards repeatedly. The analysis uses the attack transaction `0xcd7dae143a4c0223349c16237ce4cd7696b1638d116a72755231ede872ab70fc`.

### Background

Popsicle Finance is a yield-optimization platform supporting vaults on multiple chains. A user invokes `deposit` to provide liquidity and gets Popsicle LP tokens (PLP). Popsicle then manages the liquidity (interacting with platforms such as Uniswap); the user can call `withdraw` to recover liquidity based on PLP. Incentive rewards come from the liquidity and accumulate over time; the user calls `collectFees` to claim them — the key to this attack.

### Vulnerability analysis

In `collectFees`, `token0Reward` and `token1Reward` (the rewards for the LP token pair) are calculated for the user. The calculation is straightforward, but the function uses a modifier named `updateVault` to update rewards. `updateVault`:

1. calls `_earnFees` to get accumulated fees from the pool;
2. calls `_tokenPerShare` to update `token0PerShareStored` and `token1PerShareStored`, representing the amount of token0/token1 in the pool per share;
3. calls `_fee0Earned` and `_fee1Earned` to update the user's rewards (`token0Rewards`, `token1Rewards`).

`_fee0Earned` and `_fee1Earned` share the same logic:

```
user.token0Rewards += PLP.balanceOf(account) * (fee0PerShare - user.token0PerSharePaid) / 1e18
```

The calculation is **incremental**: even if the user does NOT hold PLP tokens, the calculated reward remains the value stored in `token0Rewards`. Hence two observations:

1. a user's rewards are stored in `token0Rewards`/`token1Rewards`, which are **not associated with any PLP token**;
2. `collectFees` relies only on the state of `token0Rewards`/`token1Rewards`, so **rewards can be withdrawn without holding PLP**.

In the real world this is like a bank giving a deposit certificate that is neither anti-counterfeiting nor tied to the holder — anyone can duplicate it and spread copies to profit.

### Attack flow

1. The attacker created three contracts: one to launch the attack, two to call `collectFees` and fetch rewards.
2. Used a flash loan from AAVE.
3. Launched the **Deposit–Withdraw–CollectFees** cycle: **8 cycles in total**, withdrawing large liquidity from multiple Popsicle vaults.
4. Repaid the flash loan and laundered profits through Tornado.Cash.

### Profit analysis

The attacker harvested **$20M** from Popsicle Finance: **2.56K WETH, 96.2 WBTC, 160K DAI, 5.39M USDC, 4.98M USDT, 10.5K UNI**. The attacker exchanged other tokens to ETH via Uniswap/WETH and laundered via Tornado.Cash.

---

## 2. Popsicle Finance team — "Popsicle Finance Post Mortem — After Fragola Hack" (rewrite)

Yesterday at **10:53 PM UTC** a hacker executed a transaction that drained **85% of the Sorbetto Fragola (UniswapV3 Optimizer) pools**. Only the Sorbetto Fragola contracts were affected; nICE staking, ICE farming and ICE token contracts were not. The hacker tx: `0xcd7dae143a4c0223349c16237ce4cd7696b1638d116a72755231ede872ab70fc`.

### What actually happened?

How Fragola works: (1) user funds go straight to Uniswap v3; (2) Popsicle Liquidity Provider (PLP) shares go to the user; (3) the contract records the user, how much they put in, and **the state when they deposited**; (4) the contract checks the user's position and how much fee they earned proportionally to the pool; (5) the contract pays out fees per the set parameters.

The hacker exploited step 3, specifically the **state** function. On deposit, it updates `token0PerSharePaid` and `token1PerSharePaid` to track the state at which the user entered the pool, so the contract can pay the user fees from that state onward. **The hacker made the contract believe he had earned as many fees as the total TVL of the pool and was therefore entitled to the $20.7M in the pool.** This was only possible because everything happened within one transaction (via flash loan).

The hacker swapped the captured coins for ETH on Uniswap and pushed them through Tornado.Cash (five swap transactions listed). "Sadly, neither we nor our 2 editors (Peckshield & Certik) noticed this bug." For an in-depth code analysis, the post points to BlockSec's article.

### So, now what?

The team offered the hacker a **$1,000,000 clean bounty**, paid in any currency, if funds are returned. Deposits to all pools are locked; the unaffected pools available for withdrawal were AXS/ETH, YGG/USDC, LINK/ETH and all EURt pools (recently added, or — for LINK/ETH — little TVL). Team members were large depositors themselves. Ideas floated for compensation (not final): (1) raise Popsicle protocol fees from 10% to 15%, with 5% to the loss pool; (2) stake team-allocated tokens as nICE and pay all earnings to the loss pool; (3) issue a debt token; (4) use team & DAO funds as collateral to borrow and repay over a year or more. (The team later, on 29 October 2021, distributed the ICE repayment for the hack at a $29/ICE valuation, partly from founder Danielesesta's personal allocation, with 20% extra nICE for holders through 3 August 2022.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-08-Popsicle_exp` replays the Deposit–Transfer–CollectFees cycle on a mainnet fork at block **12,955,000**:

- The PoC's three contracts reproduce `A.deposit()` → `A.transfer(B)` → `B.collectFees()` → `B.transfer(C)` → `C.collectFees()` → back to A → `withdraw()` across the eight Fragola vaults (`0xc4ff55…`, `0xd63b34…`, `0x0A8143…`, `0x98d149…`, `0xB53Dc3…`, `0x6f3F35…`, `0xDD9011…`, `0xE22EAC…`).
- Assets drained at the fork block: **2,101,236.92 USDT, 2,203,367.84 USDC, 1,318.94 WETH, 48.37 WBTC, 163,646.20 DAI, 6,630.66 UNI** (per-vault; rekt's summary: 2.6K WETH, 5.4M USDC, 5M USDT, 160K DAI, 10K UNI, 96 WBTC; BlockSec: 2.56K WETH, 96.2 WBTC, 160K DAI, 5.39M USDC, 4.98M USDT, 10.5K UNI).
- Registry notes: `SorbettoFragola` Solidity v0.7.6 (optimizer 800 runs); attacker EOA `0xf9E3D08196F76f5078882d98941b71C0884BEa52`; attacker contract `0xdFb6faB7f4bc9512d5620e679E90D1C91C4EAdE6`; attack tx `0xcd7dae14…70fc`.
