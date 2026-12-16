# 2022-09 — ROI (Ragnarok Online Invasion): `transferOwnership()` has no `onlyOwner`, so anyone becomes owner and weaponizes the reflection ledger (`includeInReward` leaves `_rOwned` intact) to conjure ~3.99M ROI and drain 158–168 BNB

**Incident summary:** On **8 September 2022** (BSC, fork block **21,143,795**), **Ragnarok Online Invasion** (`ROI`, `ROIToken` `0xE48b75dc1b131fd3A8364b0580f76eFD04cF6e9c`, Solidity v0.8.4, optimizer 200 runs) lost **~158 BNB (~$44,000–47,000)** from its **BUSD/ROI PancakeSwap pair** `0x745D6Dd206906dd32b3f35E00533AD0963805124`. Root cause: **`Ownable.transferOwnership()` is missing the `onlyOwner` modifier** — "the project did incorporate an `onlyOwner` modifier within the contract, it was not effectively employed within the `transferOwnership` functions". Attacker EOA `0x91b7f203ed71c5eccf83b40563e409d2f3531114` (contract `0x158af3d23d96e3104bcc65b76d1a6f53d0f74ed0`) called `transferOwnership(0x158af3…4ed0)` and **became the owner**, gaining control of fee parameters (`setTaxFeePercent`, `setBuyFee`, `setSellFee`) and the reward-exclusion lists (`excludeFromReward` / `includeInReward`).

The attacker then weaponizes the RFI ("reflection") bookkeeping: in a reflection token a holder's balance is stored two ways — **excluded** accounts read `_tOwned[account]` (a raw amount), **included** accounts read `tokenFromReflection(_rOwned[account])` (a reflected amount divided by a global rate). **`includeInReward()` flips an account back to "included" but zeroes only `_tOwned`, leaving the inflated `_rOwned` untouched.** By being excluded while paying a 99% "tax" on a flash-loaned amount — which credits the attacker's `_rOwned` with a huge reflected balance — and then calling `includeInReward(self)`, `balanceOf(self)` jumps from **0** back up to **~3.99M ROI conjured out of the reflection ledger**, sold into the pool for **167.9 BNB**. Starting with **5 BNB**, the attacker walked away with **168.33 BNB** — draining ~158 BNB of real liquidity (txs `0x0e14cb7eabeeb2a819c52f313c986a877c1fa19824e899d1b91875c11ba053b0`, `0x1c0be5ed5f6b22a0073d4013a15fef38b18786e9acfd5ac1c22bc77bbc13de2a`). QuillAudits' read of the live funds: "swaps $ROI tokens for $BUSD, then $BUSD for $BNB, calls the withdrawal function and withdraws ~162.5 BNB (~$47,384)"; ROI price fell ~99% (liquidity $49.6K → $5.5K). **Loss: ~158 BNB (~$44K; attacker gross +163.33 BNB).** Bug class: **broken access control (un-guarded `transferOwnership`) chained with a reflection-token (RFI) accounting flaw**.

| Field | Value |
|---|---|
| Date | 8 September 2022 (fork block **21,143,795**) |
| Chain / block | BSC |
| Vulnerable contract | `ROIToken` `0xE48b75dc1b131fd3A8364b0580f76eFD04cF6e9c` (Solidity v0.8.4, optimizer 200) — `transferOwnership` without `onlyOwner`; `includeInReward` leaves `_rOwned` intact |
| Victim pool | BUSD/ROI PancakeSwap pair `0x745D6Dd206906dd32b3f35E00533AD0963805124` (≈4,454,304 ROI / 49,570 BUSD) |
| Attacker | EOA `0x91b7f203ed71c5eccf83b40563e409d2f3531114`; contract `0x158af3d23d96e3104bcc65b76d1a6f53d0f74ed0` |
| Attack txs | `0x0e14cb7eabeeb2a819c52f313c986a877c1fa19824e899d1b91875c11ba053b0`, `0x1c0be5ed5f6b22a0073d4013a15fef38b18786e9acfd5ac1c22bc77bbc13de2a` |
| Loss | **~158 BNB (~$44,000; ~$47,384 incl. BNB withdrawal)** — attacker 5 → 168.33 BNB (+163.33); ROI −99% |
| Bug class | Broken access control (un-guarded `transferOwnership`) chained with a reflection-token (RFI) accounting flaw |

