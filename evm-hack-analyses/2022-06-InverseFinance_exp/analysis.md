# 2022-06 — Inverse Finance (2nd): a 27,000 WBTC flash loan skews the Curve tricrypto pool, the balance-based yvCurve-3Crypto oracle doubles, and DOLA borrows against inflated collateral

**Incident summary:** **Inverse Finance**'s Frontier money market lost **$5.83 million in DOLA** (the attacker kept about **$1.2M**) to an **oracle-manipulation attack on 16 June 2022**. Frontier priced the **`yvCurve-3Crypto`** LP token (`YVCrv3CryptoFeed` `0xE8b3bC58774857732C6C1147BFc9B9e5Fb6F427C`) using **Chainlink prices for each underlying asset multiplied by the live token balances in Curve's `tricrypto` pool** (`0xD51a44d3FaE010294C616388b506AcdA1bfAAE46`) — balances that can be moved inside one transaction. The attacker:
1. **flash-borrowed ~27,000 WBTC (~$579M) from Aave**;
2. deposited **225 WBTC** into crv3crypto (minted 5,375 crv3crypto), deposited those into **yvCurve-3Crypto** (4,906 yvCurve-3Crypto), and posted **4,906 yvCurve-3Crypto as collateral on Frontier**;
3. **swapped the remaining 26,775 WBTC for 75,403,376 USDT** in the same tricrypto pool — the skewed pool balances lifted the oracle's LP-token price from about **979 → 2,831** (BlockSec);
4. **borrowed 10,133,949 DOLA** against the now-overvalued collateral (`anYvCrv3Crypto` market `0x1429a930ec3bcf5Aa32EF298ccc5aB09836EF587`, `anDola` borrow market `0x7Fcb7DAC61eE35b3D4a51117A7c58D53f0a8a670`, Comptroller `0x4dCf7407AE5C07f8681e1659f626E114A7667339`);
5. **swapped back** 75,403,376 USDT → 26,626.49 WBTC; swapped 10,133,949 DOLA → 9,881,355 3Crv → redeemed 10,099,976 USDT; swapped 10,000,000 USDT → 451 WBTC; repaid the Aave flash loan, keeping **~99,976 USDT + 53.2 WBTC (~$1.26M)** — swaps moved via **Tornado Cash**.

HackenProof summarises: **"an LP token's price must not depend on pool balances that can change in the same transaction. Chainlink feeds didn't help, because the weak point was the balance-based LP formula, not the asset prices."** BlockSec's account matches (oracle from 979 → 2,831; borrow 10,133,949 DOLA; profit 99,976 USDT + 53.2 WBTC). It was **Inverse's second oracle incident in about ten weeks** — an INV price manipulation on **2 April 2022** cost ~$15M (the "2022-04-Inverse" event). PeckShield briefly suggested the malicious tx may have been **sniped by a front-running bot** before the exploiter, but others disagreed since the address was funded and funds laundered through Tornado Cash quickly. Attack tx `0x600373f67521324c8068cfd025f121a0843d57ec813411661b07edc5ff781842`; attacker EOA `0xeA6ed0Fe6b818eC93C30B53Ec84bbe4Fd52F2D7c`, contract `0x33C1c4cF7Bd0d75E0E70f0d2b81B0F4B80B9f1E1`. Registry PoC (`2022-06-InverseFinance_exp`, fork block **14,972,418**) reproduces the mechanism: ~**$1.26M to Inverse**, ≈**53.24 WBTC profit** to the attacker in the fork.

