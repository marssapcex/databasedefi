# 2022-09 — BXH: `getITokenBonusAmount()` reads the instant BXH/USDT `getReserves()` price, so a flash loan skews the pair and the staking pool pays a bonus ~20× too large

**Incident summary:** **BXH** — the BSC exchange that had been hacked for $139M in October 2022 and whose VaultPool key was stolen in September — was hit **twice** in late September 2022 by the same class of bug, in the **same re-deployed `TokenStakingPoolDelegate`**. On **28 September 2022** (Supremacy / SlowMist): "the `TokenStakingPoolDelegate` contract **updated by BXH after the last attack** suffered another flash loan attack. The contract **lost 40,085 USDT**, and the attacker made a **profit of 31,794 USDT** after paying off the flash loan fee. After analysis, this attack is caused by the use of **`getReserves()` in the contract's `getITokenBonusAmount` function to obtain the instantaneous quotation**, so that the attacker can make a profit by manipulating the quotation."

Mechanism (registry PoC `2022-09-BXH_exp`, BSC fork block **21,727,289**):
1. borrow **USDT** in a flash loan from the **USDT/WBNB pair** `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`;
2. **swap USDT → BXH** on the **BXH/USDT pair** `0x919964B7f12A742E3D33176D7aF9094EA4152e6f` (`BXH` `0x6D1B7b59e3fab85B7d3a3d86e505Dd8e349EA7F3`, v0.6.12), pushing the BXH price up in the pair's reserves;
3. the staking contract `TokenStakingPoolDelegate` `0x27539B1DEe647b38e1B987c41C5336b1A8DcE663` (v0.8.7, optimizer 1 run) values the staker's BXH reward at that **spot reserve price** inside **`getITokenBonusAmount()`**;
4. the attacker contract `0x4e77DF7b9cDcECeC4115e59546F3EAcBA095a89f` (pre-seeded as a staker; the EOA `0x81C63d821b7CdF70C61009A81FeF8Db5949AC0C9`) has its tiny reward inflated to **~40,015 USDT of bonus reserve**, withdraws it, swaps back and repays the flash loan — **net ~31,638 USDT** (tx `0xa13c8c7a0c97093dba3096c88044273c29cebeee109e23622cd412dcca8f50f4`).

**Loss: ~31,638 USDT net attacker profit (≈40,015 USDT of bonus reserve drained; header comment cites ~40,085 USDT gross).** Bug class: **spot-price (AMM reserve) oracle manipulation → reward over-valuation**. Same bug, same contract, two incidents in September 2022 (21 and 28 September); both resolved with `getReserves()` gone only on the third version. Mitigation: TWAP / Chainlink instead of `getReserves()`.

| Field | Value |
|---|---|
| Date | September 2022 (BXH re-attacked on 21 & 28 September; PoC fork block 21,727,289) |
| Chain / block | BSC |
| Vulnerable contract | `TokenStakingPoolDelegate` `0x27539B1DEe647b38e1B987c41C5336b1A8DcE663` (v0.8.7, optimizer 1 run) — `getITokenBonusAmount()` reads `getReserves()` |
| Victim asset | USDT bonus reserve held by the staking pool (`0x55d398326f99059fF775485246999027B3197955`) |
| Manipulated pool | BXH/USDT pair `0x919964B7f12A742E3D33176D7aF9094EA4152e6f`; reward token `BXH` `0x6D1B7b59e3fab85B7d3a3d86e505Dd8e349EA7F3` (v0.6.12) |
| Flash-loan source | USDT/WBNB pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (PancakeSwap `swap()` + `pancakeCall`) |
| Attacker | EOA `0x81C63d821b7CdF70C61009A81FeF8Db5949AC0C9`; staker contract `0x4e77DF7b9cDcECeC4115e59546F3EAcBA095a89f` |
| Attack tx | `0xa13c8c7a0c97093dba3096c88044273c29cebeee109e23622cd412dcca8f50f4` |
| Loss | **~31,638 USDT net** (≈40,015 USDT bonus reserve drained; ~40,085 USDT gross) |
| Bug class | Spot-price (AMM reserve) oracle manipulation → reward over-valuation |

## Sources (analysis articles)

1. **Supremacy / Odaily** — *BXH suffered another flash loan attack, and the attacker made a profit of 31,794 USDT* — <https://www.odaily.news/newsflash/300625>
2. **SlowMist Hacked** — BXH, 2022-09-28 entry (and the 2022-09-21 VaultPool key-leak entry) — <https://hacked.slowmist.io/?c=Exchange&page=4>

> The section below is a full English rewrite of the Supremacy/SlowMist notes (facts and figures preserved; wording are our own).

---

## 1. Supremacy Security / SlowMist Hacked — BXH (rewrite)

Per the **Supremacy** security team, on **28 September 2022**, the **`TokenStakingPoolDelegate`** contract **updated by BXH after the previous attack** suffered another **flash-loan attack**. The contract **lost 40,085 USDT**, and the attacker made a **profit of 31,794 USDT** after repaying the flash-loan fee. Analysis: the attack is caused by the use of **`getReserves()`** in the contract's **`getITokenBonusAmount`** function to obtain the **instantaneous quotation** — the attacker can profit by **manipulating the quotation**. (SlowMist Hacked logged the same: loss **40,085 USDT**, flash-loan attack.)

For context, SlowMist also recorded the **21 September 2022** BXH incident: per the BXH Stupid Kids team's announcement, a total of **$2.5 million** worth of assets and **38 million BXH** tokens were stolen the night before. MistTrack assessed that the **private key of the BXH VaultPool contract owner** was probably leaked, and the attacker called **`inCaseTokensGetStuck`** to move the contract's funds to `0x158f…e345`, bridged them to Ethereum and sent **1,865 ETH** to Tornado Cash.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-BXH_exp` forks BSC at block **21,727,289**:

- Flash-borrow USDT from the USDT/WBNB pair `0x16b9a828…0daE`, swap USDT→**BXH** on pair `0x919964B7…2e6f` to inflate the `getReserves()` price; the staker `0x4e77DF7b…a89f` calls the staking pool `0x27539B1D…E663` and **`getITokenBonusAmount()`** pays the inflated bonus: **~40,015 USDT drained, ~31,638 USDT net** after repaying the flash loan (tx `0xa13c8c7a…50f4`).
- Live: attacker EOA `0x81C63d821b7CdF70C61009A81FeF8Db5949AC0C9`; same bug reported again on the third version of the pool (28 Sept 2022, ~40,085 USDT loss, 31,794 USDT profit).
- Registry notes: staking pool v0.8.7 (optimizer 1 run), BXH token v0.6.12; bug class "spot-price (AMM reserve) oracle manipulation → reward over-valuation".
