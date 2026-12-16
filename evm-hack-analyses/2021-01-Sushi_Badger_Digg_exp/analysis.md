# 2021-01 — SushiMaker's missing DIGG bridge: an attacker-seeded DIGG/WETH pair turns fee conversion into an 81 ETH payout

**Incident summary:** `SushiMaker` is the fee-collection contract of SushiSwap: every pair pays 0.05% of trading volume as LP tokens to the Maker, which periodically redeems them, converts both sides to SUSHI and hands the result to xSUSHI stakers. To route a token it does not hold directly, the Maker needs a **bridge** — an intermediate token configured by the admins. When no bridge is configured for a token, `bridgeFor()` **silently returns WETH** and `_swap()` trades against whatever pair `factory.getPair(token, WETH)` happens to point at, with **no minimum output**. SushiSwap's Onsen programme added a **WBTC/DIGG** pair without configuring a bridge for DIGG; because no DIGG/WETH pair existed, every call to `convert(WBTC, DIGG)` reverted with `SushiMaker: Cannot convert`, and the accrued WBTC/DIGG fee LP steadily piled up in the Maker (528,628,937 LP tokens at the registry's fork block). On 24 January 2021 an attacker **created the missing DIGG/WETH pair** with dust liquidity — 0.000017211 DIGG and 0.001 WETH — so that `getPair(DIGG, WETH)` now resolved to a pool whose price they fully controlled. Triggering `convert(WBTC, DIGG)` from an EOA made the Maker burn its WBTC/DIGG fee LP and dump ~1.14 DIGG into that pool in exchange for 0.00099999849 WETH; the attacker then sold 0.001 WETH back into the same pool to reclaim 1.14076 DIGG, and finally sold the DIGG into the deep WBTC/DIGG pool, receiving **81.6846 ETH** in the transaction the registry reconstructs. The same "missing bridge → thin attacker pair" trick was worked repeatedly in January 2021 against DIGG (64.649 ETH, 63.65 ETH, 1.08 ETH, 81.6846 ETH), PHOON (3.12 ETH), MIC (0.32 WETH) and DSD (0.187 ETH) — more than 200 ETH in total.

