# 2021-08 — Wault Finance: `stake()` in `WUSDMaster` buys WEX at spot, so flash-loaned staking pumps WEX to drain `redeem()`

**Incident summary:** Wault Finance's stablecoin **WUSD** is minted by staking USDT in `WUSDMaster`: `stake()` accepts USDT, mints WUSD 1:1, and **swaps a portion of the received USDT (10%, per `wexPermille`) into WEX** through the Wault USDT/WEX AMM pool. `redeem()` returns 90% USDT and 10% WEX from the contract's WEX balance, pro-rata by WEX spot price. On **4 August 2021 at 01:49:05 UTC** an attacker: (1) flash-borrowed ~16.83M WUSD from the WSwap WUSD/USDT pool and redeemed it in `WUSDMaster` for ~15.03M USDT and ~106.5M WEX (WEX at ~0.015 USDT); (2) flash-borrowed 40M USDT from PancakeSwap WBNB/USDT; (3) swapped 23M USDT into ~517.9M WEX, pushing WEX to ~0.044; (4) called `stake()` **68 times with 250k USDT each** (total 17M USDT) — each stake forced `WUSDMaster` to swap 10% of the USDT into WEX in the already-skewed pool, pushing WEX to ~0.14 — receiving WUSD 1:1, then repaying the 16.88M WUSD flash loan from the new WUSD; (5) swapped ~624M WEX into ~25.93M USDT, repaid the 40M USDT flash loan, and kept ~110k WUSD + ~840k USDT, converted to **370.19 ETH** and bridged to Ethereum via AnySwap. Wault said the attacker gained **~$816k** from `WUSDMaster` and that the 90% USDT collateral and treasury were untouched (other reports put the extractable value around $888k–$1.06M). WEX fell from ~$0.012 to ~$0.006. The registry PoC reproduces the cycle at block 9,728,755 for **117,670 BUSD** equivalent. Wault's fixes: 1-block mint and redeem timelocks, move the 0.2% fee to minting, and **sell WEX on redeem** as well as buying on mint.

