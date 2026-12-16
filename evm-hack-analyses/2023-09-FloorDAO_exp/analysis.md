# 2023-09 — FloorDAO: `unstake(..., _trigger = true)` runs `rebase()` whose `epoch.distribute = FLOOR.balanceOf(staking) − circulatingSupply` counts the attacker's just-deposited principal as a **reward** — stake flash-borrowed 152,089.8 FLOOR as gFLOOR at the old index, trigger rebase, redeem at the inflated index, repeat 17×: index 3.509e9 → 3.881e9, 40.15 WETH

**Incident summary:** **`FloorStaking`** (`0x759c6De5bcA9ADE8A1a2719a31553c4B7DE02539`, Solidity v0.7.5, opt 200 — OlympusDAO V2 fork) lets stakers hold `sFLOOR` (rebasing `0x164AFe96…e784`) or `gFLOOR` (non-rebasing, FLOOR value tracked by an ever-growing `index`). The bug is the OlympusDAO "principal vs. reward" confusion: `unstake(..., _trigger = true, _rebasing = false)` calls `rebase()` (Staking.sol:178-179), and `rebase()` computes `epoch.distribute = FLOOR.balanceOf(staking) − circulatingSupply` (233-239) — so the attacker's **own just-deposited principal** is booked as a giant reward and distributed to sFLOOR holders, **bumping the `index`**. `gFLOOR → FLOOR` redemption is `balanceFrom(g) = g · index / 1e18` (gFLOOR.sol:114-116): gFLOOR minted at the old index redeems at the inflated one.

Attack (Ethereum, fork block **18,068,772**, **5 Sept 2023**, tx `0x1274b32d4dfacd2703ad032e8bd669a83f012dde9d27ed92e4e7da0387adafe4`; attacker EOA `0x4453aed57c23a50d887a42ad0cd14ff1b819c750`, contract `0x6ce5a85cff4c70591da82de5eb91c3fa38b40595`; FLOOR/WETH Uni V3 1% pool `0xB386c1d831eED803F5e8F274A59C91c4C22EEAc0`):
1. **flash-borrows essentially the entire FLOOR supply** (152,089.8 FLOOR) from the pool and stakes it as gFLOOR (`_rebasing = false`) at the current index;
2. calls `unstake(..., _trigger = true, _rebasing = false)` → `rebase()` books the principal as reward → **index jumps**;
3. redeems gFLOOR at the new index for more FLOOR than deposited; repeats **17×** — index **3.509e9 → 3.881e9** (+10.6%);
4. repays flash + fee; **14,606.1 FLOOR** profit swapped for **~40.15 WETH (~$64K)**.

**Loss: ~$64K (40.15 WETH).** Bug class: **rebase-accounting manipulation — staked principal mis-counted as reward profit, inflating the share `index`**.

| Field | Value |
|---|---|
| Date | Sept 5, 2023 (fork block **18,068,772**) |
| Chain / block | Ethereum |
| Vulnerable contract | `FloorStaking` `0x759c6De5bcA9ADE8A1a2719a31553c4B7DE02539` (v0.7.5, opt 200) |
| Vulnerable dependency | `sFLOOR` `0x164AFe96912099543BC2c48bb9358a095Db8e784` |
| Victim pool | FLOOR/WETH Uni V3 1% `0xB386c1d831eED803F5e8F274A59C91c4C22EEAc0` |
| Attacker | EOA `0x4453aed5…c750` / contract `0x6ce5a85c…0595` |
| Attack tx | `0x1274b32d4dfacd2703ad032e8bd669a83f012dde9d27ed92e4e7da0387adafe4` |
| Loss | **+40.15 WETH (~$64K)** |
| Bug class | Rebase index inflation via principal-as-reward |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *FloorDAO_exp* reproduction, 2023-09 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Phalcon)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "FloorDAO_exp" (rewrite)

Flash 152,089.8 FLOOR → stake gFLOOR → `unstake(_trigger=true)` rebase counts principal → index 3.509e9 → 3.881e9 ×17 → 14,606.1 FLOOR → **40.15 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-09-FloorDAO_exp` forks Ethereum at block **18,068,772**:

- PoC: 17 loops, index +10.6%; **~40.15 WETH** (tx `0x1274b32d…afe4`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/arithmetic/precision-loss`.
