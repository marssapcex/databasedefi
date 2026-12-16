# 2022-12 — Nimbus Platform: `PriceFeed.queryRate()` prices rewards off the spot NIMB/NBU_WBNB pool (265 WBNB / 62.67M NIMB), a 59,000 WBNB dump inflates NIMB ~49,920× so `getReward()` pays 10.97M GNIMB — 323.57 WBNB net

**Incident summary:** The three **Nimbus** staking contracts (`StakingRewardFixedAPY` `0x3aA2B9de4ce397d93E11699C3f07B769b210bBD5`; `LockStakingRewardFixedAPY` `0x706065716569f20971F9CF8c66D092824c284584` and `0xdEF57A…`; Solidity v0.8.7, optimizer 1; LockStaking v0.8.15) pay rewards denominated in one token but **price** those rewards through **`PriceFeed.queryRate()`** (`0xB8AC7faBFF0d901878c269330b32CDD8D2Ba3b8c` → aggregators `0x199600…` (NIMB) & `0x58edBb…` (GNIMB)), which ultimately derives its answer from the **instantaneous spot price** of the Nimbus AMM (`swapRouter.getAmountsOut(1e18, path)` via router `0x2C6cF65f3cD32a9Be1822855AbF2321F6F8f6b24`). The reward token (NIMB `0xCb492C701F7fe71bC9C4B703b84B0Da933fF26bB`) trades in a thin pool: **NIMB/NBU_WBNB pair `0x7D88A2390F8B5070acF5188e8879aA7Ba2f2A60C` with only 265 NBU_WBNB against 62.67M NIMB**.

Attack (BSC, fork block **23,639,507**, Dec 2022; txs `0x7d2d8d2cda2d81529e0e0af90c4bfb39b6e74fa363c60b031d719dd9d153b012` and `0x42f56d3e86fb47e1edffa59222b33b73e7407d4b5bb05e23b83cb1771790f6c1`; flash loans DODO DPP `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` 2,140.30 WBNB + flash-swap from WBNB pair `0xaCAac9311b0096E04Dfe96b6D87dec867d3883Dc` 56,952.26 WBNB):
1. flash-borrows WBNB and dumps **≈59,000 NBU_WBNB into the NIMB pool**, pumping NIMB's spot price **≈49,920×**;
2. with NIMB now "priced" almost 50,000× higher, the staking contracts' reward conversion `NIMB → GNIMB` inflates **≈49,537×**, so the attacker's three pre-staked positions `getReward()` a combined **10.97M GNIMB** instead of a few hundred;
3. sells the NIMB back (recovering most of the manipulation capital) and dumps the windfall **GNIMB** (`0x99C486b908434Ae4adF567e9990A929854d0c955`) for WBNB, repaying both flash loans and keeping **323.57 WBNB**.

**Loss: ~$370K reported (SlowMist). PoC nets 323.57 WBNB on the fork; the protocol bled ≈10.97M GNIMB of inflated reward payouts.** Bug class: **reward oracle uses manipulable AMM spot price (`getAmountsOut`) — flash-loan price manipulation**.

| Field | Value |
|---|---|
| Date | Dec 2022 (fork block **23,639,507**) |
| Chain / block | BSC |
| Vulnerable contracts | `StakingRewardFixedAPY` `0x3aA2B9de4ce397d93E11699C3f07B769b210bBD5`; `LockStakingRewardFixedAPY` `0x706065…4584`, `0xdEF57A…` |
| Reward-rate oracle | `PriceFeed` `0xB8AC7faBFF0d901878c269330b32CDD8D2Ba3b8c` → aggregators `0x199600…`, `0x58edBb…` |
| Manipulated pool | NIMB/NBU_WBNB pair `0x7D88A2390F8B5070acF5188e8879aA7Ba2f2A60C` |
| Tokens | NIMB `0xCb492C701F7fe71bC9C4B703b84B0Da933fF26bB`, GNIMB `0x99C486b908434Ae4adF567e9990A929854d0c955`, NBU_WBNB `0xA2CA18FC541B7B101c64E64bBc2834B05066248b` |
| Flash-loan sources | DODO DPP `0x0fe261ae…65F4` (2,140.30 WBNB) + WBNB pair `0xaCAac931…883Dc` (56,952.26 WBNB) |
| Attack txs | `0x7d2d8d2cda2d81529e0e0af90c4bfb39b6e74fa363c60b031d719dd9d153b012`, `0x42f56d3e86fb47e1edffa59222b33b73e7407d4b5bb05e23b83cb1771790f6c1` |
| Loss | **~$370K (SlowMist); 323.57 WBNB PoC net; 10.97M GNIMB bled** |
| Bug class | Reward oracle uses manipulable AMM spot price (`getAmountsOut`) |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Nmbplatform_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **SlowMist** — Nimbus Platform incident entry — <https://hacked.slowmist.io/>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Nmbplatform_exp" (rewrite)

The three Nimbus fixed-APY staking contracts price rewards via `PriceFeed.queryRate()`, ultimately the **spot price** from the Nimbus router `getAmountsOut(1e18, path)`. NIMB trades in a thin pool: 265 NBU_WBNB against 62.67M NIMB.

1. Flash-borrow WBNB (DODO 2,140.30 + pair flash-swap 56,952.26).
2. Dump ≈59,000 NBU_WBNB into the NIMB pool → spot price **~49,920×**.
3. Reward conversion NIMB→GNIMB inflates **~49,537×**; three pre-staked positions `getReward()` **10.97M GNIMB**.
4. Sell NIMB back, dump GNIMB for WBNB, repay loans → **+323.57 WBNB**.

---

## 2. SlowMist — Nimbus Platform incident entry (rewrite)

SlowMist recorded the Nimbus incident as an AMM spot-price-manipulation case with ~$370K reported loss.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-Nmbplatform_exp` forks BSC at block **23,639,507**:

- PoC: 2,140.30 WBNB (DODO) + 56,952.26 WBNB (pair) → 59,000 NBU_WBNB dump → 49,920× price → 10.97M GNIMB reward → **+323.57 WBNB** (txs `0x7d2d8d2c…b012`, `0x42f56d3e…f6c1`).
- Registry notes: StakingRewardFixedAPY v0.8.7 opt 1; LockStaking v0.8.15; bug class "reward oracle uses manipulable AMM spot price (`getAmountsOut`)".
