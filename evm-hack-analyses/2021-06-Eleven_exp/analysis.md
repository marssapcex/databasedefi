# 2021-06 — Eleven Finance: `emergencyBurn()` pays out the deposit without burning the shares

**Incident summary:** Eleven Finance runs leveraged and stablecoin vaults on BNB Chain. Its `ElevenNeverSellVault` (the "11nrvBUSD" style LP vaults) has an emergency function, `emergencyBurn()`, that is meant to return a user's underlying assets **and burn their vault shares**. It transfers the underlying but **never burns the shares**, so the same shares stay valid: a depositor can call `emergencyBurn()` to get the LP tokens back, and then call `withdrawAll()` with the *same* shares to be paid a second time out of other depositors' funds. On **22 June 2021 at 22:58:39 UTC** an attacker used a **PancakeSwap flash swap** of **953,869.62 BUSD** to fund the sequence on the NRV/BUSD vault: swapped 340,631.23 BUSD into 474,378.75 NRV; added 474,378.75 NRV + 366,962.02 USDT to the NRV/USDT (NRV+BUSDT) Pancake pair, minting **411,515.29 Pancake LP**; deposited that LP into `ElevenNeverSellVault` for **411,515.29 11 nrvBUSD LP**; called `emergencyburn()` to take back the 411,515.29 Pancake LP **without losing the 11nrvBUSD shares**; then called `withdrawAll()` to collect another 411,515.29 Pancake LP with the shares burned. The team said **6 Nerve vaults** — 3nrv, anybtc/btc, anyeth/eth, nrv/busd, bfusd, nrvfusdt — lost **100% of their funds, ~$4.5M**; PeckShield put the loss at **~$4.6M**, and the registry considers the bug present since the vaults' inception, overlooked in code review and audits. The registry PoC reproduces a single vault for **+647,573.87 BUSD** net.

| Field | Value |
|---|---|
| Date | 22 June 2021, 22:58:39 UTC |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **8,530,973** |
| Vulnerable contract | `ElevenNeverSellVault` (`11nrvbusd`) — `0x27DD6E51BF715cFc0e2fe96Af26fC9DED89e4BE8` (Solidity v0.6.12, optimizer disabled) |
| Victim vault/shares | `cake_LP` pair `0x401479091d0F7b8AE437Ee8B054575cd33ea72Bd` (NRV/BUSD Pancake LP) staked in MasterMind/MasterChef |
| Flash-loan source | ApeSwap NRV/BUSD pair `0x51e6D27FA57373d8d4C256231241053a70Cb1d93`; PancakeSwap NRV/USDT pair (flash swap in the real tx) |
| Attacker EOA | `0xc71e2F581b77De945C8A7A191b0B238c81f11eD6` (per PeckShield; funds held in `0xc71e…`) |
| Attack tx | `0x6450d8f4db09972853e948bee44f2cb54b9df786dace774106cd28820e906789` |
| Loss | ~$4.5M per Eleven (6 vaults: 3nrv, anybtc/btc, anyeth/eth, nrv/busd, bfusd, nrvfusdt), ~$4.6M per PeckShield; registry single-vault PoC profit **+647,573.87 BUSD** |
| Bug class | Broken share accounting — emergency exit returns underlying without burning shares (double redemption) |

## Sources (analysis articles)

1. **PeckShield** — *Eleven Finance Incident: Root Cause Analysis*, 23 June 2021 — <https://peckshield.medium.com/eleven-finance-incident-root-cause-analysis-123b5675fa76>
2. **Eleven Finance team** — *Eleven Finance NRV Vault Exploit and loss of funds — A post mortem*, 24 June 2021 — <https://elevenfinance.medium.com/eleven-finance-nrv-vault-exploit-and-loss-of-funds-a-post-mortem-437a79ded743>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "Eleven Finance Incident: Root Cause Analysis" (rewrite)

Started at **June 22, 2021 22:58:39 UTC**, Eleven Finance was exploited to drain a number of vaults at a loss of about **$4.6 million**. The incident was due to a bug that allows the attacker to withdraw funds without burning any shares. While it appears to be a flash-loan attack, it is a **flash-swap-assisted** one.

### Summary

