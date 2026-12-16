# 2022-03 — OneRing Finance: the OShare share price is read live from AMM reserves, so a $80M flash loan in one block inflates it and drains $1.45M USDC

**Incident summary:** **OneRing Finance** is a Fantom stablecoin yield optimiser whose vault token is **OShare**. Its **`getSharePrice()`** reads the value of the vault's invested LP balances **live from the AMM pairs' reserves** (`balanceWithInvested` → `investedBalanceInUSD` → `getUSDBalanceFromUnderlyingBalance`) rather than using a manipulation-resistant oracle. On **21–22 March 2022** (21 March 18:44:10 UTC) an attacker took an **80,000,000 USDC flash loan** (Solidly-style flash loans) and used it to move the LP token price within a single block. Per Knownsec's trace: the attacker flash-borrowed **80,000,000 USDC** from the **USDC/MIM pair**, swapped **1 USDC → 1.001 miMATIC** to seed the pair, then called **`depositSafe(79,999,997 USDC)`** — this minted **41,965,509 OShare** to the attacker at the then-current share price of **1.062758591235248117** (≈1.06276 USD/OShare). The attacker added a tiny amount of liquidity (2 USDC + 0.326 miMATIC → 7.82e-7 spLP) and then **withdrew**: the share price computed by `getSharePrice` in `withdraw` was now **1.136563707735425848** — OShare's price had risen because the huge USDC deposit had inflated the measured balances — and the attacker's 41,965,509 OShare redeemed for **81,534,750 USDC**. After removing liquidity for 0.790 USDC + 0.862 miMATIC and swapping 1.501 miMATIC → 1.433 USDC, the attacker repaid the 80,000,000 USDC flash loan plus **80,080 USDC** fee, netting **1,534,750 − 80,080 = 1,454,670 USDC**. OneRing reports the loss as **1,454,672.244369 USDC (~$1.45M)**, and notes the protocol lost roughly **$2M in total** including swap and flash-loan fees. The attacker's contract `0x6A6d593ED7458B8213fa71F1adc4A9E5fD0B5A58` self-destructed at a set block to hide the calls; the attacker EOA `0x12EfeD3512EA7b76F79BcdE4a387216C7bcE905e` had its gas funded via the **Celer Network cBridge**. Funds were moved from Fantom back to Ethereum and into **Tornado Cash**. Only OShare was affected; RING and the liquidity pools were not.

| Field | Value |
|---|---|
| Date | 21 March 2022, 18:44:10 UTC (Knownsec "March 22 Beijing time"); registry fork block **34,041,499** |
| Chain / block | Fantom |
| Vulnerable contract | OneRing `Vault` — `0x4e332D616b5bA1eDFd87c899E534D996c336a2FC` (Fantom); `getSharePrice` / `depositSafe` / `withdraw`; the strategy `MasterChefBaseStrategy` `0xdbc07e219ba0cb5fddcd0fa0c5cc1eddfb77e082` prices LP balances from spot reserves |
| Flash source | USDC/MIM pair `0x...` (Solidly flash loan): 80,000,000 USDC; registry header also cites USDC/wAnyRING pair `0xbcab7d083Cf6a01e0DdA9ed7F8a02b47d125e682` |
| Attacker | EOA `0x12EfeD3512EA7b76F79BcdE4a387216C7bcE905e`; attack contract `0x6A6d593ED7458B8213fa71F1adc4A9E5fD0B5A58` (self-destructed) |
| Attack tx | `0xca8dd33850e29cf138c8382e17a19e77d7331b57c7a8451648788bbb26a70145` |
| Loss | **1,454,672.24 USDC (~$1.45M)** net to the attacker; protocol total loss ≈ **$2,000,000** including swap/flash fees |
| Bug class | Reentrancy + accounting flaw — `depositSafe(amount, asset, minOut)` mints vault shares on a flash-deposit, then `withdraw()` redeems them before the vault's oracle/rounding accounting catches up, letting a flash-borrowed deposit be withdrawn for more than deposited |

## Sources (analysis articles)

1. **Knownsec Blockchain Lab** — *OneRing Finance Flash Loan Attack Analysis*, 23 March 2022 — <https://medium.com/@Knownsec_Blockchain_Lab/knownsec-blockchain-lab-onering-finance-flash-loan-attack-analysis-3e51096fa886>
2. **OneRing Finance** — *OneRing Finance — After the Hack: A Recap and Solutions*, 22 March 2022 — <https://medium.com/oneringfinance/onering-finance-exploit-post-mortem-after-oshare-hack-602a529db99b>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Knownsec Blockchain Lab — "OneRing Finance Flash Loan Attack Analysis" (rewrite)

On March 22, 2022 (Beijing time), Knownsec Blockchain Lab detected that Fantom's ecological stablecoin revenue optimizer, **OneRing Finance**, was attacked by a flash loan and hackers stole **more than $1.45 million**. The problem point: OneRing Finance **directly uses the reserves in the transaction pair to calculate the price of OShare in real time**; the attacker increases the reserve amount through a swap operation, finally raising the price of OShare and extracting more funds.

