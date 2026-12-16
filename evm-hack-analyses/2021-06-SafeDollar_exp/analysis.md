# 2021-06 — SafeDollar: a fee-on-transfer stake token drains `lpSupply` to 2, so `accSdoPerShare` explodes

**Incident summary:** SafeDollar (SDO) was an algorithmic stablecoin on Polygon. Its `SdoRewardPool` is a MasterChef-style farm where stakers earn SDO. In MasterChef the reward-per-share rate is computed as `accRewardPerShare += reward × 1e18 / lpSupply`, where `lpSupply` in this fork is **`lpToken.balanceOf(pool)`** — the live PLX balance of the contract. **PLX is a fee-on-transfer ("deflationary") token**: when a user deposits 100 PLX, the pool receives fewer than 100, but on withdrawal the pool sends back the full 100, so each deposit/withdraw round trip **shrinks the pool's PLX balance**. On **28 June 2021** the attacker (with an initial tiny PLX deposit made hours earlier from a first contract) flash-borrowed a large amount of PLX from multiple PolyDex pools, looped deposit/withdraw in `SdoRewardPool` through ~101 transactions until the contract's PLX balance was down to **2 wei** — making `lpSupply` 2 — then called `updatePool()`/`withdraw()` from the first contract. With `lpSupply = 2`, `accSdoPerShare` became **1,142,913,215,739,484,400 SDO per PLX**; the pending claim on the tiny early deposit minted **831,309,277,244,108,000 SDO** (≈ 831 quadrillion; SlowMist counts ~27.98B residual SDO in the reproduction) and the attacker dumped them into the SDO pairs, draining **202,230 USDC + 46,000 USDT (~$248,000)**. The team paused the protocol and SDO went to ~$0. The registry reproduces the loop against the SDO/USDC PolyDex pair `0x364A9222b1d9CE64725Cb3FfA32aF3Cf99d5BdE6` for **188,156.50 USDC**.

