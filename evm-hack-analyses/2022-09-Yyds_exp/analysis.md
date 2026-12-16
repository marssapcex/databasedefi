# 2022-09 — YYDS: `consumptionReturnPool` prices the USDT cash-back payout with the live YYDS/USDT pair balances, so flash-borrowing almost all the USDT makes the price 1,186,471× too low and pays out 844.56 YYDS for a 0.51 USDT entitlement — 397,942 USDT drained

**Incident summary:** **`consumptionReturnPool`** (`0x970A76aEa6a0D531096b566340C0de9B027dd39D`, Solidity v0.6.12+commit.27d51765, optimizer 200) is the "consume-and-earn" cash-back back-end for the **YYDS** token (`0xB19463ad610ea472a886d77a8ca4b983E4fAf245`). Consumers (`withdrawReturnAmountByConsumer`), merchants (`withdrawReturnAmountByMerchant`) and referrers (`withdrawReturnAmountByReferral`) accrue USDT-denominated return amounts; at withdrawal the pool converts USDT→YYDS using **`getPriceOfUSDT()`**, which reads the **instantaneous token balances of the YYDS/USDT PancakeSwap pair** `0xd5cA448b06F8eb5acC6921502e33912FA3D63b12`:

```solidity
function getPriceOfUSDT() public view returns (uint256 price){
    uint256 balancePath1 = IERC20(usdtAddress()).balanceOf(pair());   // USDT in pair (18 dec)
    uint256 balancePath2 = IERC20(yydsAddress()).balanceOf(pair());   // YYDS in pair (18 dec)
    price = (balancePath1/10**18*10**18) / (balancePath2/10**18);
}
```

The payout is `yydsAmount = totalReturnAmount * 1e18 / priceOfUSDT`. Because the price comes straight from the pair's live reserves, it is manipulable inside a single transaction:
1. take a **flash swap** from the YYDS/USDT pair, borrowing **1,186,470.12 USDT** — almost the whole USDT reserve — leaving only **1 USDT** in the pair;
2. inside the swap callback, while the pair holds 1 USDT, `getPriceOfUSDT()` returns a price **1,186,471× too low**;
3. the attacker's *real* cash-back entitlement is a trivial **0.51 USDT**, but priced against the crushed oracle the contract mints them **844.56 YYDS** (worth ~$605 at fair price) instead of the ~0.00071 YYDS owed;
4. dump the 844.56 YYDS back into the pair to repay the flash swap and keep the surplus USDT — **net 397,942.08 USDT**.

Per the registry: attacker EOA `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD` (per SlowMist); helper `claim` router `0xe70cdd37667cdDF52CabF3EdabE377C58FaE99e9`; fork block **21,157,025**, pair state ≈ Sep 8, 2022 (reserve timestamp `1662651803`). **Loss: ~$397,942 (397,942.08 USDT drained from the YYDS/USDT pair).** Bug class: **spot-price (manipulable AMM-balance) oracle used to size token payouts** — mitigations: TWAP or Chainlink.

| Field | Value |
|---|---|
| Date | ~8 September 2022 (fork @ **21,157,025**, reserve ts `1662651803`) |
| Chain / block | BSC |
| Vulnerable contract | `consumptionReturnPool` `0x970A76aEa6a0D531096b566340C0de9B027dd39D` (v0.6.12+commit.27d51765, optimizer 200) — `getPriceOfUSDT()` reads live pair balances |
| Helper contract | `claim` router `0xe70cdd37667cdDF52CabF3EdabE377C58FaE99e9` |
| Victim pool | YYDS/USDT pair `0xd5cA448b06F8eb5acC6921502e33912FA3D63b12`; YYDS token `0xB19463ad610ea472a886d77a8ca4b983E4fAf245` |
| Attacker | EOA `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD` (per SlowMist) |
| Attack tx | Reproduced via BSC fork at block 21,157,025 |
| Loss | **~$397,942** (397,942.08 USDT) |
| Bug class | Spot-price (manipulable AMM-balance) oracle used to size payouts |

## Sources (analysis articles)

1. **SlowMist Hacked** — YYDS entry, 2022-09 — <https://hacked.slowmist.io/>
2. **DeFiHackLabs (SunWeb3Sec)** — *Yyds_exp* reproduction — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist Hacked — YYDS entry (rewrite)

SlowMist's incident log lists the YYDS exploit (BSC, September 2022): the `consumptionReturnPool` was drained of **~397,942 USDT** by manipulating the spot price of the YYDS/USDT pair; attacker EOA `0x047547A4fa4a67C1032d249B49EC1a79c0460BAD`.

---

## 2. DeFiHackLabs — "Yyds_exp" (rewrite)

`consumptionReturnPool` is a loyalty/cash-back contract that pays users their accrued "return amount" (denominated in USDT) **in YYDS tokens**. To convert USDT → YYDS it calls `getPriceOfUSDT()`, which reads the **instantaneous token balances of the YYDS/USDT PancakeSwap pair** and computes a USDT price; the payout is then `yydsAmount = totalReturnAmount * 1e18 / priceOfUSDT`. Because the price is read straight from the pair's live reserves, it is **manipulable inside a single transaction**:

1. Take a **flash swap** from the YYDS/USDT pair, borrowing **1,186,470.12 USDT** — almost the entire USDT reserve — leaving only **1 USDT** in the pair.
2. Inside the swap callback, while the pair holds only 1 USDT, `getPriceOfUSDT()` returns a price **1,186,471× too low**.
3. The attacker's *real* cash-back entitlement is a trivial **0.51 USDT**, but priced against the crushed oracle the contract mints them **844.56 YYDS** (worth ~$605 at fair price) instead of the ~0.00071 YYDS owed.
4. The 844.56 YYDS is dumped back into the pair to repay the flash swap, and the attacker keeps the surplus USDT.

Net profit: **397,942.08 USDT**, drained from the pool's honest USDT liquidity.

**Background.** `consumptionReturnPool` is the back-end of a "consume-and-earn" referral system around the YYDS token. Merchants record consumer spending; the pool then accrues daily cash-back to three classes of beneficiary — consumers (`withdrawReturnAmountByConsumer`), merchants (`withdrawReturnAmountByMerchant`) and referrers (`withdrawReturnAmountByReferral`). Each accrues a USDT-denominated "return amount" over time. When a beneficiary withdraws, the pool converts that USDT figure into YYDS at the *current* market price and `safeTransfer`s YYDS out of the pool. The price source is `getPriceOfUSDT()` (USDT-in-pair ÷ YYDS-in-pair, both 18-decimal).

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-Yyds_exp` forks BSC at block **21,157,025**:

- The PoC flash-swaps **1,186,470.12 USDT** out of pair `0xd5cA448b…3b12` (1 USDT left), calls the cash-back withdrawal from `0x970A76ae…dd39D` (via helper `0xe70cdd37…9e9`) to mint **844.56 YYDS** for a 0.51 USDT entitlement, sells them back into the pair and repays the flash swap: **397,942.08 USDT net**.
- Live: attacker `0x047547A4…0BAD` (SlowMist).
- Registry notes: victim v0.6.12+commit.27d51765, optimizer 200; bug class "spot-price (manipulable AMM-balance) oracle used to size token payouts".