**Basic information:** attack contract `0x6A6d593ED7458B8213fa71F1adc4A9E5fD0B5A58` (self-destroyed); attacker address `0x12EfeD3512EA7b76F79BcdE4a387216C7bcE905e`; attack tx `0xca8dd33850e29cf138c8382e17a19e77d7331b57c7a8451648788bbb26a70145`; vulnerability contract `0xc06826f52f29b34c5d8b2c61abf844cebcf78abf2`.

**Process:**
1. The attacker borrows **80,000,000 USDC** from the USDC/MIM transaction pair into the attack contract.
2. Swaps **1 USDC → 1.001 miMATIC**.
3. Calls **`depositSafe`** to deposit **79,999,997 USDC**.
4. The mint gives the attacker **41,965,509 OShare** (the attacker also has 2 USDC + 1.001 miMATIC).
5. The attacker adds 2 USDC + 0.326 miMATIC to gain 7.82e-7 spLP.
6. Converts **41,965,509 OShare** and withdraws — **81,534,750 USDC**.
7. Removes liquidity for 0.790 USDC + 0.862 miMATIC.
8. Converts **1.501 miMATIC → 1.433 USDC**.
9. Repaying the **80,000,000 USDC** flash loan plus **80,080 USDC** fee leaves a net **1,534,750 − 80,080 = 1,454,670 USDC**.

**Detail.** The attackers obtained the gas needed via the **Celer Network cBridge** before the attack. In step 2 the USDC/miMATIC exchange rate was about **1 : 1.001**; after the swaps in steps 3–4 the rate became about **1 : 0.163** — pointing to the deposit and price-calculation in `withdraw`. `depositSafe` calls `_deposit`, which calls `_doHardWorkAll` (a loop that converts all partially deposited USDC into other tokens) and finally mints OShare. The **OShare price computed by `getSharePrice` during `depositSafe` was 1,062,758,591,235,248,117** (in 1e18 terms ≈ 1.06276). `getSharePrice` calls `balanceWithInvested` → `investedBalanceInUSD` (in `MasterChefBaseStrategy` `0xdbc07e219ba0cb5fddcd0fa0c5cc1eddfb77e082`) → `getUSDBalanceFromUnderlyingBalance`, which uses the **number of the two tokens** for its calculation — and because the attacker had deposited a huge amount of USDC (from the flash loan), `_amount` became much larger, and `_sharePrice` grew accordingly. In step 6, `withdraw` calls the same `getSharePrice`, now **1,136,563,707,735,425,848** — the price of OShare did become larger — and `_withdraw` computes `_realWithdraw = _toWithdraw * 10**decimals / 10**decimals` from `balanceWithInvested`. Therefore:

`USDC↑ → _amount↑ → getUSDBalanceFromUnderlyingBalance↑ → investedBalanceInUSD↑ → balanceWithInvested↑ → _sharePrice↑ → _toWithdraw↑ → _realWithdraw↑`

---

## 2. OneRing Finance — "OneRing Finance — After the Hack: A Recap and Solutions" (rewrite)

On **March 21st 2022 at 06:44:10 PM UTC**, an unknown hacker managed to steal **1,454,672.244369 USDC ($1,454,672.24)** via a flashloant attack. The hacker set up a specific contract to perform the exploit; it was configured to **self-destruct at a specific block**, making it almost impossible to track which functions from OneRing's contracts were called. Fifteen minutes later the attacker deployed the contract used to drain funds; it has self-destructed, but OneRing was already working with node providers to get the block where it was deployed, hoping to find the bytecode and decompile it.

The hack was made possible due to a **flashloan-assisted price manipulation of the LP tokens**, which led to a larger number of OShare tokens being moved from the protocol. Right after contract deployment the hacker **borrowed $80,000,000 USDC using Solidly flashloans** to increase the price of the underlying LP tokens in the span of a block, changing OShare's price and driving a large amount of OShare tokens out of the protocol — a loss of **$1,454,672.24 USDC**. From swap fees and flashloan fees (on the $80M) another **$500k** was lost; the protocol lost ≈**$2,000,000** in total. When funds were stolen they were moved from Fantom back to Ethereum and again into **Tornado Cash**. The RING coin was not compromised, nor were the liquidity pools — only the OShare tokens were affected.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-OneRing_exp` reproduces the exploit on a Fantom fork at block **34,041,499**:

- The PoC flash-borrows USDC (the header cites the USDC/wAnyRING pair `0xbcab7d083Cf6a01e0DdA9ed7F8a02b47d125e682` as the flash source; Knownsec's live trace uses the USDC/MIM pair with **80,000,000 USDC**), deposits via `depositSafe`, and withdraws as the live-price-based `getSharePrice` moves; it extracts **1,526,751,528,201 = ~1.526M USDC** in the replay (live: 1,454,672.24 USDC).
- Live reference tx: `0xca8dd33850e29cf138c8382e17a19e77d7331b57c7a8451648788bbb26a70145`; attack contract `0x6A6d593ED7458B8213fa71F1adc4A9E5fD0B5A58`; attacker `0x12EfeD3512EA7b76F79BcdE4a387216C7bcE905e`; share price during deposit `1062758591235248117` → during withdraw `1136563707735425848`.
- Registry notes: vault `0x4e332D616b5bA1eDFd87c899E534D996c336a2FC`; strategy `0xdbc07e219ba0cb5fddcd0fa0c5cc1eddfb77e082`.
