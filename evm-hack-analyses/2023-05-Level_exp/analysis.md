# 2023-05 — Level Finance: `LevelReferralControllerV2.claimMultiple(uint256[] _epoches, address _to)` pays the reward for each entry with **no duplicate check** — submit epoch 13 2,000 times and multiply the claim; with a flash-leveraged wash-trade loop and 30 sybil referees, 11 claim rounds drain 205,105.54 LVL (≈$1M)

**Incident summary:** **`LevelReferralControllerV2`** (impl `0x0e6d6c8d7604a7ef4948bbf421c4a031d9eeddb2`, proxy `0x977087422C008233615b572fBC3F209Ed300063a`, Solidity v0.8.15, optimizer 200 runs) rewards Level Finance traders and referrers per epoch in **LVL** (`0xB64E280e9D1B5DbEc4AcceDb2257A87b400DB149`). Its **`claimMultiple(uint256[] _epoches, address _to)`** iterates a **caller-supplied array of epoch numbers and pays out the claimable reward for each entry — without checking for duplicates**. Submitting the same epoch (`13`) **2,000 times in one call** pays the per-epoch reward repeatedly inside one transaction: in the live attack each call paid ≈6,000× the legitimate single-epoch reward (`claimable(13)` ≈ 1.5378 LVL → call total ≈ 9,226 LVL).

Attack (BSC, block **27,830,139**, ~1 May 2023; DODO DVM `0x81917eb96b397dFb1C6000d28A5bc08c0f05fC1d` flash loan 300 WBNB; referral setup tx `0x6aef8bb501a53e290837d4398b34d5d4d881267512cfe78eb9ba7e59f41dad04`, claim tx `0xe1f257041872c075cbe6a1212827bc346df3def6d01a07914e4006ec43027165`):
1. **inflates the reward base**: a flash-loaned **wash-trade loop** through the Level Pool (`0xA5aBFB56a78D2BD4689b25B8A77fd49Bb0675874`) mints trading points, while **30 sybil referral accounts** push their referral tier up;
2. **calls `claimMultiple` with a duplicated epoch array** — 11 rounds in total — draining **205,105.535540566780039638 LVL** from the controller's referral reward balance.

**Loss: 205,105.54 LVL (≈$1M at ~$5/LVL).** Bug class: **missing duplicate-element check in a batch-claim array → reward double-spend/multiplication**.

| Field | Value |
|---|---|
| Date | ~2023-05-01 (fork block **27,830,139**) |
| Chain / block | BSC |
| Vulnerable contract | `LevelReferralControllerV2` impl `0x0e6d6c8d…ddb2` via proxy `0x977087422C008233615b572fBC3F209Ed300063a` (v0.8.15, opt 200) |
| Drained asset | LVL `0xB64E280e9D1B5DbEc4AcceDb2257A87b400DB149` (controller reward balance) |
| Wash-trade venue | Level Pool proxy `0xA5aBFB56a78D2BD4689b25B8A77fd49Bb0675874` |
| Flash source | DODO DVM `0x81917eb96b397dFb1C6000d28A5bc08c0f05fC1d` (300 WBNB) |
| Attack txs | `0x6aef8bb501a53e290837d4398b34d5d4d881267512cfe78eb9ba7e59f41dad04`, `0xe1f257041872c075cbe6a1212827bc346df3def6d01a07914e4006ec43027165` |
| Loss | **205,105.54 LVL (≈$1M)** |
| Bug class | Duplicate epochs in `claimMultiple()` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Level_exp* reproduction, 2023-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Level_exp" (rewrite)

`claimMultiple` loops over caller-supplied epoch IDs with no dedup — epoch 13 repeated 2,000× pays ~6,000× the single reward per call. Wash-trading via DODO 300 WBNB + 30 sybil referrals inflate the base; 11 calls drain **205,105.54 LVL**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-05-Level_exp` forks BSC at block **27,830,139**:

- PoC: 300 WBNB flash → wash trade + sybils → `claimMultiple([13 × 2000])` → **205,105.535540566780039638 LVL**.
- Registry notes: v0.8.15 opt 200; classes `vuln/logic/reward-calculation · vuln/logic/missing-check · vuln/input-validation/missing`.
