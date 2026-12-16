# 2024-08 — Convergence Finance (ETH): `CvxRewardDistributor.claimMultipleStaking()` takes the `claimContracts` array **from the caller** and calls `claimContracts[i].claimCvgCvxMultiple(account)` without checking registration — a `Mock` returns `type(uint256).max` claimable and `Cvg.mintStaking()` only authorizes *its caller*, not the amount: 58,718,395.06 CVG (entire staking allocation, ~$200K)

**Incident summary:** Convergence Finance (`$CVG`) lets users hold ERC-721 staking positions against staking-position-service contracts and claim CVG emissions plus Convex rewards. **`CvxRewardDistributor`** (proxy `0x2b083beaaC310CC5E190B1d2507038CcB03E7606`, impl `0x47c69e8…`, Solidity v0.8.24) batches claims: `claimMultipleStaking()` accepts a `claimContracts` array **directly from the caller** and for each element calls `claimContracts[i].claimCvgCvxMultiple(account)` (CvxRewardDistributor.sol:137-139) — it **never checks** that those contracts are genuine staking services registered in `CvgControlTowerV2` (proxy `0xB0Afc8363b8F36E0ccE5D54251e20720FfaeaeE7`). Whatever `cvgClaimable` value each contract returns is accumulated and minted via `Cvg.mintStaking()`. And `Cvg.mintStaking()` (Cvg token `0x97efFB790f2fbB701D88f89DB4521348A2B77be8`, v0.8.17, Cvg.sol:66-80) only authorizes that **its caller** (the distributor) is a registered staking contract — it cannot know the claimable amount was fabricated one frame deeper.

Attack (Ethereum mainnet, block **20,434,450**, **Aug 1, 2024**, tx `0x636be30e58acce0629b2bf975b5c3133840cd7d41ffc3b903720c528f01c65d9`; attacker EOA `0x03560a9d7a2c391fb1a087c33650037ae30de3aa`, contract `0xee45384d4861b6fb422dfa03fbdcc6e29d7beb69`):
1. deploys a `Mock` whose `claimCvgCvxMultiple()` returns `type(uint256).max - CVG.totalSupply()`;
2. calls `claimMultipleStaking([mock], attacker, 1, true, 1)`;
3. the distributor accumulates the bogus `cvgClaimable` and calls `CVG.mintStaking(attacker, ~1.157e77)`;
4. `mintStaking`'s supply cap clamps it to `MAX_STAKING − mintedStaking`: **58,718,395.06 CVG** — the entire remaining 60M staking allocation — worth roughly **$200K**.

**Loss: ~$200,000.** Bug class: **missing input validation / arbitrary external call to an unvalidated contract → unauthorized token mint**.

| Field | Value |
|---|---|
| Date | Aug 1, 2024 (block **20,434,450**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `CvxRewardDistributor` proxy `0x2b083beaaC310CC5E190B1d2507038CcB03E7606` (v0.8.24) |
| Co-victim | `Cvg` token `0x97efFB790f2fbB701D88f89DB4521348A2B77be8` |
| Registry | `CvgControlTowerV2` `0xB0Afc8363b8F36E0ccE5D54251e20720FfaeaeE7` |
| Attacker | EOA `0x03560a9d…e3aa` / contract `0xee45384d…eb69` |
| Attack tx | `0x636be30e58acce0629b2bf975b5c3133840cd7d41ffc3b903720c528f01c65d9` |
| Loss | **58,718,395.06 CVG (~$200K)** |
| Bug class | Unvalidated `claimContracts` → fake mint |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Convergence_exp* reproduction, 2024-08 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Convergence_exp" (rewrite)

Fake `claimCvgCvxMultiple` returns max → distributor sums it → `mintStaking` capped at 60M → steal whole staking allocation.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-08-Convergence_exp` forks Ethereum at block **20,434,450**:

- PoC: **58,718,395.06 CVG** minted; `mintedStaking` pinned at 60M cap (tx `0x636be30e…65d9`).
- Registry notes: classes `vuln/access-control/missing-validation · vuln/logic/missing-validation`.