This incident was due to a bug in the **`emergencyBurn()`** function of the `ElevenNeverSellVault` contract, designed to let a user withdraw funds and burn shares. However, the function **does not burn shares after transferring funds to users**. The hacker used the bug and drained funds from **at least four vaults** of `ElevenNeverSellVault`.

### The hack walk-through

The analysis starts from one specific transaction behind the hack — `0x6450d8f4db09972853e948bee44f2cb54b9df786dace774106cd28820e906789` — initialised from the attacker address at `0x8b29`, and worked as follows:

- **Step 1:** borrow a flash loan from PancakeSwap of **953,869.62 BUSD**, returned at the last step with the necessary fee.
- **Step 2:** swap **340,631.23 BUSD** for **474,378.75 NRV** via PancakeRouter.
- **Step 3:** add liquidity with 474,378.75 NRV and **366,962.02 USDT** into the NRV+BUSDT pool via PancakeRouter, minting **411,515.29 Pancake LP tokens**.
- **Step 4:** deposit 411,515.29 Pancake LP tokens into Eleven Finance via `ElevenNeverSellVault` and obtain **411,515.29 11 nrvBUSD LP tokens**.
- **Step 5:** call `emergencyburn()` to withdraw 411,515.29 Pancake LP tokens **without burning any 11nrvBUSD LP token**. Then call `withdrawAll()` to get an extra 411,515.29 Pancake LP tokens, with the related 11 nrvBUSD LP tokens burned.

### The stolen funds

The attacker created additional attack contracts to drain other pools of `ElevenNeverSellVault` with the same bug (located at `0x6ce0…`, `0x87e9…`, `0x01ea…`). Note the attacker's funds were initially held in wallet `0xc71e…`; PeckShield monitored it.

---

## 2. Eleven Finance team — "Eleven Finance NRV Vault Exploit and loss of funds — A post mortem" (rewrite)

Approximately 36 hours before this post, the Eleven Finance team was made aware of an exploit targeting its **Nerve vaults**, which included: **3nrv, anybtc/btc, anyeth/eth, nrv/busd, bfusd** (just unutilised funds in NRV vaults, not funds being lent) and **nrvfusdt**.

This resulted in a **100% loss of funds** from these vaults, totalling around **$4.5 million USD**.

Upon analysis the cause of the exploit was **developer oversight**: the `emergencyBurn()` function not burning shares allowed the attacker to execute this attack. It should be noted that this was not new code — it had been present since the inception of these vaults, overlooked on code review and audits. No excuse for the oversight; simply stating the facts for transparency.

Additionally, the **strategies that act on these vaults were not exploited**. Before the exploit, NRV vaults made up around **4% of TVL**. The team says it has full faith in the remaining vaults and strategies, which continued to work as designed. Pending audits with **CertiK** and **Quill Audits** cover the vaults and leveraged yield farming platforms; the team will take onboard any feedback and ensure robust auditing procedures for new products.

**A notice to Bigfoot.Eleven.Finance users:** Bigfoot has been taken down to ensure lenders won't lend more funds to **bfUSD**, the bank that used an affected NRV vault. The team is researching the potential to recover some funds from there. Open positions on Bigfoot will be liquidated — with users receiving all funds and **no liquidator fee**. BigfootBNB (bfBNB) is working and positions will reopen when the platform is back live. The team takes full responsibility for the exploit and funds lost and will develop a compensation plan.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-06-Eleven_exp` reproduces the exploit on a BSC fork at block **8,530,973**:

- Flash loan of **953,869.62 BUSD**-scale funding arranged via the ApeSwap NRV/BUSD pair `0x51e6D27FA57373d8d4C256231241053a70Cb1d93`; the PoC builds the NRV/BUSD `cake_LP` position (`0x401479091d0F7b8AE437Ee8B054575cd33ea72Bd`), deposits it into `ElevenNeverSellVault` `0x27DD6E51BF715cFc0e2fe96Af26fC9DED89e4BE8`, calls `emergencyBurn()` without burning shares and then `withdrawAll()` with the same shares.
- Net profit logged by the test: **+647,573.87 BUSD**; live campaign drained **~$4.5M** from six vaults.
- Registry notes: vault Solidity **v0.6.12** with optimizer disabled; attacker EOA `0xc71e2F581b77De945C8A7A191b0B238c81f11eD6`; attack tx `0x6450d8f4…6789`.
