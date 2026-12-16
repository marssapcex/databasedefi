# 2024-06 — INcufi (BSC): `swapCommision(amount)` redeems the freely-farmable AKITADEF for BUSD **1:1 with no eligibility check**, and `STAKE` pays commissions to an **attacker-chosen upline** — with `day = 0` the stake refunds instantly: stake 10,000 BUSD, harvest 1,500 AKITADEF from your own referrer chain, withdraw the principal; loop 100×, then redeem: 59,643.22 BUSD

**Incident summary:** **`INcufi`** (`0x80df77b2Ae5828FF499A735ee823D6CD7Cf95f5a`, BSC, Solidity `^0.8.0`) is a referral/MLM staking program wiring three tokens in the constructor (INcufi.sol:117-132): **BSC-USD** (`0x55d398326f99059fF775485246999027B3197955`, the principal/payout token), **`AkitaDefender`** (AKITADEF, `0x3213573C46eb905bA17F0Bb650E10C2352552e8a`, the commission token) and a third for the unrelated `swap()` path. Three bugs compose: (1) **`swapCommision(amount)` redeems AKITADEF for BUSD 1:1 with no eligibility check** (INcufi.sol:388-395) — pulls `amount` AKITADEF and sends back `swapamount = amount` BUSD from the contract's pool, never checking `commisionAmount[msg.sender]` or that the AKITADEF was earned; (2) **`STAKE` pays commissions on *every* stake and the staker controls the upline** (201-222) — `register()` lets anyone pick their own referrer, so attacker-owned contracts self-refer and each stake routes `Firstlevel` (10%) + `Secondlevel` (5%) back to the attacker in AKITADEF; (3) **with `day = 0` the stake is risk-free** — `enddate = startdate`, so `withdral()`'s `enddate < block.timestamp` passes a second later and refunds the full BUSD principal (229-240).

Attack (BSC, block **39,729,927**, **June 18, 2024** (block ts 1718743550 UTC), tx `0x556419e0a6ee8e6de6b3679605f9f62ad013007419a1b55c9f56590a824bfb52`; attacker EOA `0xb6911dee6a5b1c65ad1ac11a99aec09c2cf83c0e`, contract `0x4237d006471b38af0e1691c00d96193a8ff5709f`):
1. spins a **100-iteration loop**: stake 10,000 BUSD → harvest 1,500 AKITADEF of "commission" from its own upline contracts → immediately withdraw the 10,000 BUSD (net BUSD cost ≈ 0 per loop, net AKITADEF gained 1,500/loop);
2. ends with **150,000 AKITADEF**;
3. redeems via `swapCommision` for BUSD — capped only by the contract's balance, exactly **59,643.218325 BUSD**;
4. drains it to the wei: net **+59,643.22 BUSD (~$59,643)**.

**Loss: ~$59,643.** Bug class: **broken accounting — un-collateralized 1:1 redemption of a freely-farmable commission token for the principal pool, plus self-referral commission farming**.

| Field | Value |
|---|---|
| Date | June 18, 2024 (block **39,729,927**) |
| Chain / block | BSC |
| Vulnerable contract | `INcufi` `0x80df77b2Ae5828FF499A735ee823D6CD7Cf95f5a` (^0.8.0) |
| Commission token | `AkitaDefender` `0x3213573C46eb905bA17F0Bb650E10C2352552e8a` |
| Principal token | BSC-USD `0x55d398326f99059fF775485246999027B3197955` |
| Attacker | EOA `0xb6911dee…3c0e` / contract `0x4237d006…709f` |
| Attack tx | `0x556419e0a6ee8e6de6b3679605f9f62ad013007419a1b55c9f56590a824bfb52` |
| Loss | **+59,643.22 BUSD** |
| Bug class | Un-collateralized `swapCommision` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *INcufi_exp* reproduction, 2024-06 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "INcufi_exp" (rewrite)

100× self-referral stake/day-0 refund farms 150,000 AKITADEF → `swapCommision` 1:1 drains 59,643.22 BUSD.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-06-INcufi_exp` forks BSC at block **39,729,927**:

- PoC: 100 loops; contract BUSD 59,643.218325 drained (tx `0x556419e0…fb52`).
- Registry notes: classes `vuln/logic/missing-validation · vuln/logic/reward-calculation`.
