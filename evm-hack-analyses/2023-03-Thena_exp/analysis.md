# 2023-03 — Thena RewardPool: `unstake(…, claim=true)` transfers the converted BUSD reward **before** zeroing the caller's accrued-reward ledger and has no `nonReentrant` — a reentrant claimant re-enters on the wUSDR gauge and is paid twice: 10,197.90 BUSD in the PoC (~$5M across gauges live)

**Incident summary:** Thena's **RewardPool (gauge)** — proxy `0x39E29f4FB13AeC505EF32Ee6Ff7cc16e2225B11F` (ERC1967), logic `0xaEDb00947B0BFd2723898F78018b4BB7b2398CdC` (Solidity v0.8.13, optimizer 200 runs) — exposes `unstake(address token, uint amount, address recipient, bool claim)`. When `claim == true`, the gauge doesn't just send accrued rewards: it **harvests and converts** — pulls ~254.63 THENA from the pair's bribe/voter (`getReward`), swaps THENA→BUSD via the THENA/BUSD pool `0xA051eF9A…`, routes the residual wUSDR LP through `wUSDR→USDC→BUSD`, and **transfers the full converted BUSD reward to `recipient`**. The fatal flaw: the gauge pays out and emits `Unstake`/`Reward` **before** it zeroes the caller's accrued-reward ledger, with **no `nonReentrant`** on the path — a claimant that re-enters `unstake(…, 0, …, claim=true)` gets paid again.

Attack (BSC, fork block **26,834,149**, 27 Mar 2023, tx `0xdf6252854362c3e96fd086d9c3a5397c303d265649aee0b023176bb49cf00d4b`; gauge for the `wUSDR/USDC` VolatileV1 pair `0xA99c4051069B774102d6D215c6A9ba69BD616E6a`; PoC `ContractTest` `0x7FA9385b…1496`, reentrant claimant `MockThenaRewardPool` `0x5615dEB7…b72f`): the reentrant `unstake(…, 0, …, claim=true)` loops the reward path, doubling the payout; the PoC recovers **10,197,886,014,936,863,810,188 = 10,197.896 BUSD**. The live March-2023 Thena incident cumulatively drained on the order of **~$5M** across gauges.

**Loss: 10,197.896 BUSD in the reproduced PoC; ~$5M across gauges in the live incident.** Bug class: **CEI violation + missing reentrancy guard on the gauge's reward-conversion/claim path**.

| Field | Value |
|---|---|
| Date | March 27, 2023 (fork block **26,834,149**) |
| Chain / block | BSC |
| Vulnerable contract | Thena `RewardPool` proxy `0x39E29f4FB13AeC505EF32Ee6Ff7cc16e2225B11F` (logic `0xaEDb0094…98CdC`, v0.8.13, opt 200) — `unstake` |
| Victim pool | `wUSDR/USDC` VolatileV1 pair `0xA99c4051069B774102d6D215c6A9ba69BD616E6a` gauge reward accrual |
| Attacker | PoC `ContractTest` `0x7FA9385b…1496`; claimant `MockThenaRewardPool` `0x5615dEB7…b72f` |
| Attack tx | `0xdf6252854362c3e96fd086d9c3a5397c303d265649aee0b023176bb49cf00d4b` |
| Loss | **10,197.896 BUSD (PoC); ~$5M live across gauges** |
| Bug class | Reentrancy / CEI violation in gauge reward claim |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Thena_exp* reproduction, 2023-03 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Thena_exp" (rewrite)

The gauge's `unstake(token, amount, recipient, claim)` harvests THENA, swaps THENA→BUSD and wUSDR→USDC→BUSD, and transfers the converted BUSD to `recipient` **before** clearing the claimant's reward ledger and without a guard. Re-entering `unstake(…, 0, …, claim=true)` pays the same reward again; the PoC nets **10,197.896 BUSD**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-03-Thena_exp` forks BSC at block **26,834,149**:

- PoC: wUSDR/USDC gauge → `unstake(0, claim=true)` → 254.63 THENA → BUSD → reentrant `unstake` → **10,197,886,014,936,863,810,188 (10,197.896 BUSD)** (tx `0xdf625285…0d4b`).
- Registry notes: gauge/Pair v0.8.13 opt 200; classes `vuln/reentrancy/cross-function · vuln/logic/incorrect-order-of-operations`.
