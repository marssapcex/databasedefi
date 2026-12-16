# 2022-10 — EFLeverVault: the flash-loan callback never checks the initiator, so anyone can point a Balancer flash loan *at the vault*, make it deleverage and release its ETH, then withdraw it — ~480–750 ETH

**Incident summary:** On **14 October 2022** (Ethereum block **15,746,199**; exploiter tx `0x160c5950a01b88953648ba90ec0a29b0c5383e055d35a7835d905c53a3dda01e`) **Earning.farm's `EFLeverVault`** `0xe39fd820B58f83205Db1D9225f28105971c3D309` (Solidity `>=0.4.21 <0.6.0`, pre-0.8, custom SafeMath) was hit **twice** by the same flash-loan trick. The vault's **`receiveFlashLoan` callback never verified that the vault itself had initiated the loan**, so after an attacker requested a **Balancer flash loan with the vault as recipient**, the protocol called the vault's callback and the vault **ran its normal deleveraging logic**: it repaid its Aave V2 stETH debt (about **833 stETH** of collateral released from Aave V2) and swapped stETH→ETH via Curve, leaving the ETH sitting in the vault. Then the attacker simply called the vault's withdraw function: `to_send = address(this).balance` — a **balance-based payout that ignores share accounting** — and took all of the ETH.

Per Supremacy: "the EFLeverVault contract was hit by a Flashloan attack that resulted in a cumulative profit of **480 Ether from the MEV Bot and 268 Ether from the hackers**"; SlowMist: "the first attack was intercepted by MEV bot, causing the contract to lose **480 ETH**; the second hacker completed the attack, and the hacker made a profit of **268 ETH**… the vulnerability is caused by the contract's flash loan callback function not verifying the flash loan initiator." Daniel Von Fange: "the contract did not verify that flashloan callbacks were actually initiated by the protocol, allowing the attacker to tell the protocol to withdraw large amounts of funds."

Attacker EOA `0xdf31F4C8dC9548eb4c416Af26cD396A25FDE4D5F`, contracts `0x140cca423081ed0366765f18fc9f5ed299699388` (and `0x8663fbfc41a0bac88e7cd4b128b7a77381e77781`); a front-running MEV bot captured 480 ETH in the first tx (`0x1f1a…83d1`). **Loss:** the registry PoC reproduces **480.006 ETH** profit on the fork; **on-chain the total is ~750 ETH (~$950K–$1M; 480 ETH to the MEV bot + 268 ETH to the exploiter)** — the registry's "~480 ETH (~$640K)" headline is the PoC figure. Bug class: **unauthenticated flash-loan recipient callback (`receiveFlashLoan`) + balance-based payout (`to_send = address(this).balance`) that ignores share accounting**.