| Field | Value |
|---|---|
| Date | 28 June 2021, 03:48:36 UTC (attack); contracts deployed hours earlier |
| Chain / block | Polygon; registry PoC forks at block **16,225,172** |
| Vulnerable contract | `SdoRewardPool` (MasterChef fork) — `0x17684f4d5385FAc79e75CeafC93f22D90066eD5C` (Solidity v0.6.12, optimizer 999999 runs) |
| Minted token | `Dollar` / SDO — `0x86BC05a6f65efdaDa08528Ec66603Aef175D967f` (reward pool is a minter) |
| Staked token (pid 9) | PLX — `0x7A5dc8A09c831251026302C93A778748dd48b4DF` (fee-on-transfer / deflationary) |
| Victim pool | SDO/USDC PolyDex pair `0x364A9222b1d9CE64725Cb3FfA32aF3Cf99d5BdE6` (drained reserve 188,156.50 USDC in registry; 202,230 USDC + 46,000 USDT live) |
| Attacker EOA | `0xfedc2487ed4bb740a268c565dacdd39c17be7ebd` |
| Attacker contracts | `depositToken` clone `0xA9872307bCD06517E6B61901aC7ae67Ab5209511` (Phase-1 staker); main attack contract per SlowMist |
| Attack tx | Phase-2 flash-loan loop + harvest tx (SDO mint 831.3 quadrillion); PoC harness `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Loss | ~$248,000 (202,230 USDC + 46,000 USDT); registry PoC **188,156.50 USDC** + 27.98B residual SDO |
| Bug class | Reward-accounting divisor manipulation — `accRewardPerShare` from a live, externally-shrinkable `lpToken.balanceOf(pool)` |

## Sources (analysis articles)

1. **SlowMist** — *SlowMist: An Analysis of the Attack on SafeDollar (Released in 2021)*, 28 June 2021 (republished 9 May 2023) — <https://slowmist.medium.com/slowmist-an-analysis-of-the-attack-on-safedollar-7fe7da7b8418>
2. **SafeDollar team** — *Move Forward* / post-exploit plan (aftermath, compensation framework) — <https://medium.com/@SafeDollar>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original article at the link above is the authoritative text.

---

## 1. SlowMist — "An Analysis of the Attack on SafeDollar" (rewrite)

According to SlowMist Zone, on **June 28, 2021**, the algorithmic stablecoin project SafeDollar on Polygon suffered a flash-loan attack. The SlowMist security team intervened immediately; the results follow.

### Phase 1

The attacker created a contract several hours in advance and exchanged MATIC for **PLX** tokens through **Polydex**. Then, through that contract, the attacker deposited the PLX into SafeDollar's **`SdoRewardPool`** contract. The architecture of `SdoRewardPool` is modelled on Sushi's MasterChef, letting users earn SDO by staking specified tokens. Depositing PLX hours in advance was preparation for collecting staking rewards later.

### Phase 2

After the deposit, the attacker deployed a second contract — the main attack contract — and used **multiple PolyDex pools to flash-borrow a large amount of PLX**. In the same transaction, the attacker then continuously performed **deposit–withdraw operations** in `SdoRewardPool` with the borrowed PLX.

Since `SdoRewardPool` follows MasterChef, the attacker cannot receive SDO rewards by repeatedly depositing and withdrawing in the same transaction; the profit came through the first contract from Phase 1. Why could that first contract claim a large SDO reward with only a simple staking operation, and how was it connected to the deposit–withdraw loop?

### Following the reward calculation

Examining the transaction where the attacker collected the rewards: it only called `updatePool` on `SdoRewardPool` and `withdraw` — and during that withdrawal the pool minted a large amount of SDO to the attacker.

Since more tokens were minted than expected, the reward calculation was wrong. `_harvestReward` mints the SDO rewards: the minted amount depends on `_claimableAmount`, affected only by the user's staking amount (`user.amount`), the pool's reward amount (`pool.accSdoPerShare`), precision `1e18`, and the user's debt (`user.rewardDebt`). On-chain data shows `pool.accSdoPerShare` was enormous, making the final figure very large.

`pool.accSdoPerShare` is updated in `updatePool`: it is mainly determined by the cached `accSdoPerShare`, `_sdoReward` and `lpSupply`. On-chain data shows **`lpSupply` at that time was only 2** — which is why `accSdoPerShare` became extremely large.

But `lpSupply` is the balance of staked PLX tokens held in the `SdoRewardPool`. With a large number of PLX staked, why was the balance only 2? Following the PLX token: its balance comes from the `_balances` variable, changed when users transfer; and **its transfer function is deflationary** — when user A sends tokens to user B, the amount B receives is less than the amount A sent.

At this point the core of the attack is clear. Since `SdoRewardPool` works like MasterChef, users can withdraw the same number of tokens they deposited regardless of how many the contract actually holds: the deposit and withdraw functions return exactly the deposited amount. So a user who stakes 100 PLX leaves the pool with fewer than 100, but the pool pays back the full 100 on withdrawal. Repeated deposit–withdraw cycles therefore **deplete the pool's PLX balance**. When it reached 2, the reward-per-share divisor collapsed, and the attacker's early deposit collected an enormous SDO reward.

The core issue is the **incompatibility between the "deflationary token" and the MasterChef contract** used as reference for `SdoRewardPool` — causing the malicious depletion of the PLX used to calculate the SDO reward, and the flash crash of the SDO price.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-06-SafeDollar_exp` replays the attack on a Polygon fork at block **16,225,172**:

- The harness (`ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` with inner `depositToken` clone `0xA9872307bCD06517E6B61901aC7ae67Ab5209511`) stakes a tiny PLX amount first, then flash-borrows PLX, loops deposit/withdraw in `SdoRewardPool` `0x17684f4d5385FAc79e75CeafC93f22D90066eD5C` to drive its PLX balance down to ~2 wei, and triggers the reward update.
- Reward inflation: **27,976,981,173.52 SDO** (`2.797e37` wei) minted by the pool; the attacker swaps into the SDO/USDC PolyDex pair `0x364A9222b1d9CE64725Cb3FfA32aF3Cf99d5BdE6` and drains **188,156.50 USDC** (live: 202,230 USDC + 46,000 USDT).
- Registry notes: SDO and the pool are Solidity `v0.6.12+commit.27d51765`, optimizer 999999 runs; the attacker EOA is `0xfedc2487ed4bb740a268c565dacdd39c17be7ebd`; the drain happened at 03:48:36 UTC on 28 June 2021.
