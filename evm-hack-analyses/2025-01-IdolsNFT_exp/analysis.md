# 2025-01 — The Idols NFT (ETH): `_beforeTokenTransfer` claims for `from`, then **`if (balanceOf(from) == 1) delete claimedSnapshots[from]`**, then claims for `to` — with `from == to` (self-transfer) the watermark is wiped to 0 and step 3 re-pays the **entire cumulative `rewardPerGod`** (~0.031056 stETH) per loop: 62.11 stETH in one tx, 97 stETH total

**Incident summary:** **`IdolMain`** (`0x439cac149B935AE1D726569800972E1669d17094`, Ethereum, `ERC721Enumerable`, 9,999 "god" NFTs, source `^0.8.9`) streams **stETH** (`0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84`) rewards to holders using a scaled reward-per-share scheme: global `rewardPerGod` index (35-37), per-holder `claimedSnapshots[addr]` watermark (39-40), `getPendingStethReward = balanceOf(user) * (rewardPerGod − claimedSnapshots[user])` (340-346). On transfer it: (1) claims rewards for `from` (sets `claimedSnapshots[from] = rewardPerGod`), then (2) **if `balanceOf(from) == 1`, `delete claimedSnapshots[from]`** (resets the watermark to **0**), then (3) claims rewards for `to`. When the attacker calls `safeTransferFrom(self, self, tokenId)` holding a **single** god, `from == to` and `balanceOf == 1`, so all three steps hit the same address: step 1 pays 0 and writes the watermark, step 2 **wipes it to 0**, step 3 sees pending = `1 × (rewardPerGod − 0) = rewardPerGod` and **pays out the entire cumulative index again**, then re-sets the snapshot.

Attack (Ethereum mainnet, fork at block **21,624,138** (tx in **21,624,139**), **Jan 16, 2025**, one of ~15 txs: `0x5e989304b1fb61ea0652db4d0f9476b8882f27191c1f1d2841f8977cb8c5284c`; attacker EOA `0xE546480138D50Bb841B204691C39cC514858d101`, contract `0x22d22134612c0741EBDB3b74a58842D6e74E3b16` deployed per-tx):
1. self-transfers its single NFT in a **tight loop — 2,000 iterations in one transaction**;
2. each iteration mints `rewardPerGod` ≈ **0.031056 stETH** from the contract's reward pool (pool 2,802.06 stETH; `allocatedStethRewards` 97.135);
3. the PoC drains **62.112824594370044737 stETH** in one tx (`allocatedStethRewards` 97.135 → 35.023); ~**15** repeated transactions empty the allocated pool for **97 stETH (~$329K)** total.

**Loss: 97 stETH (~$329K; 62.11 stETH per tx).** Bug class: **broken reward accounting — a single NFT used as both `from` and `to` is paid its cumulative reward twice per transfer (snapshot deleted when balance == 1)**.

| Field | Value |
|---|---|
| Date | Jan 16, 2025 (block **21,624,139**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `IdolMain` `0x439cac149B935AE1D726569800972E1669d17094` (`^0.8.9`) |
| Reward token | stETH `0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84` |
| Attacker | EOA `0xE5464801…d101` / contract `0x22d22134…3b16` |
| Attack tx | `0x5e989304b1fb61ea0652db4d0f9476b8882f27191c1f1d2841f8977cb8c5284c` |
| Loss | **62.11 stETH (tx); 97 stETH (~$329K) total** |
| Bug class | Self-transfer snapshot wipe |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *IdolsNFT_exp* reproduction, 2025-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "IdolsNFT_exp" (rewrite)

`safeTransferFrom(self, self, id)` × 2000 → watermark deleted (balance 1) → re-claim `rewardPerGod` each loop.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-01-IdolsNFT_exp` forks Ethereum at block **21,624,138**:

- PoC: 2,000 loops × ~0.031056 stETH = **62.112824594370044737 stETH** (~$211K) in one tx; ~97 stETH total.
- Registry notes: classes `vuln/logic/state-update · vuln/logic/reward-calculation`.
