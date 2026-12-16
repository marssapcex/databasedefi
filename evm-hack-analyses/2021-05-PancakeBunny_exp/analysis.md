# 2021-05 — PancakeBunny: manipulated WBNB/BUSDT LP price mints 6.97M BUNNY

**Incident summary:** PancakeBunny is a yield aggregator that charges a **30% performance fee** on vault profits and pays the depositor **3 BUNNY per 1 BNB** of fees collected. The amount of BUNNY to mint is computed by `BunnyMinterV2.mintForV2()` using `PriceCalculatorBSCV1.valueOfAsset()`, which values a PancakeSwap LP token as `amount × reserve(WBNB) × 2 / totalSupply` — the **instantaneous** reserve of the pair. On **19 May 2021** an attacker: (1) deposited 9.2751 WBNB/BUSDT-LP directly to `VaultFlipToFlip`; (2) took **8 flash loans** (1.05M WBNB from WBNB/CAKE, 522.52K from WBNB/BUSD, 210.16K from WBNB/ETH, 133.50K from WBNB/BTCB, 241.02K from WBNB/SAFEMMOON, 98.519K from WBNB/BELT, 66.29K from WBNB/DOT, and 2.96M USDT from Fortube); (3) **minted 144,445.59 WBNB/BUSDT LP to the pair contract itself** so that `BunnyMinter` would later receive them when it calls `removeLiquidity`; (4) sold **2.315M WBNB for 3.826M USDT** in the PancakeSwap v1 WBNB/USDT pair, inflating the WBNB reserve; (5) called `VaultFlipToFlip.getReward()`. `mintForV2` burned the whole LP balance (the attacker's fee LP plus the 144k pre-minted LP) — returning ~7,744 WBNB and ~2.96M USDT — zapped half to BUNNY, added liquidity to WBNB/BUNNY, and valued the received WBNB/BUNNY LP at the **pumped** WBNB reserve, mints **6.97M BUNNY** at a nominal value ~$1B, then repaid the flash loans and dumped BUNNY for **~49,353.77 WBNB + 3,810,822.52 USDT**. Loss is usually quoted at **~$45M** (cmichel: 114,631 WBNB ≈ $30M).

| Field | Value |
|---|---|
| Date | 19–20 May 2021 (vault deposit tx 19 May; drain tx at 22:34:28 UTC 19 May; fork blocks 7,556,330 → 7,556,391) |
| Chain / block | BNB Chain (BSC); registry PoC forks at **7,556,330** and **7,556,391** |
| Vulnerable contracts | `BunnyMinter`/`BunnyMinterV2` (`mintForV2`) at `0x8cB88701790F650F273c8BB2Cc4c5f439cd65219` (`BunnyMinterV2` `0x819eea71d3f93bb604816f1797d4828c90219b5d`) + `PriceCalculatorBSCV1.valueOfAsset` at `0x542c06a5dc3f27e0fbDc9FB7BC6748f26d54dDb0` (source in cmichel: `0x81ef2bc1e02fee5414e46accc6ae14d833eebba0`) |
| Reward token | BUNNY — `0xC9849E6fdB743d08fAeE3E34dd2D1bc69EA11a51` |
| Victim vault | `VaultFlipToFlip` (WBNB/USDT) — `0x633e538EcF0bee1a18c2EDFE10C4Da0d6E71e77B` (cmichel cites `0xd415e6caa8af7cc17b7abd872a42d5f2c90838ea`) |
| Manipulated pool | PancakeSwap v1 WBNB/USDT pair — `0x20bCC3b8a0091dDac2d0BC30F68E6CBb97de59Cd` |
| Dump venue | WBNB/BUNNY pair — `0x7Bb89460599Dbf32ee3Aa50798BBcEae2A5F7f6a` |
| Attacker EOA | `0x158C20b3650de9C8d49c00C97550d8eD9C0F7e0D` (PeckShield: `0xa0acc61547f6bd066f7c9663c17a312b6ad7e187`; cmichel's deployer `0xcc598232a75fb1b361510bce4ca39d7bc39cf498`) |
| Attack tx (zap) | `0x88fcffc3256faac76cde4bbd0df6ea3603b1438a5a0409b2e2b91e7c2ba3371a` |
| Attack tx (drain) | `0x897c2de73dd55d7701e1b69ffb3a17b0f4801ced88b0c75fe1551c5fcce6a979` |
| Loss | ~$45M (6.97M BUNNY minted and dumped; PoC books **49,353.77 WBNB + 3,810,822.52 USDT**; cmichel: 114,631 WBNB ≈ $30M) |
| Bug class | Price-oracle manipulation — spot reserve of an LP token used to size reward mint |

## Sources (analysis articles)

1. **PeckShield** — *PancakeBunny Incident: Root Cause Analysis*, 20 May 2021 — <https://peckshield.medium.com/pancakebunny-incident-root-cause-analysis-7099f413cc9b>
2. **SlowMist** — *SlowMist: PancakeBunny Hack Analysis*, 20 May 2021 — <https://slowmist.medium.com/slowmist-pancakebunny-hack-analysis-4a708e284693>
3. **cmichel (Christoph Michel)** — *BSC PancakeBunny Exploit Post Mortem*, 22 May 2021 — <https://cmichel.medium.com/bsc-pancakebunny-exploit-post-mortem-fc7466bda4f>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PeckShield — "PancakeBunny Incident: Root Cause Analysis" (rewrite)

Started at 22:34:28 UTC on 19 May 2021, PancakeBunny was exploited to mint **6.97 million BUNNY** as a reward from its `VaultFlipToFlip` vault. The incident was due to a bug in how the protocol measures LP price through an AMM-based oracle. Worth noting: the attack involved **8 flash loans totalling more than $700M** in notional.

### Summary

The bug is that the protocol uses an AMM-based oracle — PancakeSwap — to measure the price of specific PancakeSwap LPs (BNB-BUSDT, BNB-BUNNY). After a flash-loan-based price manipulation of PancakeSwap pools, the calculation of the BUNNY reward amount from `VaultFlipToFlip` was skewed, leading to the unwarranted minting of 6.97M BUNNY. The attacker immediately sold BUNNY for profit.

### Hack walk-through

Analysis starts from the transaction `897c…a979` and the attacker address `0xa0ac…` (`0xa0acc61547f6bd066f7c9663c17a312b6ad7e187`):

- **Step 1:** Take 8 different flash loans — 1.05M WBNB from WBNB+CAKE, 522.52K WBNB from WBNB+BUSD, 210.16K WBNB from WBNB+ETH, 133.50K WBNB from WBNB+BTCB, 241.02K WBNB from WBNB+SAFEMOON, 98.519K WBNB from WBNB+BELT, 66.29K WBNB from WBNB+DOT, and 2.96M USDT from Fortube Bank. The first seven come from PancakeSwap pools; the last from Fortube.
- **Step 2:** Deposit 2.96M USDT and 7,886 WBNB into the WBNB+BUSDT pool as liquidity, minting 144.45K LP tokens.
- **Step 3:** Swap 2.32M WBNB for 3.83M BUSDT via the same WBNB+BUSDT pool, so that the pool has a sufficiently large WBNB reserve, used to influence the valuation of pool tokens.
- **Step 4:** Call `getReward()` to claim rewards from `VaultFlipToFlip`. With the higher LP valuation, the attacker claims **6.97M BUNNY** (valued at about $1+B). Note the dev team gets a separate 1.05M BUNNY.
- **Step 5:** Return the flash loans from Step 1 to the PancakeSwap pools and Fortube Bank.

### The stolen funds

The incident led to the unwarranted minting of **6.97M BUNNY** as "reward", which the attacker sold. The attacker's funds were initially held in the wallet `a0ac` which PeckShield was monitoring.

---

## 2. SlowMist — "SlowMist: PancakeBunny Hack Analysis" (rewrite)

SlowMist's threat intelligence reported that PancakeBunny, a DeFi yield aggregator on BSC, suffered a flash-loan attack. SlowMist's step-by-step analysis:

1. The attacker first initiates a transaction, uses **0.5 WBNB** and about **189 USDT** to add liquidity in PancakeSwap, receives the corresponding LP, and mortgages that LP to PancakeBunny's `VaultFlipToFlip` contract.
2. After the LP mortgage, the attacker initiates another transaction: borrows huge amounts of WBNB from multiple PancakeSwap liquidity pools and from Fortube, and a certain amount of USDT through the flash-loan module. Then uses all the borrowed USDT and some of the WBNB to add liquidity to PancakeSwap's WBNB–USDT pool, keeping the LP obtained in the WBNB–USDT pool.
3. Because the attacker had already pledged in `VaultFlipToFlip` in step 1, they now directly call `getReward()` on `VaultFlipToFlip` to obtain BUNNY token rewards and retrieve the previously mortgaged liquidity.
4. During `getReward`, the vault calls `mintForV2()` on `BunnyMinterV2` to mint BUNNY rewards for the caller.
5. In `mintForV2`, a certain amount of LP (`performanceFee`) is first transferred to the WBNB–USDT pool to remove liquidity — but because the attacker left a large number of LPs in the pool in step 2, `BunnyMinterV2` receives a large amount of WBNB and USDT.
6. After liquidity removal, `zapInToken()` on the `zapBSC` contract is called to transfer the received WBNB and USDT to `zapBSC`.
7. In `zapInToken`, the transferred USDT is converted into WBNB in the WBNB–USDT pool. Then half of the WBNB in the contract is exchanged for BUNNY in the WBNB–BUNNY pool, and the obtained BUNNY plus the remaining WBNB are added to the WBNB–BUNNY pool to obtain LP, which is returned to `mintForV2`. Because of the unexpectedly large WBNB received in step 5, the amount of WBNB in the WBNB–BUNNY pool increases significantly.
8. After `zapInToken`, the number of WBNB–BUNNY LPs received by `BunnyMinterV2` is calculated and returned to `mintForV2`. `PriceCalculatorBSCV1.valueOfAsset()` is then called to calculate the value of these LPs, settled in BNB (how much BNB a single LP is worth).
9. In `valueOfAsset`, the real-time WBNB in the WBNB–BUNNY pool multiplied by 2 and divided by the total WBNB–BUNNY LP supply gives the value of a single LP (`valueInBNB`). But after step 7 the WBNB in the WBNB–BUNNY pool has grown enormously, which produces a very high price relative to BNB.
10. `mintForV2` then uses that LP value to compute, via `amountBunnyToMint`, how many BUNNY should be minted. Because of the flaws in the price calculation, the LP price was manipulated up, and `BunnyMinterV2` minted **about 6.97 million BUNNY** for the attacker.
11. After getting BUNNY, the attacker sold it in batches into WBNB and USDT to repay the flash loans, keeping the rest.

### Summary

This is a typical attack manipulating prices with a flash loan. The key point is that the WBNB–BUNNY LP price calculation is flawed and the number of BUNNY minted by `BunnyMinterV2` depends on it, which let the attacker manipulate the WBNB–BUNNY pool with a flash loan to raise the LP price and make the minter mint a large amount of BUNNY. SlowMist recommends using a credible delayed price-feed oracle for LP pricing, or referring to the LP price calculation method studied by the Alpha Finance team.

---

## 3. cmichel — "BSC PancakeBunny Exploit Post Mortem" (rewrite)

On 19 May 2021 PancakeBunny was exploited by an attacker abusing a wrong PancakeSwap LP price computation in Bunny's `PriceCalculatorBSCV1` contract to mint **6.97M BUNNY** tokens, which were then exchanged for a profit of **114,631 WBNB (~30M USD)**.

### Background

PancakeBunny is a yield aggregator accepting various tokens, including PancakeSwap LP tokens. Stakers pay a **30% performance fee** on profits when withdrawing or claiming, and receive BUNNY in return — **3 BUNNY per 1 BNB in fees collected**.

### The exploit

There is an official post-mortem, but it lacks depth. cmichel's step-by-step version:

1. The attacker (`0xa0acc61547f6bd066f7c9663c17a312b6ad7e187`) deploys a contract (`0xcc598232a75fb1b361510bce4ca39d7bc39cf498`), already holds **9.2751 WBNB<>BUSD-T LP tokens (~$380)**, and deposits them to `VaultFlipToFlip` in the first transaction (`0x88fcffc3…371a`).
2. The attacker takes a flash loan.
3. Mints another **144,445.5921 WBNB<>BUSDT LP tokens directly to the pair contract itself** (the `BunnyMinter` will later receive these LP tokens when it calls `router.removeLiquidity`).
4. Swaps **2,315,631 WBNB for 3,826,047 BUSDT** on the PancakeSwap v1 USDT/BNB pool, significantly increasing the WBNB reserve.
5. Withdraws the "profit" of the staked LP tokens from step 1 by calling `VaultFlipToFlip.getReward()` plus **6,972,455 minted BUNNY** — minted because of a wrong LP price calculation.
6. Trades the BUNNY tokens to WBNB.
7. Repays all flash loans.

Most of the attack is step 5, and it is clearest in the code. The entry point is `VaultFlipToFlip.getReward()`, which computes the performance fee on the small amount of LP provided in step 1 and calls `BunnyMinter.mintForV2(to=attacker)`. In `getReward()`: `earned(msg.sender)` returns 0.000521785526032378e18, `_withdrawTokenWithCorrection(amount)` withdraws that from MasterChef, `performanceFee = canMint() ? _minter.performanceFee(amount) : 0` (30% of earned), and if `performanceFee > DUST` it calls `_minter.mintForV2(address(_stakingToken), 0, performanceFee, msg.sender, depositTimestamp)` and pays out the remaining 70% of the LP.

The `_performanceFee` amount determines how much BUNNY is minted (3 BUNNY per 1 WBNB) in `mintForV2` — but even with the manipulated spot price that alone would not make the attack profitable. The amplifier is the LP provisioning from step 3. In `BunnyMinterV2.mintForV2` (quoted by cmichel): `feeSum = _performanceFee.add(_withdrawalFee)`, `_transferAsset(asset, feeSum)`, then `uint bunnyBNBAmount = _zapAssetsToBunnyBNB(asset, feeSum, true);` — and `_zapAssetsToBunnyBNB`:

1. calls `pancakeRouter.removeLiquidity()` with the fee amount; internally the router calls `pair.burn`, which burns the **whole LP token balance of the contract**, including the 144,445 LP tokens from step 3, returning large amounts of WBNB and BUSDT to `BunnyMinter`;
2. swaps these amounts to provide liquidity for the WBNB<>BUNNY pair, returning the minted LP tokens.

Then `IBEP20(BUNNY_BNB).safeTransfer(BUNNY_POOL, bunnyBNBAmount)`, `IStakingRewards(BUNNY_POOL).notifyRewardAmount(bunnyBNBAmount)`, `(uint valueInBNB,) = priceCalculator.valueOfAsset(BUNNY_BNB, bunnyBNBAmount);` — the inflated value — `uint contribution = valueInBNB.mul(_performanceFee).div(feeSum); uint mintBunny = amountBunnyToMint(contribution);` (multiplied by 3) and `_mint(mintBunny, to)`.

Finally the already-high amount of WBNB<>BUNNY LP tokens is multiplied by a manipulated price in `PriceCalculatorBSCV1.valueOfAsset` (`0x81ef2bc1e02fee5414e46accc6ae14d833eebba0`): if the asset's symbol hashes to `"Cake-LP"`, it reads `(reserve0, reserve1) = pair.getReserves()`; if `token0 == WBNB` it computes `valueInBNB = amount.mul(reserve0).mul(2).div(pair.totalSupply())` (and symmetrically for `token1 == WBNB`), then `valueInUSD = valueInBNB.mul(priceOfBNB()).div(1e18)`.

The TVL of the pool is computed as **two times the WBNB reserves**, which have been inflated in step 2. That doesn't work — the same mistake appeared in the warp.finance hack. The inflated value is then used to mint BUNNY tokens for the attacker.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-PancakeBunny_exp` reproduces the exploit on BSC forks around blocks **7,556,330 → 7,556,391**:

- The setup transaction deposits the small WBNB/USDT-LP position into `VaultFlipToFlip` (`0x633e538EcF0bee1a18c2EDFE10C4Da0d6E71e77B`); the attack transaction takes the flash loans, inflates the `0x20bCC3b8a0091dDac2d0BC30F68E6CBb97de59Cd` (WBNB/USDT) reserve by swapping ~2.32M WBNB, and calls `getReward()`.
- Registry figures: **6.97M BUNNY** minted by `BunnyMinterV2`; the PoC books **49,353.77 WBNB + 3,810,822.52 USDT** of realised profit after repaying the flash loans and dumping the minted BUNNY in the WBNB/BUNNY pair `0x7Bb89460599Dbf32ee3Aa50798BBcEae2A5F7f6a`.
- Compiler facts from the registry: BUNNY token is Solidity v0.6.12 (optimizer, 200 runs); the PoC harness compiles under `<0.9.0`.