## Sources (analysis articles)

1. **QuillAudits** — *Decoding Ragnarok Online Invasion $44K Exploit* — <https://medium.com/quillhash/decoding-ragnarok-online-invasion-44k-exploit-quillaudits-261b7e23b55>
2. **ImmuneBytes** — *Ragnarok Online Invasion (ROI) Hack — Sep 8, 2022 — Detailed Hack Analysis* — <https://immunebytes.medium.com/ragnarok-online-invasion-roi-hack-sep-8-2022-detailed-hack-analysis-immunebytes-6b88ada02490>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. QuillAudits — "Decoding Ragnarok Online Invasion $44K Exploit" (rewrite)

On the **8th of September, 2022**, Ragnarok Online Invasion (**$ROI**) was attacked. The cause was a typical **access control vulnerability in the ownership transfer function**. Around **158 BNB (44,222.5 BUSD)** was stolen. The `transferOwnership` function has **no access control** like an `onlyOwner` modifier or `onlyAdmin` — anyone can transfer the contract's ownership.

1. First the attacker called the ownership-transfer function and moved ownership to contract **`0x158af3d23d96e3104bcc65b76d1a6f53d0f74ed0`**.
2. Then the attacker swapped $ROI tokens for $BUSD and $BUSD for $BNB.
3. The attacker then called the withdrawal function and withdrew around **162.5 BNB (~$47,384)**.

As a result the $ROI price fell by almost **99%** (from $0.0012 at the time of writing); liquidity fell from **$49.6K to $5.5K**. All stolen funds stayed in the hacker's address. Although the project had an `onlyOwner` modifier, it was **not applied to the `transferOwnership` function** — adding it would have prevented the attack.

---

## 2. ImmuneBytes — "Ragnarok Online Invasion (ROI) Hack" (rewrite)

On the 8th of September, 2022, **Ragnarok Online Invasion (ROI)**, a BEP-20 on BSC, suffered a breach resulting in the theft of approximately **158 BNB**, attributed to a critical access-control vulnerability in the ownership-transfer function of the ROI contract (token `0xE48b75dc1b131fd3A8364b0580f76eFD04cF6e9c`, hacker `0x91b7F203ED71C5eCCF83b40563e409D2F3531114`, txs `0x0e14cb7e…53b0` and `0x1c0be5ed…de2a`). The attacker invoked the ownership-transfer function and effortlessly moved ownership to `0x158af3d23d96e3104bcc65b76d1a6f53d0f74ed0`. Although the project incorporated an `onlyOwner` modifier, it was not effectively employed in `transferOwnership`, which enabled the attack; adding the modifier would have mitigated it.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-ROI_exp` forks BSC at block **21,143,795**:

- The PoC calls the unguarded **`transferOwnership`** to seize ownership; it then abuses **exclude-from-reward / `includeInReward`**: while excluded, a 99% tax on a flash-loaned amount credits the attacker's `_rOwned`, and `includeInReward(self)` zeroes `_tOwned` but keeps the inflated `_rOwned` — `balanceOf` jumps 0 → **~3.99M ROI conjured**; sold into the BUSD/ROI pair `0x745D…5124` for **167.9 BNB**; net **5 → 168.33 BNB (+163.33)**.
- Live: ~158 BNB stolen (~$44K; ~162.5 BNB withdrawn), ROI down ~99%.
- Registry notes: Solidity v0.8.4 optimizer 200; `_decimals` 9, `_tTotal` 50,000,000 ROI, `_taxFee` 2%; bug class "broken access control (un-guarded `transferOwnership`) chained with a reflection-token (RFI) accounting flaw".