| Field | Value |
|---|---|
| Date | 14 October 2022 (block **15,746,199**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `EFLeverVault` `0xe39fd820B58f83205Db1D9225f28105971c3D309` (Solidity `>=0.4.21 <0.6.0`) — unauthenticated `receiveFlashLoan`; balance-based withdraw |
| Victim pool / TVL | EFLeverVault TVL (stETH collateral + ETH) held in Aave V2 / Curve stETH pool (~833 stETH position unwound) |
| Attacker | EOA `0xdf31F4C8dC9548eb4c416Af26cD396A25FDE4D5F`; contracts `0x140cca423081ed0366765f18fc9f5ed299699388`, `0x8663fbfc41a0bac88e7cd4b128b7a77381e77781` |
| Attack txs | front-run bot `0x1f1a…83d1`; exploiter `0x160c…a01e` |
| Loss | PoC **480.006 ETH**; live **~750 ETH** (~$640K–$1M): 480 ETH (MEV bot) + 268 ETH (exploiter) |
| Bug class | Unauthenticated flash-loan callback (`receiveFlashLoan`) + balance-based payout ignoring share accounting |

## Sources (analysis articles)

1. **Smart Contract Hacking** — *Earning Farm Hack (2022) — $1.4M* — <https://smartcontractshacking.com/hacks/earning-farm-hack-2022>
2. **Supremacy** (via cryptonews.net) — *Earning.farm Yield Platform Under Attack: Details* — <https://cryptonews.net/news/security/14382187/>
3. **SlowMist Hacked** — Earning.Farm entry, 2022-10-15 — <https://hacked.slowmist.io/?c=&page=75>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Smart Contract Hacking — "Earning Farm Hack (2022)" (rewrite)

On October 14, 2022, an attacker drained about **748 ETH (~$950,000–$960,000)** from Earning.farm's `EFLeverVault` on Ethereum in two flash-loan attacks. **The vault's flash-loan callback did not check that the vault itself had started the loan.** That let an outside contract start a **Balancer flash loan with the vault as recipient**, so Balancer ran the vault's callback and the vault **unwound its position and released its ETH**. An MEV bot intercepted the first attack and captured about **480 ETH**; the attacker's second attack took about **268 ETH**.

1. In tx `0x160c5950…a01e`, Balancer sent the **560 WETH** to the vault.
2. Balancer then invoked EFLeverVault's flash-loan callback, which **did not verify that the vault had initiated the loan**.
3. Running its normal deleveraging logic, the vault repaid its loan position, released about **833 stETH** of collateral from Aave V2 and swapped the stETH to ETH through Curve.
4. The attacker then withdrew the ETH left in the vault — 480 ETH intercepted in the first attempt and 268 ETH kept in the second.

---

## 2. Supremacy — attack thread (rewrite)

"Hi @EarningFarm, your **EFLeverVault** contract was hit by a flash-loan attack that resulted in a cumulative profit of **480 Ether from the MEV Bot and 268 Ether from the hackers**." `EFLeverVault`, a key element of earning.farm's design, was targeted due to an architecture flaw of its contract: attackers managed to withdraw all ETH stored in the contract. Daniel Von Fange: "The 750 $ETH hack from EFLeverVault a few hours ago happened because the contract **did not verify that flashloan callbacks were actually initiated by the protocol**, allowing the attacker to tell the protocol to withdraw large amounts of funds." At ~$1,300/ETH, net losses may exceed **$950,000**.

---

## 3. SlowMist Hacked — Earning.Farm entry (rewrite)

**2022-10-15 — Hacked target: Earning.Farm.** The `EFLeverVault` contract of Earning.Farm was attacked twice by flash loans. The first attack was intercepted by an MEV bot, causing the contract to lose **480 ETH**; the second hacker completed the attack and made a profit of **268 ETH**. Analysis: the vulnerability is that **the contract's flash-loan callback function does not verify the flash-loan initiator**. The attacker can trigger the contract's flash-loan callback logic on its own: repay the Aave stETH debt in the contract and withdraw cash, then exchange stETH for ETH; then call the withdraw function to withdraw the entire ETH balance in the contract. Amount of loss: **268 ETH**. Attack method: Flash Loan Attack.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-EFLeverVault_exp` forks Ethereum at block **15,746,199**:

- PoC: request a **Balancer flash loan** with `EFLeverVault` `0xe39f…D309` as recipient → Balancer calls the vault's unauthenticated **`receiveFlashLoan`** → the vault repays its Aave V2 stETH debt, releases ~833 stETH, swaps stETH→ETH via Curve → the attacker calls withdraw (`to_send = address(this).balance`) and takes **480.006 ETH** in the reproduced tx (`0x160c…a01e`); the live campaign split **480 ETH (MEV bot, `0x1f1a…83d1`) + 268 ETH (exploiter)**.
- Registry notes: Solidity `>=0.4.21 <0.6.0`, custom SafeMath; bug class "unauthenticated flash-loan recipient callback (`receiveFlashLoan`) + balance-based payout (`to_send = address(this).balance`) that ignores share accounting".