| Field | Value |
|---|---|
| Date | 24–25 January 2021 (attacker created the DIGG/WETH pair at 19:04:57 UTC on 24 January; the registry's swap tx executed at 20:07:35 UTC on 25 January) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,720,049** |
| Vulnerable contract | `SushiMaker` — `0xE11fc0B43ab98Eb91e9836129d1ee7c3Bc95df50` |
| Fee pair whose LP was burned | WBTC/DIGG SushiSwap pair — `0x9a13867048e01c663ce8Ce2fE0cDAE69Ff9F35E3` |
| Tokens | WBTC `0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599`; DIGG `0x798D1bE841a82a273720CE31c822C61a67a601C3` |
| Attacker-seeded pair | DIGG/WETH pair — `0xf41e354eb138b328d56957b36b7f814826708724` (created by the attacker, not by SushiSwap) |
| Attacker EOA | `0x51841d9afe10fe55571bdb8f4af1060415003528` (per cmichel; the exploit requires an EOA because `convert()` is guarded by `onlyEOA`) |
| Attack tx (swap) | `0x0af5a6d2d8b49f68dcfd4599a0e767450e76e08a5aeba9b3d534a604d308e60b` — 0.001 ETH in, 81.6846 ETH out |
| Paired trigger tx | `0x90fb0c9976361f537330a5617a404045ffb3fef5972cf67b531386014eeae7a9` — the `SushiMaker` fee conversion (same block, same timestamp) |
| Loss | DIGG leg of the WBTC/DIGG fee buffer (528,628,937 LP tokens at the fork block), sold at an attacker-set price; **81.6846 ETH** realised in the registry tx; **>200 ETH** across the January 2021 series (DIGG, PHOON, MIC, DSD) |
| Bug class | Missing route configuration + attacker-forgeable swap venue + zero slippage protection |

## Sources (analysis articles)

1. **SlowMist** — *Slow Mist: SushiSwap was attacked for the second time*, 27 January 2021 — <https://slowmist.medium.com/slow-mist-sushiswap-was-attacked-for-the-second-time-a47f2d110a84>
2. **cmichel (Christoph Michel)** — *Replaying Ethereum Hacks - Sushiswap BadgerDAO's Digg*, 7 March 2021 — <https://cmichel.io/replaying-ethereum-hacks-sushiswap-badger-dao-digg/>
3. **ethereumvex** — *SushiMaker bridge exploit* (Hardhat reconstruction of the January 2021 exploit) — <https://github.com/ethereumvex/SushiMaker-bridge-exploit>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. SlowMist — "Slow Mist: SushiSwap was attacked for the second time" (rewrite)

### Background

On 27 January 2021 SlowMist's threat-intelligence arm ("SlowMist Zone") reported that SushiSwap had been attacked again: the trading fees of the **DIGG–WBTC** pair had been taken from the protocol by an attacker using a special route. The SlowMist security team intervened immediately and produced the analysis below.

### What SushiMaker is

SushiMaker is a core component of SushiSwap. Its job is to collect the trading fees of every pair, and — through the routing configured for each token — convert those fees into SUSHI, which is then distributed to holders of the SUSHI token (xSUSHI stakers).

### What the constant-product formula is

Ignoring commissions, an AMM follows the constant-product relation `x · y = k`: the product of the two reserves is unchanged before and after a swap. From it, the amount of the output token `Y` that a trader can receive is bounded by the amount of `Y` in the reserve, independently of how much `X` is being sold. If a large quantity of `X` is sold into a pool that holds very little `Y`, only a tiny amount of `Y` comes back, and the effective exchange rate deviates sharply from the market price. That is slippage — and it is the key to this attack.

### Attack analysis

SushiSwap already suffered an attack on 30 November 2020 caused by SushiMaker. The January incident is similar but differs in its route: compared with the old contract, the new contract uses `bridgeFor` to look up a specific exchange route for the tokens of each pair during conversion.

From `bridgeFor` we can see that if no bridge has been set manually for a token, the **default bridge is WETH**: unconfigured fees are converted to WETH. The DIGG coin simply never had its bridge set through `setBridge`.

There is a second issue: during the swap, if the pair for the bridge route does not exist, the conversion fails. In this attack the DIGG–WETH pair did not exist at the start. The attacker therefore **created the DIGG–WETH trading pair in advance** and added a small amount of liquidity. When the fee conversion then runs, the constant-product rule applies to that tiny pool: the upper limit of WETH in DIGG–WETH is negligible while the amount of DIGG fee waiting in SushiMaker is comparatively large, so the swap causes enormous slippage. The exchange inflates the WETH→DIGG price in the DIGG–WETH pair, and all of the DIGG fee income of the DIGG–WBTC pair ends up inside the DIGG–WETH pair. Looking at the liquidity of DIGG–WETH, even at its maximum it held **less than $2,800** — consistent with the derivation from the formula.

After the attacker finishes the fee conversion at SushiMaker, the WETH→DIGG price in the DIGG–WETH pair has been pushed up, so a very small amount of WETH buys a very large amount of DIGG — exactly the bulk of the fee income that had accumulated from the DIGG–WBTC pair.

### Summary

This attack is similar to SushiSwap's first attack in that both earn profit by manipulating the exchange price of trading pairs; the process differs. The first attack had the attacker creating a new trading pair from the LP token itself and another token, then manipulating its initial liquidity to skew that new pair's price. In this attack, DIGG simply had no WETH pair, so the attacker created that pair and manipulated its initial transaction price, causing huge slippage during the fee conversion. The attacker needed only a little DIGG and WETH to provide the initial liquidity — and walked away with a large profit.

**Reference links given by SlowMist:** the SushiMaker fee-collection tx `0x90fb0c9976361f537330a5617a404045ffb3fef5972cf67b531386014eeae7a9`; the attacker's arbitrage tx `0x0af5a6d2d8b49f68dcfd4599a0e767450e76e08a5aeba9b3d534a604d308e60b`; the DIGG–WETH pair `0xf41e354eb138b328d56957b36b7f814826708724`; and a write-up on Sushi's first attack.

---

## 2. cmichel — "Replaying Ethereum Hacks - Sushiswap BadgerDAO's Digg" (rewrite)

### Framing: a vulnerability common to yield aggregators

This instalment of *Replaying Ethereum Hacks* looks at a bug class common among **yield aggregators**. Many protocols expose a function that automatically converts profits to a different token by trading on a decentralised exchange such as Uniswap. That alone already exposes the protocol to a sandwich attack; the profitability of such an attack rises dramatically if the attacker can force the protocol to trade in an **illiquid** pool. A recent example is BadgerDAO's **DIGG <> WBTC** SushiSwap pool, where the attacker made a profit of **81 ETH**.

- Attacker address: `0x51841d9afe10fe55571bdb8f4af1060415003528`
- Exploit trade transaction: `0x0af5a6d2d8b49f68dcfd4599a0e767450e76e08a5aeba9b3d534a604d308e60b`

The article then reads the contracts and replays the attack with a custom attacker contract.

### Background

SushiSwap is a fork of Uniswap extended with liquidity mining. Two contracts are involved:

1. the DIGG <> WBTC SushiSwap pair — `0x9a13867048e01c663ce8Ce2fE0cDAE69Ff9F35E3`;
2. the SushiMaker — `0xe11fc0b43ab98eb91e9836129d1ee7c3bc95df50`.

**The pair.** A SushiSwap pair collects fees whenever liquidity is added or removed and sends them to the account named in the factory — which resolves to the **SushiMaker**. Note that fees are sent as **LP tokens**, not as the underlying pool tokens: `_mintFee` compares `√k` with `√kLast`, and when `√k > √kLast` it mints new liquidity tokens to `feeTo`. The article quotes the Uniswap V2 whitepaper's explanation of the protocol fee: collecting the 0.05% at trade time would add gas to every trade, so accumulated fees are collected only when liquidity is deposited or withdrawn, by measuring the growth in `√k` since fees were last collected.

**The SushiMaker.** The SushiMaker is a reward contract that redistributes all collected fees to xSUSHI stakers. Since fees arrive as LP tokens across potentially hundreds of tokens, it burns the LP tokens to recover the pool's two underlying tokens and then converts both to SUSHI. That raises the question at the heart of the exploit: **which path should the trade take?**

In this case the SushiMaker holds DIGG/WBTC LP tokens, which it redeems for DIGG and WBTC. The most liquid route for xSUSHI stakers would be WBTC → WETH → SUSHI and DIGG → WBTC → WETH → SUSHI. Computing an optimal route on-chain is too expensive, so the SushiMaker lets admins predefine trade paths, called **bridges**, per token.

The `_convertStep(token0, token1, amount0, amount1)` function handles a series of cases. In the general branch (e.g. `MIC - USDT`), it resolves `bridge0 = bridgeFor(token0)` and `bridge1 = bridgeFor(token1)`; if neither bridge equals the other token, it recurses with `_convertStep(bridge0, bridge1, _swap(token0, bridge0, amount0, this), _swap(token1, bridge1, amount1, this))`. For WBTC/DIGG that means trading WBTC toward WETH and DIGG toward WETH, and then the recursive call collapses WETH/WETH into SUSHI.

The default bridge for each token is its **WETH** pair. That pair did not exist for DIGG, and no bridge had been configured to route DIGG through WBTC first. The SushiMaker nevertheless kept attempting to trade DIGG in the non-existent DIGG <> WETH pair whenever someone called `convert` — meaning all those calls failed and a large number of tokens accumulated in the contract.

### Exploit

With that knowledge the plan is clear:

1. Create the missing DIGG <> WETH pair.
2. Provide a tiny amount of liquidity, creating a very illiquid pool.
3. Call `SushiMaker.convert(DIGG, WBTC)` so the Maker trades all accumulated DIGG in the shallow pool; the contract ends up trading a large number of DIGG for a negligible amount of WETH.
4. Rug pull: withdraw all liquidity again. The attacker receives the DIGG that came out of the SushiMaker trade.
5. Sell the DIGG in the much more liquid DIGG <> WBTC pair.

### Implementation

An important detail: `convert` may only be called by externally-owned accounts — the contract carries `modifier onlyEOA() { require(msg.sender == tx.origin, "SushiMaker: must use EOA"); _; }`, and `convert(address token0, address token1) external onlyEOA()` calls `_convert(token0, token1)`. The author's remark: because of `onlyEOA` we cannot build a contract that performs all the exploit steps in one transaction. That makes the exploit riskier for the attacker — after the Maker trades in the illiquid pool, generalised frontrunners or arbitrage bots might race the final rug pull (not the first time a generalised frontrunner would perform a white-hack). For a local replay that can be ignored.

*Creating the missing WETH pool and adding liquidity.* Anyone can create a pair on SushiSwap. To add liquidity the attacker needs both tokens, so the contract deposits ETH for WETH and swaps half of it `WETH → WBTC → DIGG`. In code (`createAndProvideLiquidity(IERC20 wethBridgeToken /* WBTC */, IERC20 nonWethBridgeToken /* DIGG */)`): `WETH.deposit{value: msg.value}()`, approve the router, `swapExactTokensForTokens(msg.value / 2, 0, [WETH, WBTC, DIGG], address(this), type(uint256).max)`, then `sushiFactory.createPair(DIGG, WETH)` and `sushiRouter.addLiquidity(WETH, DIGG, msg.value / 2, swapAmounts[2], 0, 0, address(this), type(uint256).max)`. Calling this with a tiny amount of ETH sets the trap and the SushiMaker can then be made to trade in the attacker's pool.

*SushiMaker trades in the illiquid pool.* `SushiMaker.convert(WBTC, DIGG)` must be performed from an EOA (`await sushiMaker.connect(attackerEOA).convert(WBTC, DIGG)`); afterwards the article checks `diggWethPair.getReserves()` to see the Maker's DIGG land in the pool.

*Rug pull.* The contract redeems its LP tokens: approve the router, `sushiRouter.removeLiquidity(WETH, otherToken, lpToWithdraw, 0, 0, address(this), type(uint256).max)`, then swap the recovered DIGG `DIGG → WBTC → WETH`, call `WETH.withdraw(swapAmounts[2])` and forward the ETH to the attacker.

After receiving DIGG the attacker does a final reverse trade `DIGG → WBTC → WETH`, cashing out in the deeper DIGG <> WBTC pool. The complete test is in the `MrToph/replaying-ethereum-hacks` repository (`test/sushi-badger-digg.ts`).

### Conclusion

The attack is a common pattern — it also happened to Yearn's v1 vaults, though that looked much more complex, with the attacker using Curve pools and several smaller trades to get around the slippage parameter. When building contracts that automatically convert tokens, it is important to check the trade paths taken: every pair on every path should have enough liquidity for the expected trade size. Tight slippage parameters and/or a maximum conversion amount per call can make such attacks unprofitable.

---

## 3. ethereumvex — "SushiMaker bridge exploit" (rewrite)

### Summary

On several occasions in January 2021 a vulnerability was exploited to extract **more than 200 ETH** from SushiSwap. A flaw in the contract logic combined with **missing bridge pairs** let the Sushi/xSushi rewards of some liquidity pairs be drained by an exploiter.

### Background

SushiSwap rewards liquidity providers through the SushiBar: 0.05% of the 0.3% LP fee goes to SUSHI stakers. At least once a day the rewards contract is called and the accumulated 0.05% — in the form of LP tokens — is sold for SUSHI. Under certain conditions that call would revert, so rewards were not sold and accumulated over time. Opportunists found a way to have those rewards sold into low-liquidity pools and to extract them through high slippage. The exploit needs no contract creation: the exploiter only has to know which pairs are vulnerable and run a few transactions in the SushiSwap system.

The repository is a Hardhat reconstruction of one instance of the exploit in which the attacker extracted roughly **64 ETH**; `npx hardhat test` replays the transactions on a forked mainnet as if you were the exploiter.

### Details of the vulnerability

LP-token rewards from pools are periodically deposited to the SushiMaker (`0xe11fc0b43ab98eb91e9836129d1ee7c3bc95df50`), where they are sold into their underlying tokens for SUSHI and rewarded to stakers. This happens via `convert`, which calls `_convert`: the pair is validated, the LP tokens are transferred back to their pool in exchange for the underlying tokens, the LP tokens are burned, the `LogConvert` event is emitted, and `_convertStep` is called for the two tokens and amounts.

`_convertStep` handles a series of cases: `token0 == token1`, `token0 == sushi`, `token1 == sushi`, `token0 == weth`, `token1 == weth`, and finally the generic `else` (e.g. MIC–USDT), which reads `bridge0 = bridgeFor(token0)` and `bridge1 = bridgeFor(token1)`. The vulnerability arises precisely in that final `else`: `bridgeFor` looks the token up in `mapping(address => address) internal _bridges;` and, if nothing is found, returns `weth`:

```solidity
function bridgeFor(address token) public view returns (address bridge) {
    bridge = _bridges[token];
    if (bridge == address(0)) {
        bridge = weth;
    }
}
```

Neither bridge equals the other token, so the final `else` calls `_convertStep` again with two `_swap` calls; for `digg/wbtc` that is `_swap(digg, weth, amount0, address(this))` and `_swap(wbtc, weth, amount1, address(this))`. And that is where the opportunity appears, because `_swap` first looks for a matching pair and reverts if there is none: it reads `IUniswapV2Pair pair = IUniswapV2Pair(factory.getPair(fromToken, toToken));` followed by `require(address(pair) != address(0), "SushiMaker: Cannot convert");`.

So any call to `convert` on the `digg/wbtc` pool reverted and the rewards stayed in the SushiMaker, accumulating over time — the opportunity.

### Details of the exploit

How does one take advantage of that growing pile of rewards? The answer lies in the failing `_swap`, which is trying to find `digg/weth` and `wbtc/weth` pools. The exploiter therefore **created a `digg/weth` pool**. Doing so made the rewards sellable — into a pool that the exploiter created with very low liquidity, so that when the accumulated DIGG was sold, slippage put a lot of DIGG into the pool for very little WETH. The exploiter then simply reversed that by selling a very small amount of WETH into the pool for a very large amount of DIGG.

#### Slippage, K, and all your DIGG

The key was to create the `digg/weth` pool with low liquidity. In transaction `0xa815480589250d649314731d084fb4f58137b5fef70c8b19dc3cadc2ccc0b21f` the exploiter added a measly **0.000017211 DIGG** and **0.001 WETH**. That fixes the constant `k = 0.000017211 × 0.001 = 0.000000017211`.

What happens when a large amount of DIGG is sold into the pool from the WBTC/DIGG LP rewards (numbers from transaction `0x747088ed3054d66fbd2c2ec6f6e0b077e71c3155dab0d56ccea2b5841903738f`):

```
digg to sell   = 1.140602218
digg in pool   = 0.00017211
digg total     = 1.140774328        (new balance of digg in the pool)
weth required  = k / digg total = 0.00000000150871207
weth in pool   = 0.001
weth to remain = 0.00000000150871207
weth sold out  = 0.00099999849      (weth the digg seller receives)
```

The successful `convert` dumped 1.14 DIGG (worth close to 2.8 WBTC at the time) into the thin WETH/DIGG pool and received **0.00099999849 WETH** of rewards to hand to stakers. The exploiter then sold **0.001 WETH** into the pool and extracted the 1.14 DIGG:

```
weth to sell   = 0.001
weth in pool   = 0.00000000150871207
weth total     = 0.00100000150871207
digg required  = k / weth total = 0.00001721097
digg in pool   = 1.140774328
digg to remain = 0.00001721097
digg sold out  = 1.14075711703       (digg the weth seller receives)
```

That DIGG was then **sold for over 64 ETH** in transaction `0xba833487c09f934c7ed77ad415ff4f322d470a1fa508120aacea8a8f0bb656a9`.

### Timeline of events

The list below is not every occurrence but covers several examples:

- **DIGG** — 24 Jan 2021 19:04:57 UTC: create `digg/eth` LP pool (`0xa81548…`); 19:07:41 UTC: `convert` call (`0x747088…`); 19:07:41 UTC: swap 0.001 ETH for **64.649 ETH** (`0xba8334…`); 21:52:58 UTC: `convert` (`0x09450b78ecc1e588e5545fc1769a8180f78ec999bec77ce1c00d792783e114b0`) and swap 0.001 ETH for **63.65 ETH** (`0x0eff5e177dfe6857a7e933304d4f9236f145a69c8116f651f5d5457791e9b95a`); 25 Jan 2021 19:37:01 UTC: `convert` (`0xd9fc665489e3b4bed1e31d2ecb318819d05b3e8136af872929378fb73252ff3d`) and swap 0.001 ETH for **1.08 ETH** (`0x65f4145f6c519be266ac2029b532b72deb1fef037e5947077cbcda76a74a3090`); 25 Jan 2021 20:07:35 UTC: `convert` (`0x90fb0c9976361f537330a5617a404045ffb3fef5972cf67b531386014eeae7a9`) and swap 0.001 ETH for **81.6846 ETH** (`0x0af5a6d2d8b49f68dcfd4599a0e767450e76e08a5aeba9b3d534a604d308e60b`).
- **PHOON** — 21 Jan 2021 12:57:40 UTC: create `phoon/eth` LP pool (`0x80d01a…`, a different wallet from the two follow-up txs); 24 Jan 2021 18:48:20 UTC: `convert` (`0x994b9616c0382d59056181a6367b96ee584b8a75523ca3166e74c1365081c055`) and swap 0.001 ETH for **3.12 ETH** (`0x7b0798e1cf2ba57e221541e98479e50cc3a5b719c0e72247293c9d91b4eb261c`).
- **MIC** — 7 Jan 2021 15:19:25 UTC: `convert` on the `mic/usdt` pair (`0x12215bb1150e51b63d0c7fa4829f7501ec41dcf43065c0ed2df93090d348b241`) and swap 0.05 WETH for **0.32 WETH** (`0xa4d77b3c2b34bd82b755541631c8886d8f32db511a80c530b87289a9f44a5311`).
- **DSD** — 26 Dec 2020 14:07:10 UTC: create `dsd/eth` LP pool (`0xfc9442414e85dc329247e3bba5a7872ee279c35c9f5e8e5bb156183730a6dbc7`, again a different wallet from the next two txs); 6 Jan 2021 16:12:43 UTC: `convert` on the `dsd/usdc` pair (`0xad27a636a86f6a3867cafec652b8ad005f3e290c4117e77cd2c040bb78f63d97`) and swap 0.0001 ETH for **0.187 ETH** (`0x4dcc3eb2710379f0f7877b9f65905f1fc9a427704771a766f8ecdf13c9040c11`).

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-01-Sushi_Badger_Digg_exp` reconstructs the attack on a mainnet fork at block **11,720,049** against the live SushiMaker and the WBTC/DIGG pair:

- `factory.feeTo()` returns the SushiMaker `0xE11f…df50`; `getPair(WBTC, DIGG)` is `0x9a13867048e01c663ce8Ce2fE0cDAE69Ff9F35E3`; the Maker's **WBTC/DIGG LP balance is 528,628,937 LP tokens** — the prize it had accumulated because no bridge had been configured for DIGG.
- Reference reserves at the fork block: WBTC/WETH pair `811,152,901,871` WBTC / `191,304.26e18` WETH; WBTC/DIGG pair `24,083,782,661` / `98,204,792,066` (raw 8-decimal units on both legs).
- The PoC mirrors cmichel's steps: it deposits 0.001 WETH and swaps 0.0005 WETH → WBTC → DIGG (receiving 8,590 DIGG units), calls `createPair(DIGG, WETH)` — producing pair `0xf41E354EB138B328d56957B36B7F814826708724`, `PairCreated` index 636 — adds liquidity (0.0005 WETH + the DIGG) for 2,072,437,177 LP tokens, and finally calls `sushiMaker.convert(WBTC, DIGG)` from an EOA.
- In this harness the `convert` call is declared `view` in the local `ISushiMaker` interface, so Foundry emits a `staticcall`; the first state write (`pair.transfer`) trips `StateChangeDuringStaticCall`, surfaced as `BentoBox: Transfer failed`. The trace therefore stops at the start of the burn (`pair.transfer(pair, 528628937)`) and **no on-chain profit figure is produced by the harness** — the halt is a defect of the local interface, not a protocol defence. The 81.6846 ETH payout is the figure from the live transaction `0x0af5a6…e60b` reproduced by cmichel and ethereumvex.
