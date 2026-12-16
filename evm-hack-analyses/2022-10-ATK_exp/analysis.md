# 2022-10 — ATK ("Journey of Awakening"): `getPrice()` divides the pair's ATK reserve by its BUSDT reserve, so a flash-swap that leaves 3 BUSDT in the pair inflates the price 43,000× and `claimReward()` pays 44.1M ATK — ~$127K

**Incident summary:** **ATK** ("Journey of Awakening", `0x9cB928Bf50ED220aC8f703bce35BE5ce7F56C99c`, Solidity v0.8.7, optimizer 200 runs) is a BSC fee-on-transfer / dividend token that exposes an on-chain "price" helper used by the protocol's reward/claim logic:

```solidity
function getPrice() public view returns(uint256){
    uint256 UDAmount   = balanceOf(_uniswapV2Pair);       // ATK held by the pair
    uint256 USDTAmount = USDT.balanceOf(_uniswapV2Pair);  // BUSDT held by the pair
    UDPrice = UDAmount.mul(10**18).div(USDTAmount);       // ATK_reserve * 1e18 / BUSDT_reserve
    return UDPrice;
}
```

This is a **raw spot-price read of the AMM reserves** — exactly the value an attacker can move at will inside one transaction. The reward/dividend contract (`0x96bF2E6CC029363B57Ffa5984b943f825D333614`, closed source, holding 83.27M ATK) consumes `getPrice()` / `getEqUSDT()` to size payouts. On **12 October 2022** (BSC block **22,102,838**, tx `0xb181e88e6b37ee9986f2a57aefb94779402fdb928654aa7c1dda5138b90d0e14`) the attacker (`0x3DF6cd58716d22855aFb3B828F82F10708AfbB4f`, contract `0xD7ba198ce82f4c46AD8F6148CCFDB41866750231`):
1. **flash-borrows** all but 3 BUSDT out of the ATK/BUSDT pair `0xd228fAee4f73a73fcC73B6d9a1BD25EE1D6ee611` via a PancakeSwap flash swap — the pair's BUSDT balance drops **131,002 → 3 BUSDT**;
2. with BUSDT ≈ 3, **`getPrice()` is inflated ~43,000×** (≈9.87 → ≈431,080), because it divides the ATK reserve by the now-tiny BUSDT reserve;
3. inside the flash-swap callback calls the victim's **`claimReward()`** (the PoC labels it `claimToken1()`) — the inflated price makes the protocol pay out **44,142,689.6 ATK** (plus a 413,837.7 ATK referral cut) instead of the few ATK a fair price would yield;
4. **repays** the flash loan (130,999.05 + 0.25% fee = 131,327.36 BUSDT) and walks off with **44.14M ATK**, bounded in realizable value by the pool's entire BUSDT side (~127–131K BUSDT).

`getEqUSDT()` (`UDPrice`/equivalent) and `setLpAddress` can overwrite the pair; the token also routes 1% burn / 2% NFT dividend / 3% operations / 1% energy pool on non-whitelisted transfers. **Loss: ~$127K — 44,142,689.6 ATK drained out of the reward/dividend contract; realizable value ≈ the pool's entire BUSDT side (~131K BUSDT).** Bug class: **spot-price oracle manipulation — `getPrice()` reads instantaneous pool balances; flash-loan drains one side mid-transaction**.

| Field | Value |
|---|---|
| Date | 12 October 2022 (block **22,102,838**) |
| Chain / block | BSC |
| Vulnerable contract | `ATK` token `0x9cB928Bf50ED220aC8f703bce35BE5ce7F56C99c` (v0.8.7, optimizer 200) — broken `getPrice()` oracle |
| Victim contract | Closed-source deposit/`claimReward` contract `0x96bF2E6CC029363B57Ffa5984b943f825D333614` (held 83.27M ATK) |
| Victim pool | ATK/BUSDT PancakePair `0xd228fAee4f73a73fcC73B6d9a1BD25EE1D6ee611` (pair v0.5.16) |
| Attacker | EOA `0x3DF6cd58716d22855aFb3B828F82F10708AfbB4f`; contract `0xD7ba198ce82f4c46AD8F6148CCFDB41866750231` |
| Attack tx | `0xb181e88e6b37ee9986f2a57aefb94779402fdb928654aa7c1dda5138b90d0e14` |
| Loss | **~$127K** — 44,142,689.6 ATK drained (≈ pool's ~131K BUSDT) |
| Bug class | Spot-price oracle manipulation — `getPrice()` reads instantaneous pool balances |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ATK_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ATK_exp" (rewrite)

`getPrice()` is `ATK_reserve * 1e18 / BUSDT_reserve` — a raw spot read of the AMM reserves that the reward/dividend contract (`0x96bF…3614`) consumes to size payouts; anyone who distorts the pool's ATK:BUSDT ratio during their own claim controls how much they are paid.

1. Flash-borrow all but **3 BUSDT** from the ATK/BUSDT pair with `pair.swap(swapamount, 0, …, data)` (token0 = BUSDT), driving the pair's BUSDT balance **131,002 → 3**.
2. `getPrice()` inflates **~43,000×** (≈9.87 → ≈431,080).
3. In the callback call the victim's `claimReward()`: it pays **44,142,689.6 ATK** (+ 413,837.7 ATK referral cut).
4. Repay **131,327.36 BUSDT** (130,999.05 + 0.25% fee) and keep **44.14M ATK**.

**Background.** ATK is a fee-on-transfer/dividend token: the constructor creates a Pancake pair against BUSDT (`_uniswapV2Pair`), `setLpAddress` can overwrite it, non-whitelisted transfers route 1% burn, 2% to NFT-dividend pools, 3% operations, 1% energy; `getPrice()`/`getEqUSDT()` expose the pool price. At the fork block: pair `0xd228fAee…e611`, pair ATK reserve 1,293,242.86, BUSDT reserve 131,002.05, honest `getPrice()` ≈ 9.87e18.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-ATK_exp` forks BSC at block **22,102,838**:

- Flash-swap leaves **3 BUSDT** in pair `0xd228…e611`; `getPrice()` → ≈431,080; victim `0x96bF…3614`'s `claimReward()` pays **44,142,689.6 ATK** (+413,837.7 referral); flash loan repaid with **131,327.36 BUSDT** (tx `0xb181e88e…0e14`).
- Registry notes: ATK token v0.8.7 optimizer 200 runs, pair v0.5.16; bug class "spot-price oracle manipulation — `getPrice()` reads instantaneous pool balances; flash-loan drains one side mid-transaction".
