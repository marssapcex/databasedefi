# 2023-04 — Hundred Finance #2: an effectively empty hWBTC market (totalSupply ≈ 2 wei) gets a 500 WBTC direct donation — `exchangeRate = cash/totalSupply` explodes to 2.501e28, so one hWBTC share as collateral borrows out the entire cash of every victim market; ~$7.4M on Optimism

**Incident summary:** **Hundred Finance** is a Compound-v2 fork: each `CToken` market prices its share token with **`exchangeRate = (cash + borrows − reserves) / totalSupply`**, where `cash` is the raw `token.balanceOf(market)` (`getCashPrior()`). The **hWBTC collateral market** `0x35594E4992DFefcB0C20EC487d7af22a30bDec60` had been left **effectively empty** (negligible `totalSupply`) — the precondition for a donation-inflation attack. `Unitroller` (Comptroller proxy) `0x5a5755E1916F547D04eF43176d4cbe0de4503d5d`; victim markets hETH, hSNX, hUSDC, hDAI, hUSDT, hSUSD, hFRAX (all Compound v2 fork, Solidity v0.5.16).

Attack (Optimism, fork block **90,760,765**, 15 April 2023, tx `0x6e9ebcdebbabda04fa9f2e3bc21ea8b2e4fb4bf4f4670cb8483e2f0b2604f451`; attacker EOA `0x155DA45D374A286d383839b1eF27567A15E67528` `HundredFinanceExploiter`; 500 WBTC Aave V3 flash loan), looped once per market:
1. **mints** a tiny amount of hWBTC and **redeems all but 2 wei**, leaving `totalSupply ≈ 2` and `cash ≈ 378` wei WBTC;
2. **donates ~500 WBTC** by a direct `WBTC.transfer(hWBTC, …)` — `exchangeRate` explodes from `0.5` to **`2.501e28`**, making each of the 2 hWBTC shares "worth" ~25,015 WBTC;
3. with **1 hWBTC share as collateral** (valued at the inflated rate), **`borrow()`s the entire cash of a victim market** (`getCash() − 1`) to the attacker;
4. **`redeemUnderlying`s** the ~500 WBTC donation back out — rounding means redeeming 500 WBTC burns only **1 share**, so the donation is fully recovered and 1 share is left for liquidation;
5. **self-liquidates** the leftover dust position so the helper closes cleanly and the flash loan is repaid.

**Loss: ~$7.4M across all Hundred Finance Optimism markets — PoC ends with 1,021.9 ETH + 1,233,516 USDC + 20,000 SNX + 865,142 sUSD + 1,113,430 USDT + 842,788 DAI.** Bug class: **ERC-4626-style first-depositor / exchange-rate inflation on an empty market + donation-manipulable `exchangeRate`**.

| Field | Value |
|---|---|
| Date | April 15, 2023 (fork block **90,760,765**) |
| Chain / block | Optimism |
| Vulnerable contract | Hundred `CToken` hWBTC `0x35594E4992DFefcB0C20EC487d7af22a30bDec60` (v0.5.16) |
| Root contract | `Unitroller` `0x5a5755E1916F547D04eF43176d4cbe0de4503d5d` |
| Victim markets | hETH `0x1A61A72F…`, hSNX `0x371cb768…`, hUSDC `0x10E08556…`, hDAI `0x0145BE46…`, hUSDT `0xb994B84b…`, hSUSD `0x76E47710…`, hFRAX `0xd97a2591…` |
| Attacker EOA | `0x155DA45D374A286d383839b1eF27567A15E67528` |
| Attack tx | `0x6e9ebcdebbabda04fa9f2e3bc21ea8b2e4fb4bf4f4670cb8483e2f0b2604f451` |
| Loss | **~$7.4M** |
| Bug class | Empty-market exchange-rate inflation via WBTC donation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *HundredFinance_2_exp* reproduction, 2023-04 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "HundredFinance_2_exp" (rewrite)

`exchangeRate = (cash + borrows − reserves)/totalSupply`; cash is the raw balance. With hWBTC `totalSupply ≈ 2 wei`, a 500 WBTC direct transfer raises the rate to **2.501e28** — one share counts as ~25,015 WBTC collateral, enough to `borrow()` each victim market's full cash. `redeemUnderlying` recovers the donation burning 1 share (rounding), and the leftover dust is self-liquidated. Flash loan 500 WBTC (Aave V3); net output 1,021.9 ETH + 1,233,516 USDC + 20,000 SNX + 865,142 sUSD + 1,113,430 USDT + 842,788 DAI.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-04-HundredFinance_2_exp` forks Optimism at block **90,760,765**:

- PoC: Aave V3 500 WBTC → hWBTC supply/redeem to 2 wei → donate 500 WBTC → rate 2.501e28 → borrow every market → `redeemUnderlying` → **~$7.4M** (tx `0x6e9ebcde…f451`).
- Registry notes: CToken v0.5.16 opt 1; classes `vuln/oracle/price-manipulation · vuln/arithmetic/rounding · vuln/reentrancy/cross-contract`.
