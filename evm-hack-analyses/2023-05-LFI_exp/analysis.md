# 2023-05 — LFI / VLFI: `cleanUserMapping()` zeroes `rewardDebt` for any first-time claimer *after* `_transfer` correctly debits it — so a fresh address receiving LP tokens can immediately claim the full lifetime reward of that balance; ping-ponging the same LP through 200 brand-new contracts drains ~$36K of LFI from staker principal

**Incident summary:** **`VLFI_8`** staking pool (proxy `0xfc604b6fD73a1bc60d31be111F798dd0D4137812`, impl `0xe6e5f921c8cd480030efb16166c3f83abc85298d`, Solidity v0.8.10, OZ upgradeable) is a MasterChef-style pool: stakers get `VLFI` LP tokens and accrue **LFI** (`0x77D97db5615dFE8a2D16b38EAa3f8f34524a0a74`) rewards proportional to `balanceOf(user) × accRewardsPerShare` minus per-user `rewardDebt`. To migrate users, it added a **`userCleanMapping`** flag and `cleanUserMapping()` that, **the first time an address interacts, forcibly resets that address's `rewardDebt` to 0**. Three pieces collide:
1. `_transfer` correctly debits the *receiver's* `rewardDebt` by `amount × accRewardsPerShare / PRECISION` so receiving tokens does not grant prior rewards;
2. **`cleanUserMapping()`**, called at the top of `claimRewards()`, **overwrites that just-set debt back to 0** for any never-claimed address;
3. **`claimRewards()`** pays `balanceOf(msg.sender) × accRewardsPerShare / PRECISION − rewardDebt`, which with `rewardDebt` freshly zeroed equals the **entire historical reward** for that balance.

Attack (Polygon, block **43,025,776**, May 2023, tx `0xdd82fde0cc2fb7bdc078aead655f6d5e75a267a47c33fa92b658e3573b93ef0c` and `0x051f80a7…b7a689a`; attacker EOA `0x11576cb3d8d6328cf319e85b10e09a228e84a8de`, contract `0x43623b96936e854f8d85f893011f22ac91e58164`): stake once, then **ping-pong the same LP balance through 200 brand-new contracts**, claiming the full reward at each hop — every hop is a fresh address (`userCleanMapping = false`) and re-collects the same reward entitlement, 200×.

**Loss: ≈$36,000 worth of LFI drained from staker principal.** Bug class: **broken reward accounting — a storage-migration "clean" flag zeroes `rewardDebt`, letting freshly-received LP balances re-claim full historical rewards on every transfer**.

| Field | Value |
|---|---|
| Date | May 2023 (fork block **43,025,776**) |
| Chain / block | Polygon |
| Vulnerable contract | `VLFI_8` proxy `0xfc604b6fD73a1bc60d31be111F798dd0D4137812` (impl `0xe6e5f921…298d`, v0.8.10) |
| Reward token | LFI `0x77D97db5615dFE8a2D16b38EAa3f8f34524a0a74` |
| Attacker | EOA `0x11576cb3…a8de` / contract `0x43623b96…8164` |
| Attack tx | `0xdd82fde0cc2fb7bdc078aead655f6d5e75a267a47c33fa92b658e3573b93ef0c` (also `0x051f80a7…b7a689a`) |
| Loss | **~$36,000 in LFI** |
| Bug class | `cleanUserMapping` zeroes `rewardDebt` → 200× reward re-claim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *LFI_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "LFI_exp" (rewrite)

`claimRewards()` calls `cleanUserMapping()`, which sets first-time user's `rewardDebt = 0`, wiping the `_transfer` debit. Ping-ponging the LP balance through 200 fresh contracts claims full lifetime rewards each hop; **~$36K** of LFI.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-LFI_exp` forks Polygon at block **43,025,776**:

- PoC: stake → 200 fresh-contract hops × claim → **~$36,000 LFI** (tx `0xdd82fde0…ef0c`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/logic/state-update · vuln/data/uninitialized`.