| Field | Value |
|---|---|
| Date | 16 June 2022 (fork block **14,972,418**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `YVCrv3CryptoFeed` oracle `0xE8b3bC58774857732C6C1147BFc9B9e5Fb6F427C` (prices LP from live Curve balances) |
| Victim markets | `anYvCrv3Crypto` Frontier CErc20 `0x1429a930ec3bcf5Aa32EF298ccc5aB09836EF587`; DOLA borrow market `anDola` `0x7Fcb7DAC61eE35b3D4a51117A7c58D53f0a8a670`; Comptroller `0x4dCf7407AE5C07f8681e1659f626E114A7667339` |
| Manipulated pool | Curve `tricrypto2` `0xD51a44d3FaE010294C616388b506AcdA1bfAAE46` |
| Attacker | EOA `0xeA6ed0Fe6b818eC93C30B53Ec84bbe4Fd52F2D7c`; contract `0x33C1c4cF7Bd0d75E0E70f0d2b81B0F4B80B9f1E1` |
| Attack tx | `0x600373f67521324c8068cfd025f121a0843d57ec813411661b07edc5ff781842`; `0x958236…` (exploit), `0x3d2f86…` (100k USDT withdraw), `0x9959f8…` (53 WBTC withdraw) |
| Loss | **~$1.26M** to Inverse (**$5.83M in DOLA** lost from Frontier; attacker net **53.2 WBTC + ~99,976 USDT** ≈ **$1.2M**) |
| Bug class | Price-oracle manipulation — using spot ERC-20 balances of an AMM pool as the basis for a lending collateral price |

## Sources (analysis articles)

1. **BlockSec** — *Our Take on the Inverse Finance Security Incident: Price Manipulation Attack*, 20 June 2022 — <https://blocksecteam.medium.com/price-oracle-manipulation-attack-on-inverse-finance-a5544218ea91>
2. **Rekt** — *Inverse Finance — REKT 2*, 16 June 2022 — <https://rekt.news/inverse-rekt2>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. BlockSec — "Price Manipulation Attack on Inverse Finance" (rewrite)

Inverse Finance — the attacker **borrowed 27,000 WBTC from Aave with a flashloan** first. After that, **225 of them were deposited into Curve** and **5,375 crv3crypto** were minted. The attacker deposited the 5,375 crv3crypto into **yvCurve-3Crypto** and got **4,906 Yearn cTokens**, which were used as the **collateral in Inverse Finance**. The left **26,775 WBTC** was used to **manipulate the price of the collateral**: the attacker swapped 26,775 WBTC and got **75,403,376 USDT** back. The swap **lifted the price of the oracle from 979 to 2,831**.

Specifically, function `getHypotheticalAccountLiquidityInternal` is used to check whether the borrow behavior is safe; the price of the collateral is obtained with `getUnderlyingPrice`, which invokes `latestAnswer` to get the result. In this case the attacker could borrow a large amount of (**10,133,949**) **DOLA**, whose value is much more than the deposited collateral.

Finally, the attacker swapped the 75,403,376 USDT back to **26,626.49 WBTC**, swapped the borrowed 10,133,949 DOLA to **9,881,355 3Crv**, which was further removed from the liquidity pool to get **10,099,976 USDT**. Then 10,000,000 of the 10,099,976 USDT was swapped to WBTC again and used to **repay the flashloan**. The attacker earns **99,976 USDT and 53.2 WBTC** from this attack.

---

## 2. Rekt — "Inverse Finance — REKT 2" (rewrite)

By using the **flash-loaned WBTC to make large swaps through the underlying pool**, the balance of assets was manipulated before and after borrowing, allowing the exploiter to withdraw an inflated amount of DOLA.

1. Flashloan **27,000 WBTC via AAVE**;
2. Deposit **225 WBTC** to crv3crypto, minting **5,375 crv3crypto**;
3. Deposit 5,375 crv3crypto to yvCurve-3Crypto, minting **4,906 yvCurve-3Crypto**;
4. Deposit 4,906 yvCurve-3Crypto to Inverse Finance as collateral;
5. Swap **26,775 WBTC → 75,403,376 USDT** to manipulate the collateral price;
6. **Borrow 10,133,949 DOLA**, which is extremely more than normal;
7. Reverse swap 75,403,376 USDT → **26,626 WBTC**;
8. Swap 10,133,949 DOLA → **9,881,355 3Crv**;
9. Remove 9,881,355 3Crv to get **10,099,976 USDT**;
10. Swap 10,000,000 USDT → **451 WBTC**;
11. Repay flashloan.

**Exploit tx:** `0x958236…`. **Withdrawing 100k USDT from the contract:** `0x3d2f86…`. **Withdrawing 53 WBTC ($1.1M) from the contract:** `0x9959f8…`. PeckShield further confused matters after the attack by suggesting that the malicious tx had in fact been executed by a **front-running bot** which had sniped the tx before the exploiter; others disagreed, as the address was funded, and then the loot laundered, via Tornado Cash so quickly. (HackenProof's later summary: the LP token's price must not depend on pool balances that can change inside one transaction; Chainlink feeds didn't help because the weak point was the balance-based LP formula, not the asset prices. Inverse's April 2, 2022 INV price-manipulation incident cost ~$15M.)

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-InverseFinance_exp` reproduces the attack on a mainnet fork at block **14,972,418**:

- A **27,000 WBTC** Aave flash loan, a **225 WBTC** deposit → 5,375 crv3crypto → 4,906 yvCurve-3Crypto posted as collateral, and the **26,775 WBTC → 75,403,376 USDT** swap that lifts `YVCrv3CryptoFeed` (`0xE8b3bC58…427C`) from **979 → 2,831**; **10,133,949 DOLA** borrowed from `anDola` (`0x7Fcb7DAC…a670`) against the overvalued `anYvCrv3Crypto` collateral — the PoC leaves the attacker with **53.24 WBTC (~$1.26M)** after repaying the flash loan.
- Live: attacker EOA `0xeA6ed0Fe6b818eC93C30B53Ec84bbe4Fd52F2D7c`, contract `0x33C1c4cF7Bd0d75E0E70f0d2b81B0F4B80B9f1E1`; tx `0x600373f6…1842`; ~**$1.2M** kept; swaps moved through Tornado Cash; Inverse's second oracle hack in ten weeks.
- Registry notes: feed `^0.8.4`; CToken `^0.5.16` (Compound v2 fork); PoC built with Solc 0.8.34.
