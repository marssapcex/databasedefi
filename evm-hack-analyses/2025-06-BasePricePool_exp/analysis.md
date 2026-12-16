# 2025-06 — BasePricePool (BSC): `withdrawGOUT` prices GOUT from `amountIn × GOUT_held / circulatingQCD` — a synthetic denominator from **manipulable balances** (`totalSupply − dead − pairETH − pairUSDT`) — decoupling payout rate from the AMM: flash-buy QCD cheap, redeem at inflated internal rate: 800.97 USDT

**Incident summary:** BasePricePool (`0x53FEF7d598A2db0920b2a9FdF27e5C401DC9fF85`, BSC, `v0.8.26`, optimizer disabled) is a small redemption contract holding GOUT (`0xF86AF2FBcf6A0479B21b1d3a4Af3893F63207FE7`) that lets any user redeem the designated "coin" QCD via `withdrawGOUT(amount)`: it pulls QCD via `transferFrom` measuring the actual received delta `_amount` (fee-on-transfer), computes `outGout = getWithdrawOut(_amount)`, transfers GOUT, sends the QCD to `0xdead`, and swaps any BNB to GOUT. **The flaw in `getWithdrawOut`:** it uses a synthetic on-chain "circulating supply of QCD" denominator instead of the live AMM price: `total = coinERC20.totalSupply() − coinERC20.balanceOf(0xdead) − coinERC20.balanceOf(pairETH) − coinERC20.balanceOf(pairUSDT); return amountIn.mul(IERC20(GOUT).balanceOf(address(this))).div(total);`. Since `outGout = amountIn × GOUT_held / circulatingQCD` is set by manipulable on-chain token/pair balances and decoupled from the market, an attacker can re-price QCD (or push it around) so the redemption pays more GOUT than the QCD cost (oracle price-manipulation / spot-price / price-calculation / flash-loan).

Attack (BSC, block **51,713,981**, **2025-06-19**, tx `0x21cbcc96cd7e31bcb5a724c7ae2ad886c0782d73f83dcbf49cf64f2c2eee4a51`; attacker EOA `0xd9A34aF0b97f13871287C317ea0e1E8C00be0630`, contract `0x99e9Ee61cAC90715FdEDbB07D8786535964BF47b`):
1. acquires QCD (1,900 USDT worth) and manipulates the balances that feed `getWithdrawOut`;
2. calls `withdrawGOUT` to redeem the QCD at the inflated internal GOUT rate;
3. sells the GOUT; in the reproduced fork run the attacker starts with 299.91 USDT and ends with 1,100.88 USDT — net **+800.97 USDT (~$802.57)**.

**Loss: ~$802.57 (800.97 USDT).** Bug class: **`withdrawGOUT` prices the GOUT payout from manipulable on-chain token/pair balances, decoupled from the AMM price**.

| Field | Value |
|---|---|
| Date | 2025-06-19 (block **51,713,981**) |
| Chain / block | BSC |
| Vulnerable contract | BasePricePool `0x53FEF7d598A2db0920b2a9FdF27e5C401DC9fF85` (v0.8.26) |
| Token | GOUT `0xF86AF2FBcf6A0479B21b1d3a4Af3893F63207FE7` |
| Attacker | EOA `0xd9A34aF0…0630` / contract `0x99e9Ee61…F47b` |
| Attack tx | `0x21cbcc96cd7e31bcb5a724c7ae2ad886c0782d73f83dcbf49cf64f2c2eee4a51` |
| Loss | **+800.97 USDT (~$802.57)** |
| Bug class | Manipulable redemption price |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BasePricePool_exp/BasePricePool_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BasePricePool_exp" (rewrite)

Manipulate QCD circulating denominator → `withdrawGOUT` pays inflated GOUT → sell → 800.97 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BasePricePool_exp` forks BSC at block **51,713,981**:

- PoC: 299.91 → 1,100.88 USDT; **+800.97 USDT** (tx `0x21cbcc96…4a51`).
- Registry notes: classes `vuln/oracle/price-manipulation · vuln/oracle/spot-price · vuln/logic/price-calculation · vuln/defi/flash-loan-attack`.
