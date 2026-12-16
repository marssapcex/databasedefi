# 2023-07 — BNO Pool: `emergencyWithdraw()` refunds the full principal but never decrements `stakeSupply` / `nftAddition` and leaves `nftAmount` intact — reward accrual continues against a phantom stake, so re-pledging the same ever-growing BNO harvests `pendingFit()` each cycle: 763,070 BNO (~$505K)

**Incident summary:** **`Pool`** (`0xdCA503449899d5649D32175a255A8835A03E4006`, Solidity v0.6.12, optimizer 1 run) is a MasterChef-style staking farm with an NFT booster; it pays rewards in the **same token that is staked** — `pledgeAddress` and `profitToken` are both **BNO** (`0xa4dBc813F7E1bf5827859e278594B1E0Ec1F710F`, v0.8.17) — so the pool's BNO balance is simultaneously user principal and reward treasury. The fatal flaw is **`emergencyWithdraw()`** (lines 620-625): it refunds the caller's entire `allstake` and zeroes `allstake`/`rewardDebt`, but (1) **never decrements** `poolInfo.stakeSupply` (the global stake denominator), (2) never touches `nftAddition`, and (3) leaves `nftAmount` set (staked NFTs — token IDs 13 & 14 of `0x8EE0C270…d89A` — remain claimable via `unstakeNft()`).

Attack (BSC, block **30,056,629**, July 2023, tx `0x33fed54de490797b99b2fc7a159e43af57e9e6bdefc2c2d052dc814cfe0096b9`; BNO/WBNB pair `0x4B9c234779A3332b74DBaFf57559EC5b4cB078BD` flash; attacker EOA `0xA6566574eDC60D7B2AdbacEdB71D5142cf2677fB`, contract `0xD138b9a58D3e5f4be1CD5eC90B66310e241C13CD`): because principal comes back **free** while reward bookkeeping still believes the stake is live, the attacker re-pledges the same (ever-growing) BNO over and over; each `pledge()` pays out `pendingFit()` rewards accrued against the phantom stake, and each `emergencyWithdraw()` returns the principal — extracting **763,070.41 BNO** net (~$505K).

**Loss: ~763,070 BNO (~$505K).** Bug class: **broken state accounting — `emergencyWithdraw()` returns principal without clearing `stakeSupply`/`nftAddition`, so reward accrual continues against a phantom stake**.

| Field | Value |
|---|---|
| Date | July 2023 (block **30,056,629**) |
| Chain / block | BSC |
| Vulnerable contract | `Pool` `0xdCA503449899d5649D32175a255A8835A03E4006` (v0.6.12) — `emergencyWithdraw()` |
| Reward/stake token | BNO `0xa4dBc813F7E1bf5827859e278594B1E0Ec1F710F` |
| Flash source / NFT | BNO/WBNB pair `0x4B9c2347…78BD`; NFT `0x8EE0C270…d89A` (IDs 13, 14) |
| Attacker | EOA `0xA6566574…677fB` / contract `0xD138b9a5…13CD` |
| Attack tx | `0x33fed54de490797b99b2fc7a159e43af57e9e6bdefc2c2d052dc814cfe0096b9` |
| Loss | **763,070.41 BNO (~$505K)** |
| Bug class | `emergencyWithdraw` leaves phantom stake in accounting |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *BNO_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "BNO_exp" (rewrite)

`emergencyWithdraw` refunds principal but leaves `stakeSupply` untouched. Repeated pledge / emergencyWithdraw cycles collect `pendingFit()` against the phantom stake → **763,070.41 BNO**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-BNO_exp` forks BSC at block **30,056,629**:

- PoC: flash BNO → pledge + emergencyWithdraw loop → **763,070.41 BNO** (tx `0x33fed54d…96b9`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/reward-calculation`.
