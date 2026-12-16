# 2025-01 — Sorra Staking (ETH): `getPendingRewards()` computes the **5% reward on the position's entire `totalAmount`**, but `withdraw(1)` only shrinks the principal by **1 wei** while paying that full reward — there is no "already claimed" bookkeeping: 800 iterations pull 4,914,754.87 SOR

**Incident summary:** **`sorraStaking`** (`0x5d16b8Ba2a9a4ECA6126635a6FFbF05b52727d50`, Ethereum, Solidity v0.8.20; reward/staked token **SorraV2** `0xE021bAa5b70C62A9ab2468490D3f8ce0AfDd88dF`, v0.8.19) is a single-token staking vault with three vesting tiers (constructor 74-82; tier 0 = 14-day lock, **5% reward**). The reward `getPendingRewards()` is computed from the position's **entire** `totalAmount` (contracts_sorraStaking.sol:213-218) — not from the amount being withdrawn — and is paid out **in full** on every successful `withdraw` call (118-126); there is no "already claimed" bookkeeping that reduces future rewards. Since `withdraw(1)` only removes **1 wei** of principal but pays the full `5% × totalAmount`, the reward stays essentially constant — broken accounting: reward computed on full principal but principal decremented per-call (re-claim/over-distribution).

Attack (Ethereum mainnet, fork at block **21,450,734**, **early January 2025**; deposit tx `0x72a252277e30ea6a37d2dc9905c280f3bc389b87f72b81a59aa8f50baebd8eaa`, attack tx `0x6439d63cc57fb68a32ea8ffd8f02496e8abad67292be94904c0b47a4d14ce90d`; PoC `ContractTest`):
1. deposits **122,868.87 SOR** at tier 0 (5%);
2. waits 14 days (lock expires);
3. calls **`withdraw(1)` in a loop** — each call pays **6,143.44 SOR** (5% of 122,868.87) and shrinks the principal by 1 wei;
4. after **800 iterations** has pulled **4,914,754.87 SOR** out of the pool and swapped to **≈10.77 ETH** on Uniswap V2;
5. the principal would need 122,868.87 × 1e18 withdrawals before the reward drops — bounded only by the pool's ~11.48M SOR reward reserve; ~**8 ETH** across the victim's three deposit/attack cycles (4.8 + 2.4 + 0.8 ETH).

**Loss: ~8 ETH.** Bug class: **broken accounting — reward computed on full principal but principal decremented per-call (re-claim / over-distribution)**.

| Field | Value |
|---|---|
| Date | early January 2025 (fork block **21,450,734**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `sorraStaking` `0x5d16b8Ba2a9a4ECA6126635a6FFbF05b52727d50` (v0.8.20) |
| Reward token | SorraV2 `0xE021bAa5b70C62A9ab2468490D3f8ce0AfDd88dF` |
| Deposit tx | `0x72a252277e30ea6a37d2dc9905c280f3bc389b87f72b81a59aa8f50baebd8eaa` |
| Attack tx | `0x6439d63cc57fb68a32ea8ffd8f02496e8abad67292be94904c0b47a4d14ce90d` |
| Loss | **~8 ETH (4.91M SOR per cycle)** |
| Bug class | Per-call full-principal reward |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *sorraStaking* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "sorraStaking" (rewrite)

Stake 122,868 SOR → wait 14 days → `withdraw(1)` ×800 → 6,143.44 SOR each → swap to ~10.77 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-sorraStaking` forks Ethereum at block **21,450,734**:

- PoC: 800 × `withdraw(1)`, 4,914,754.87 SOR → ≈10.77 ETH; ~8 ETH campaign total.
- Registry notes: reward recomputed on full principal per partial withdraw.
