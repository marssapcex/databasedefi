# 2022-11 — Beefy "Moo CAKE CTX": `harvest()` is permissionless and guarded only by `!Address.isContract(msg.sender)` — a one-shot contract calls it from its constructor, sandwiches deposit→harvest→withdraw, and takes 29,913.7 CAKE of accrued rewards

**Incident summary:** **Beefy's Moo CAKE CTX vault** `0x489afbAED0Ea796712c9A6d366C16CA3876D8184` (BSC) is an auto-compounding CAKE vault whose strategy is **`StrategySyrup`** `0xC2562DD7E4CAEe53DF0f9cD7d4dDDAa53bcD3D9b`. Share price is `getPricePerFullShare() = balance() * 1e18 / totalSupply()`, where `balance()` reads the strategy's underlying CAKE — both held and staked in **PancakeSwap MasterChef** `0x73feaa1eE314F8c655E354234017bE2193C9E24E`. The strategy's **`harvest()`** claims **all** of the strategy's accrued MasterChef CAKE rewards + **SmartChef** `0xF35d63Df93f32e025bce4A1B98dcEC1fe07AD892` (CTK `0xA8c2B8eec3d368C0253ad3dae65a5F2BBB89c929`) rewards, swaps them, and re-stakes them — instantly raising `balance()` and therefore the share price. It is gated only by `require(!Address.isContract(msg.sender), "!contract")` — a guard that returns `false` when the caller is a contract **still executing its constructor** (its `extcodesize` is 0).

So on **7 November 2022** (BSC, fork block **22,832,427**, tx `0x03d363462519029cf9a544d44046cad0c7e64c5fb1f2adf5dd5438a9a0d2ec8e`) the attacker sandwiches a single deposit→harvest→withdraw inside one transaction:
1. **deposit 50,000 CAKE** into the vault while the share price is *low* (rewards not yet harvested) → receives **44,955.5** vault shares (58.5% of the new total supply);
2. **force `harvest()` from a constructor** — the strategy's long-accrued rewards (primarily a **53,786 CAKE** MasterChef payout auto-harvested during `enterStaking`, plus a SmartChef CTK reward the attacker pre-inflated by donating CTK) get compounded back in: strategy underlying jumps **85,399 → 136,621 CAKE**;
3. **withdraw** all shares while the share price is now *high* → redeems **79,913.7 CAKE**.

Net: the attacker walks away with **29,913.7 CAKE** (~$142K at the time) that fairly belonged to the depositors whose principal had been earning those rewards; funding via a DODO DPP flash loan `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4`. **Loss: 29,913.7 CAKE net to the attacker — drained from honest vault depositors.** Bug class: **yield-vault share-price manipulation via permissionless harvest (accrued-reward sandwich) + `isContract` constructor bypass**.

| Field | Value |
|---|---|
| Date | 7 November 2022 (fork block **22,832,427**) |
| Chain / block | BSC |
| Vulnerable contract | `StrategySyrup` `0xC2562DD7E4CAeE53DF0f9cD7d4dDDAa53bcD3D9b` — permissionless `harvest()` |
| Victim | Beefy Moo CAKE CTX vault `0x489afbAED0Ea796712c9A6d366C16CA3876D8184` and its depositors |
| Supporting contracts | PancakeSwap MasterChef `0x73feaa1eE314F8c655E354234017bE2193C9E24E` · SmartChef `0xF35d63Df93f32e025bce4A1B98dcEC1fe07AD892` · CTK `0xA8c2B8eec3d368C0253ad3dae65a5F2BBB89c929` · Venus Unitroller `0xfD36E2c2a6789Db23113685031d7F16329158384` · DODO DPP `0x0fe261aeE0d1C4DFdDee4102E82Dd425999065F4` |
| Attack tx | `0x03d363462519029cf9a544d44046cad0c7e64c5fb1f2adf5dd5438a9a0d2ec8e` |
| Loss | **29,913.7 CAKE (~$142K)** |
| Bug class | Yield-vault share-price manipulation via permissionless harvest + `isContract` constructor bypass |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MooCAKECTX_exp* reproduction, 2022-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MooCAKECTX_exp" (rewrite)

`BeefyVault` is an auto-compounding CAKE vault. Share price is `getPricePerFullShare() = balance() * 1e18 / totalSupply()`, where `balance()` reads the strategy's underlying CAKE — held and staked in PancakeSwap's MasterChef. The strategy's `harvest()` claims all accrued MasterChef CAKE rewards + SmartChef rewards, swaps them, and re-stakes them, instantly raising `balance()` and therefore the share price. It is gated only by `require(!Address.isContract(msg.sender), "!contract")` — a guard that returns `false` when the caller is a contract still executing its constructor (its `extcodesize` is 0). The attacker calls `harvest()` from a one-shot `Harvest` contract's constructor, bypassing the guard.

1. **Deposit** 50,000 CAKE while the share price is low → 44,955.5 vault shares (58.5% of new supply).
2. **Force `harvest()`** from a constructor: the strategy's **53,786 CAKE** MasterChef payout plus a CTK reward the attacker pre-inflated by donating CTK get compounded in — strategy underlying **85,399 → 136,621 CAKE**.
3. **Withdraw** all shares at the now-high price → **79,913.7 CAKE**.

Net: **29,913.7 CAKE** taken from the depositors whose principal had earned those rewards.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-11-MooCAKECTX_exp` forks BSC at block **22,832,427**:

- PoC: DODO DPP flash loan → deposit 50,000 CAKE → `harvest()` from the constructor of a one-shot contract (bypassing `!isContract`) → withdraw → **+29,913.7 CAKE (~$142K)** (tx `0x03d36346…ec8e`).
- Registry notes: PoC harness Solidity 0.8.10, victim contracts on 0.6.x (Beefy/Pancake); bug class "yield-vault share-price manipulation via permissionless harvest (accrued-reward sandwich) + `isContract` constructor bypass".
