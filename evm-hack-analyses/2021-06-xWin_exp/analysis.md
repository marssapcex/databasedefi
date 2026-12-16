# 2021-06 — xWin Finance: disabled slippage control turns a 76,000 BNB flash loan into 304,000 XWIN of referral rewards

**Incident summary:** xWin Finance is a BSC vault/asset-management protocol. Its referral and reward systems credit XWIN to the referrer (0.20 XWIN per 1 BNB), to the depositor (0.10) and to the vault manager (0.05) on every subscription. The **PCLP-XWIN vault** — an older vault that accepted BNB, swapped **50% of it into XWIN** through a thin **PancakeSwap v1 XWIN/BNB pair**, added liquidity, and returned PCLP-XWIN LP tokens — executed that swap through the internal **`_swapBNBToTokens()`** of `xWinFund`, whose **slippage control was invalid**: with `priceImpactTolerance = 10000`, `minOut` became **0**, so the vault would accept any amount of XWIN for the BNB. On **25 June 2021 at 00:07:25 UTC** an attacker flash-borrowed **76,000 BNB** (from ForTube Bank; xWin says its own Bank, fee 60.8 BNB), subscribed 37,999.99 BNB into the vault (which recorded the full 76,000 BNB subscription and therefore **15,200 XWIN referral entitlement**), redeemed the PCLP-XWIN tokens to get most of the BNB back, and repeated **20 times**, accumulating **303,998.86 XWIN** of free rewards; he then sold those XWIN for **903.92 BNB** in the deeper PancakeSwap v2 XWIN/BNB pool, repaid the flash loan and kept ~**842 BNB** (PeckShield: ~$270k). xWin terminated the referral, rewards and manager-reward fee systems the same day.

| Field | Value |
|---|---|
| Date | 25 June 2021, 00:07:25 UTC |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **8,589,725** |
| Vulnerable contract | `xWinDefi` protocol `0x1Bf7fe7568211ecfF68B6bC7CCAd31eCd8fe8092`; `xWinFarm` fund `0x8f52e0C41164169818C1FB04B263FDC7c1e56088` (Solidity v0.6.12, optimizer on) |
| Victim pools | XWIN/WBNB Pancake v1 pair (thin) `0x2D74b7DbF2835aCadd8d4eF75B841c01E1a68383`; XWIN/WBNB Pancake v2 pair (deep, cash-out venue) `0xD4A3Dcf47887636B19eD1b54AAb722Bd620e5fb4` |
| Token | XWIN — `0xd88ca08d8eec1E9E09562213Ae83A7853ebB5d28` |
| Flash-loan source | xWin `Bank` (AdminUpgradeabilityProxy) `0x0cEA0832e9cdBb5D476040D58Ea07ecfbeBB7672` (fee 8 bps = 60.8 BNB on 76,000 BNB); ForTube Bank per PeckShield |
| Attacker EOA | `0xb63f0d8b9aa0c4e68d5630f54bfefc6cf2c2ad19` (referral address `0x2Df8DD8880010A28b1539d9aEfF9bcEec39E2040`) |
| Attacker contract | `0x67d3737c410f4d206012cad5cb41b2e155061945` |
| Attack tx | `0xba0fa8c150b2408eec9bbbbfe63f9ca63e99f3ff53ac46ee08d691883ac05c1d` (second: `0xda1016b24b8982ea27671e3502691c0ca17231e1dbc0dfd00df41f0646217643`) |
| Loss | **842.49 BNB** net profit (~$176K per registry; ~$270k per PeckShield); **303,998.86 XWIN** minted as rewards (PeckShield: 607,998 XWIN across the two attacks) |
| Bug class | Disabled slippage protection (`priceImpactTolerance = 10000` ⇒ `minOut = 0`) chained with reward accounting crediting the *claimed* deposit amount |

## Sources (analysis articles)

1. **PeckShield** — *xWin Finance Incident: Root Cause Analysis*, 25 June 2021 — <https://peckshield.medium.com/xwin-finance-incident-root-cause-analysis-71d0820e6bc1>
2. **xWIN.Finance team** — *Summary of the Misuse of Flash Loan Against xWIN Protocol*, 27 June 2021 — <https://xwin.medium.com/summary-of-the-misuse-of-flash-loan-against-xwin-protocol-a04f7719a0ee>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "xWin Finance Incident: Root Cause Analysis" (rewrite)

Started at **June 25, 2021 00:07:25 UTC**, xWin Finance was exploited and the attacker gained about **$270k**. The incident was due to an **invalid slippage control** in the protocol, exploited in a flash loan to obtain extra xWin rewards.

### Summary

This incident was due to a bug in the internal **`_swapBNBToTokens()`** function of the **xWinFund** contract, which implements a price slippage control — but the logic of that slippage control is invalid. The hacker used the bug and gained rewards (in the form of **303,998.86 xWin** tokens) from the contract to swap for BNB.

### The hack walk-through

Analysis starts from the transaction `0xba0fa8c150b2408eec9bbbbfe63f9ca63e99f3ff53ac46ee08d691883ac05c1d`, initialised from attacker address `0xb63f…` (`0xb63f0d8b9aa0c4e68d5630f54bfefc6cf2c2ad19`):

