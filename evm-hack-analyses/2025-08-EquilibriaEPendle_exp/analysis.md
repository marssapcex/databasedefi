# 2025-08 — Equilibria VaultEPendle (ETH): `earned()` is keyed on live `balanceOf(_account)` but the inherited OZ `_transfer` **never updates `userRewardPerTokenPaid`** — transfer stk-ePendle shares to a fresh address whose watermark is 0 and harvest the same reward again and again: 13.29 ETH (~$62.7K)

**Incident summary:** Equilibria's `VaultEPendle` ("stk-ePendle", impl `0x615b0B54e585ab83ba1c94a734cd4499dEc1C956`, proxy `0xd30d6fD662c0d92B49F3C3E478e125BA1D968059`, Ethereum, Solidity 0.8.17) is a single-asset auto-compounder over `ePendle` distributing EQB/xEQB/native-ETH rewards with the classic Synthetix pattern: `earned(_account, _rewardToken)` from `Reward` and `UserReward` structs. **The bug: `earned()` is keyed on the live `balanceOf(_account)`, but the inherited OZ `_transfer` does not update `userRewardPerTokenPaid` for sender/receiver** (missing state update / state update / missing auth). Transferring the shares to a fresh receiver whose watermark is 0 lets that address claim the same accrued rewards repeatedly — combine with a flash loan of ePendle and repeated `harvest()`.

Attack (Ethereum mainnet, fork block **23,203,451**, **Aug 2025**, tx `0x185a16017fb4d9b2fefdf5935435253d53d4758238275426b507fe54eb4fe97a`; attacker EOA `0x4DCCc719f277eBeB8F7fdB68cD4b105E5bC325db`, contract `0x0A2d023b1EcFbFb091464ADEbc852e19E0F02E6b`):
1. seeds with 0.01 ETH → `ePendle` to call `harvest()` and surface rewards;
2. takes a Balancer flash loan of ePendle and cycles the shares through 20 fresh receivers, each calling `harvest()` — every cycle pays an identical `RewardPaid(..., native ETH)` to the attacker;
3. attacker ETH 0 → **13.288906791252396040 ETH** (~13.29 ETH, ~$62,661.57).

**Loss: ~$62,661.57 (13.29 ETH).** Bug class: **`VaultEPendle` ERC20 reward-share `earned()` is keyed on live `balanceOf`, but `_transfer` does not update `userRewardPerTokenPaid`**.

| Field | Value |
|---|---|
| Date | Aug 2025 (fork block **23,203,451**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `VaultEPendle` impl `0x615b0B54e585ab83ba1c94a734cd4499dEc1C956` (proxy `0xd30d6fD6…8059`, 0.8.17) |
| Attacker | EOA `0x4DCCc719…25db` / contract `0x0A2d023b…2E6b` |
| Attack tx | `0x185a16017fb4d9b2fefdf5935435253d53d4758238275426b507fe54eb4fe97a` |
| Loss | **13.2889 ETH (~$62,661.57)** |
| Bug class | Reward debt not updated on transfer |

## Sources (analysis articles)

1. **Registry write-up** — `2025-08-EquilibriaEPendle_exp/EquilibriaEPendle_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "EquilibriaEPendle_exp" (rewrite)

Balancer flash ePendle → transfer shares to fresh receivers (watermark 0) → 20× `harvest()` native ETH → 13.29 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-08-EquilibriaEPendle_exp` forks Ethereum at block **23,203,451**:

- PoC: **0 → 13.288906791252396040 ETH** (20 cycles) (tx `0x185a1601…e97a`).
- Registry notes: classes `vuln/logic/missing-state-update · vuln/logic/state-update · vuln/access-control/missing-auth`.