| Field | Value |
|---|---|
| Date | 4 August 2021, 01:49:05 UTC |
| Chain / block | BNB Chain (BSC); registry PoC forks at **9,728,755** |
| Vulnerable contract | `WUSDMaster` — `0xa79Fe386B88FBee6e492EEb76Ec48517d1eC759a` (Solidity v0.8.6, optimizer off); `redeem()` at `WUSDMaster.sol:716–726`, WEX pro-rata formula at line 719; also `stake()` at lines 700–715 |
| Tokens | WUSD `0x3fF997eAeA488A082fb7Efc8e6B9951990D0c3aB`; WEX (`WaultSwapToken`) `0xa9c41A46a6B3531d28d5c32F6633dd2fF05dFB90` (v0.6.12) |
| Pools used | WUSD/BUSD pair `0x6102D8A7C963F78D46a35a6218B0DB4845d1612F` (flash + cash-out); PancakeSwap WBNB/USDT `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE` (inner flash); WEX/USDT `0x50e8D9Aa83eBDe9608074eC1faaDfD2E792D9B81` (price manipulation target); WaultSwapRouter `0xD48745E39BbED146eEC15b79cBF964884F9877c2` |
| Attacker EOA | `0x886358f9296de461d12e791bc9ef6f5a03410c64` |
| Attacker contract | `0x50AFA9383EA476BDF626d6FbA62AFd0b01C8fEa1` (Inspex: `0x50AFA9383EA476BDF626d6FbA62AFd0b01C8fEa1`) |
| Attack tx | `0x31262f15a5b82999bf8d9d0f7e58dcb1656108e6031a2797b612216a95e1670e` |
| Loss | ~$816k per Wault (attacker's profit from `WUSDMaster`); ~$888k–$1.06M per other estimates; ~370.19 ETH withdrawn per Inspex; registry PoC: **117,670 BUSD**-equivalent captured from the vault's WEX reserve |
| Bug class | Price manipulation of an internal accounting oracle (spot-price-based mint/redeem) funded by flash loans |

## Sources (analysis articles)

1. **Inspex** — *Wault Finance Incident Analysis: $WEX Price Manipulation Using WUSDMaster Contract*, 4 August 2021 — <https://inspexco.medium.com/wault-finance-incident-analysis-wex-price-manipulation-using-wusdmaster-contract-c344be3ed376>
2. **Wault.Finance team** — *WUSD Incident Recap and Solution*, 6 August 2021 — <https://waultfinance.medium.com/wusd-incident-recap-and-solution-1751a042e170>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Inspex — "Wault Finance Incident Analysis: $WEX Price Manipulation Using WUSDMaster Contract" (rewrite)

Starting from **Aug 04, 2021, 01:49:05 AM UTC**, an attack was done using Wault Finance's **$WUSD pegging mechanism**.

### Related addresses

Attacker's wallet `0x886358f9296de461d12e791bc9ef6f5a03410c64`; attacker's contract `0x50AFA9383EA476BDF626d6FbA62AFd0b01C8fEa1`; Wault WUSD-BUSD LP `0x6102D8A7C963F78D46a35a6218B0DB4845d1612F`; Wault USDT-WEX LP `0x50e8D9Aa83eBDe9608074eC1faaDfD2E792D9B81`; Wault WUSDMaster `0xa79Fe386B88FBee6e492EEb76Ec48517d1eC759a`; PancakeSwap USDT-WBNB LP `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`.

### Attack steps

The attack transaction is `0x31262f15a5b82999bf8d9d0f7e58dcb1656108e6031a2797b612216a95e1670e`:

1. The attacker flash-loaned **$WUSD** from WSwap's WUSD-USDT pool and redeemed it for **$USDT** and **$WEX**.
2. The attacker flash-loaned **$USDT** from PancakeSwap's WBNB-USDT pool to prepare for the attack.
3. The attacker swapped part of the flash-loaned $USDT to **$WEX** before the price was pumped in the next steps.
4. The attacker staked the flash-loaned $USDT to the `WUSDMaster` contract. **10% of the staked $USDT was swapped to $WEX** (raising the $WEX price), and the attacker gained $WUSD at a 1:1 rate.
5. Because there was a limit on the staking amount, the attacker repeated step 4 to increase the $WEX price at almost no cost.
6. With the manipulated rate, the attacker gained profit in $USDT by swapping the $WEX from steps 1 and 3 back to $USDT.
7. The attacker returned the $WUSD and $USDT flash loans.
8. The attacker swapped the remaining $WUSD and the $USDT profit to $ETH.

### Code analysis

Minting $WUSD is done with `stake()` in `WUSDMaster`. The function accepts $USDT at line 700, mints $WUSD at a 1:1 rate at line 715, and swaps a portion of the received $USDT to $WEX using the ratio in `wexPermille` (lines 708–714). With this logic, **each staking of $USDT to mint $WUSD causes the price of $WEX in the Wault USDT-WEX pool to increase**. After `stake()`, the $WUSD can be swapped back to $USDT via the WUSD-USDT pool at nearly 1:1 in the WSwap AMM. So `WUSDMaster` can be used to pump the $WEX price at almost no cost.

**Conclusion:** the attacker gained **370.19 ETH** in total after repaying the flash loans.

---

## 2. Wault.Finance team — "WUSD Incident Recap and Solution" (rewrite)

On **August 4th, 2021, at 1:49:05 AM UTC**, an attack took place on WUSD's pegging mechanism. Upon learning of it, the Wault team turned off WUSD minting on the UI and worked with three audit firms to determine the nature and scope of the vulnerability, confirming no more funds were at risk.

The result: the attacker gained **~$816k from the WUSDMaster contract**. The **90% USDT collateral** for WUSD was not affected, nor was the Treasury — by design these two portions were isolated and safe under all conditions. All other Wault pools and products were unaffected. Over the following day, the team developed and simulated a fix with auditors. "Even though we commissioned two audits before launching this code, unfortunately, no one foresaw this type of attack. Luckily, this problem occurred early on, giving us the chance to fix it before WUSD's circulating supply increased further."

### The solution

- **Mint Timelock (1 block):** When someone mints WUSD, they only receive it one block later — preventing flash-loan attacks.
- **Redeem Timelock (1 block):** Same for redemption.
- **Minting Fee:** Move the 0.2% transaction fee from redemption into a 0.2% minting fee, to mitigate arbitrage.
- **Sell WEX On Redeem:** Just as the protocol buys WEX on mint, it will **sell WEX on redemption** — preventing price manipulation.

### Compensation

The team points out that **no funds were stolen nor incorrectly minted**: the attacker profited by manipulating the WEX price a modest amount; some users then panic-sold and panic-redeemed WUSD, causing the bulk of the WEX price drop. WUSD redemptions returned less than $1 because there was insufficient WEX in the contract, but WUSD never dropped below 0.91 — the collateral model held. Stability mechanisms at work: (1) Treasury buyback and burn of **$141k** of WEX; (2) WSwap emissions directed to the WUSD treasury; (3) increased share of WSwap trading fees to the Treasury; (4) WUSD staking support via emissions to the WUSD-BUSD pair. A **big buyback & burn of half a million dollars** of WEX from the dev fund and trading fees was planned, plus a **bug bounty program with Immunefi (up to $100k)** and continued audits.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-08-WaultFinance_exp` replays the cycle on a BSC fork at block **9,728,755**:

- The harness flash-borrows from the WUSD/BUSD pair `0x6102D8A7C963F78D46a35a6218B0DB4845d1612F` (and an inner flash from the PancakeSwap WBNB/USDT pair `0x16b9a82891338f9bA80E2D6970FddA79D1eb0daE`), calls `WUSDMaster.redeem()`/`stake()` in a loop so that the forced 10% USDT→WEX swap in the WEX/USDT pair `0x50e8D9Aa83eBDe9608074eC1faaDfD2E792D9B81` repriced WEX upward, and cashes out.
- Registry outcome figures (fork): **117,670 BUSD** captured — the vault's WEX reserve; original tx `0x31262f15…670e`; live loss cited around ~$816k–$1.06M.
- Registry notes: `WUSDMaster` Solidity v0.8.6 (optimizer off, 200 runs); WEX v0.6.12; router `0xD48745E39BbED146eEC15b79cBF964884F9877c2`; attacker EOA `0x886358f9296de461d12e791bc9ef6f5a03410c64`, contract `0x50AFA9383EA476BDF626d6FbA62AFd0b01C8fEa1`.
