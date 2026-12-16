# 2024-01 — MIC token: `swapManual()` → `swapAndSendLPFee(msg.sender)` pays a pro-rata slice of `amountLPFee` computed from the caller's **current** LP balance, with **no record of who already claimed** — claim, transfer the same LP to a fresh contract, claim again: 11 holder contracts, 10.01 of 110.36 LP → 178.99 MIC of fees, net 1,876.86 BUSDT

**Incident summary:** **`MICToken`** (`0xb38C2D2d6A168D41AA8eB4CEAd47E01BadbDCF57`, Solidity v0.8.19, opt 1) is a fee-on-transfer BSC token whose PancakeSwap MIC/WBNB pair (`0xfEe55F16FD5Aec503B73146045b1474925a74dec`) feeds several fee buckets; a share of every buy's volume accrues to `amountLPFee` (lines 1289-1310). Anyone can call public `swapManual()` (1223-1233) → `swapAndSendLPFee(msg.sender)` (1373-1391), which pays the caller `fee = amountLPFee * pairLP.balanceOf(caller) / pairLP.totalSupply()`, converts `fee` MIC → BUSDT via `swapTokensForCake` (1393-1407), decrements `amountLPFee`, and ships it. The fatal omission: **there is no record of who has already claimed** — no epoch marking, no per-holder reset.

Attack (BSC, block **34,905,161**, **Jan 3, 2024**, tx `0x316c35d483b72700e6f4984650d217304146b3732bb148e32fa7f8017843eb24`; attacker EOA `0x1703062d657c1ca439023F0993D870F4707a37FF`, contract `0xaFEBc0A9e26fea567cC9E6Dd7504800c67f4E3fE`; PancakeV3 BUSDT/USDC flash pair `0x92b7807b…3121`, 1,700 BUSDT):
1. becomes an LP holder once (adds MIC/WBNB liquidity): holds **10.01 of 110.36 total LP (~9.07%)**;
2. claims its pro-rata slice via `swapManual()`;
3. **transfers the very same LP tokens to a fresh contract** that claims again — `balanceOf(caller)` passes for the new holder while `amountLPFee` still has a balance;
4. repeats with a chain of throw-away holder contracts, **11 claims** in all → siphons **178.99 MIC** of accrued fees (converted to BUSDT) on top of recovering the liquidity, netting **1,876.86 BUSDT** in one flash-loaned tx; ~$500K cumulative on-chain (SlowMist).

**Loss: ~$500K cumulative; +1,876.86 BUSDT in this single-tx PoC.** Bug class: **reward/fee distribution without per-recipient claim accounting (re-claimable share via LP-token recycling)**.

| Field | Value |
|---|---|
| Date | Jan 3, 2024 (block **34,905,161**) |
| Chain / block | BSC |
| Vulnerable contract | `MICToken` `0xb38C2D2d6A168D41AA8eB4CEAd47E01BadbDCF57` (v0.8.19, opt 1) |
| Vulnerable function | `swapAndSendLPFee(address)` via public `swapManual()` |
| Victim pools | MIC/WBNB `0xfEe55F16FD5Aec503B73146045b1474925a74dec`; internal `amountLPFee` |
| Flash source | PancakeV3 BUSDT/USDC `0x92b7807b…3121` (1,700 BUSDT) |
| Attacker | EOA `0x1703062d…37FF` / contract `0xaFEBc0A9…E3fE` |
| Attack tx | `0x316c35d483b72700e6f4984650d217304146b3732bb148e32fa7f8017843eb24` |
| Loss | **~$500K cum.; +1,876.86 BUSDT PoC** |
| Bug class | Re-claimable LP-fee via LP recycling |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MIC_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MIC_exp" (rewrite)

Claim LP fee → move LP to fresh contract → claim ×11 → 178.99 MIC → **net 1,876.86 BUSDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-MIC_exp` forks BSC at block **34,905,161**:

- PoC: 10.01/110.36 LP; 178.99 MIC drained; final balance **1,876.86** (tx `0x316c35d4…eb24`).
- Registry notes: classes `vuln/logic/reward-calculation · vuln/logic/state-update`.