- **Step 1:** Flash loan **76,000 BNB** from ForTube Bank.
- **Step 2:** Swap **37,999.99 BNB** for **95.409 xWin** via the PancakeSwap V1 BNB+xWin pool — due to an invalid slippage control in `xWinFund::_swapBNBToTokens()`.
- **Step 3:** Deposit 37,999.99 BNB and 0.003 xWin into the PancakeSwap V1 BNB+xWin pool as liquidity, minting **11.28 PancakeSwap LP**. Moreover, the attacker gets an extra amount of xWin tokens as a reward from xWin Finance.
- **Step 4:** Swap **95.406 xWin** for **75,995.77 BNB** via the same PancakeSwap V1 pool and burn the 11.28 LP tokens to get **4.19 BNB**.
- **Step 5:** Repeat Steps 1–4 **twenty times**; the attacker gets about **303,998.86 xWin** extra reward from xWin Finance.
- **Step 6:** Swap 303,998.86 xWin for **903.92 BNB** via the PancakeSwap V2 BNB+xWin pool and return the flash loan from Step 1.

### The stolen funds

The incident led to the reward of **607,998 xWin** tokens being transferred to the attacker and swapped for BNB. Attacker funds were initially held in wallet `0xB63F` (`0xb63f0d8b9aa0c4e68d5630f54bfefc6cf2c2ad19`); PeckShield monitored it.

---

## 2. xWIN.Finance team — "Summary of the Misuse of Flash Loan Against xWIN Protocol" (rewrite)

Transactions: block **8,589,726** (`0xba0fa8c150b2408eec9bbbbfe63f9ca63e99f3ff53ac46ee08d691883ac05c1d`) and block **8,589,740** (`0xda1016b24b8982ea27671e3502691c0ca17231e1dbc0dfd00df41f0646217643`).

### Four ways of getting xWIN token rewards

1. **xWIN referral system** — 1 BNB deposited in any trading, index or yield vault entitles the referral user to **0.20 XWIN** per entry.
2. **xWIN reward system** — 1 BNB deposited gives the user **0.10 XWIN** per entry.
3. **xWIN vault owner / manager reward system** — **0.05 xWIN** per entry by the user.
4. xWIN vault token farming and staking.

### Steps by the hacker

**Setup:** (1) the hacker registered address `0x2Df8DD8880010A28b1539d9aEfF9bcEec39E2040` as referral; (2) created the contract `0x67d3737c410f4d206012cad5cb41b2e155061945` with the flash-loan logic; (3) kicked off the contract from `0xb63f0d8b9aa0c4e68d5630f54bfefc6cf2c2ad19`.

**Kick-start flash loan:** (1) the hacker obtained a flash loan of **76,000 BNB**, about **$11m**; (2) subscribed to the old vault **PCLP-XWIN LP vault** — an old version allowing easy participation in PancakeSwap LP farming: it accepts BNB, converts **50% of the BNB into XWIN** on PancakeSwap V1, adds liquidity in PCS v1 for the LP token (the XWIN-BNB PCS LP v1 still had small liquidity, allowing swaps regardless of volume), and mints PCLP-XWIN tokens as proof of ownership; the xWIN protocol recorded the entitled referral XWIN rewards to the referral address; (3) the hacker redeemed by calling `redeem`, which accepts PCLP-XWIN, unfarms the LP, converts the LP back to BNB and XWIN, converts all XWIN back to BNB and returns it to the user; (4) through the 76,000 BNB subscription, xWIN marked **76,000 × 0.20 = 15,200 XWIN** entitlement for the referral address; (5) the hacker repeated steps 1–3 **20 times** for a total of **304,000 XWIN**; (6) sent the 304,000 XWIN to the PCS v2 pool, swapping for **~903 BNB**; (7) repeated the whole attack with the same logic, getting another **~104 BNB**.

**Another potential exploitation:** the per-block reward system (item 2) had also marked the hacker contract `0x67d3…` as entitled to another **45,000 XWIN** based on the amount subscribed — but since that cannot be collected within a single block, it was not withdrawn.

### Immediate solution

xWIN terminated (1) the referral fee system, (2) the rewards fee system and (3) the manager rewards fee system. Rewards accumulated before the attack in the referral address remain withdrawable via the UI. The team engaged a third-party security firm to review this area of the code and is disconnecting the discontinued PCS v1-linked vault from the protocol. Compensation plan: to be decided.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-06-xWin_exp` reproduces the attack on a BSC fork at block **8,589,725**:

- The harness flash-borrows **76,000 BNB** from xWin's `Bank` `0x0cEA0832e9cdBb5D476040D58Ea07ecfbeBB7672` (fee 8 bps = 60.8 BNB), subscribes to the PCLP-XWIN vault so that `xWinFarm._swapBNBToTokens()` executes with `minOut = 0`, gets the referral entitlement, redeems, repeats, and finally cashes out **303,998.83 XWIN** in the deep Pancake v2 XWIN/WBNB pair `0xD4A3Dcf47887636B19eD1b54AAb722Bd620e5fb4`.
- Net profit logged by the test: **+842.49 BNB**; live total per PeckShield: 303,998.86 xWin of rewards in the first transaction, 607,998 xWin across both transactions.
- Registry notes: `xWinDefi` / `xWinFarm` Solidity **v0.6.12** with optimizer on; attacker EOA `0xb63f0d8b9aa0c4e68d5630f54bfefc6cf2c2ad19`; attack tx `0xba0fa8c150b2408eec9bbbbfe63f9ca63e99f3ff53ac46ee08d691883ac05c1d`.
