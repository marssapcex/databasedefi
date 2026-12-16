# 2022-12 — TiFi Finance: `LendingPool.getPriceWBNB()` reads the spot reserves of a WBNB/BUSD PancakePair only 0.64 WBNB / 186 BUSD deep — 5 WBNB dumped into it inflates BUSD collateral ~77× to ~108 BNB, letting the attacker borrow the pool's entire 5.2957e11 TIFI and sell it for 94.14 WBNB

**Incident summary:** **`LendingPool`** (`0x8A6F7834A9d60090668F5db33FEC353a7Fb4704B`, Solidity v0.8.17, optimizer 200 runs) values every user's collateral and debt with **`getPriceWBNB()`**, which for any non-WBNB token calls **`GetPrice.getTokenToBNBPrice(token)`** (`0x9D1FC5AD7AC6ff99e2cE4826678c6cc0a0c8F278`) — returning the **instantaneous reserve ratio** of the token's PancakeSwap pair against WBNB: a pure spot price, no TWAP, no staleness check, no manipulation guard. The BUSD price feed pool it read from, **`0x76Fc4931d9d3A2054aEe2D59633E49b759277d69`**, was tiny: about **0.64 WBNB / 186 BUSD**.

Attack (BSC, block **23,778,726**, 9 December 2022, tx `0x1c5272ce35338c57c6b9ea710a09766a17bbf14b61438940c3072ed49bfec402`; attacker EOA `0x59330dD17C24E1c9ed99113fD2733B147403ad33` per PeckShield; flash-swap from WBNB/BUSD pair `0x58F876857a02D6762E0101bb5C46A8c1ED44Dc16`), inside a single PancakeSwap flash-swap callback:
1. **deposits 500 BUSD** into the BUSD pool, receiving ~479 share-tokens of collateral;
2. **dumps 5 WBNB** into the thin WBNB/BUSD oracle pool, pushing the implied BUSD→BNB price from ~`0.00343` to ~`0.254` BNB/BUSD — a **~77× inflation**;
3. **borrows the *entire* TIFI balance** of the lending pool (≈ `5.2957e11` **TIFI** `0x17E65E6b9B166Fb8e7c59432F0db126711246BC0`) — the `isAccountHealthy()` check now valued the 500 BUSD collateral at ~**108 BNB** instead of its honest ~**1.46 BNB**;
4. **sells the borrowed TIFI for 94.14 WBNB**, repays the **7 WBNB** flash-swap, walks away with **87.14 WBNB**.

**Loss: ~87.14 WBNB (≈$24k at the time; SlowMist/PeckShield reported ~$722K total across the TiFi pools).** Bug class: **DEX spot-price oracle manipulation (collateral over-valuation in a money market)**.

| Field | Value |
|---|---|
| Date | Dec 9, 2022 (block **23,778,726**) |
| Chain / block | BSC |
| Vulnerable contract | `LendingPool` `0x8A6F7834A9d60090668F5db33FEC353a7Fb4704B` (v0.8.17, opt 200) |
| Faulty price source | `GetPrice` `0x9D1FC5AD7AC6ff99e2cE4826678c6cc0a0c8F278` |
| Manipulated oracle pool | WBNB/BUSD pair `0x76Fc4931d9d3A2054aEe2D59633E49b759277d69` (~0.64 WBNB / 186 BUSD) |
| Drained asset | TIFI `0x17E65E6b9B166Fb8e7c59432F0db126711246BC0` |
| Flash-swap pool | WBNB/BUSD pair `0x58F876857a02D6762E0101bb5C46A8c1ED44Dc16` |
| Attacker EOA | `0x59330dD17C24E1c9ed99113fD2733B147403ad33` |
| Attack tx | `0x1c5272ce35338c57c6b9ea710a09766a17bbf14b61438940c3072ed49bfec402` |
| Loss | **~87.14 WBNB (≈$24K; ~$722K total reported)** |
| Bug class | DEX spot-price oracle manipulation |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TIFI_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **PeckShield** — TiFi alert — <https://twitter.com/peckshield/status/1601492605535399936>

> The sections below are full English rewrites of these sources (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TIFI_exp" (rewrite)

`LendingPool.getPriceWBNB()` → `GetPrice.getTokenToBNBPrice(token)` returns the instantaneous PancakeSwap reserve ratio vs WBNB — no TWAP, no staleness, no guard. The WBNB/BUSD pool was ~0.64 WBNB / 186 BUSD deep.

1. Deposit 500 BUSD → ~479 share-tokens.
2. Dump 5 WBNB into the oracle pool → BUSD price ~0.00343 → ~0.254 BNB (**~77×**).
3. Borrow all **5.2957e11 TIFI** — the 500 BUSD collateral is now "worth" ~108 BNB vs honest ~1.46 BNB.
4. Sell TIFI for 94.14 WBNB; repay 7 WBNB; keep **87.14 WBNB**.

---

## 2. PeckShield — TiFi alert (rewrite)

PeckShield identified attacker EOA `0x59330dD1…ad33` and put the multi-pool TiFi total near $722K.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-TIFI_exp` forks BSC at block **23,778,726**:

- PoC: flash-swap 7 WBNB from `0x58F8…Dc16` → deposit 500 BUSD → dump 5 WBNB into `0x76Fc…7d69` (~77× BUSD price) → borrow 5.2957e11 TIFI → sell 94.14 WBNB → repay 7 → **+87.14 WBNB** (tx `0x1c5272ce…c402`).
- Registry notes: LendingPool v0.8.17 optimizer 200; bug class "DEX spot-price oracle manipulation (collateral over-valuation in a money market)".
