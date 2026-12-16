# 2020-10 — Harvest Finance: vault share-price manipulation via Curve y-pool imbalance

**Incident summary:** Harvest Finance's stablecoin vaults (fUSDC, fUSDT) value their assets from the **instantaneous** state of the Curve `y` pool where the funds are invested. When a user deposits, the vault mints shares as `amount * totalSupply / underlyingBalanceWithInvestment()`; the denominator is `investedUnderlyingBalance()`, which converts the strategy's yCRV into a single underlying stablecoin via Curve's `calc_withdraw_one_coin()` — a spot quote that a large swap can move. The attacker flash-borrowed a large amount of USDC and USDT from Uniswap V2 pairs, swapped USDT→USDC inside the Curve y pool (depressing the vault's reported USDC-denominated value per share from 0.980007 to 0.97126080216), **deposited** ~50M USDC into the fUSDC vault and received **more fUSDC shares than fair**, reversed the swap to restore the pool (share price back up to 0.98329837664), and **withdrew**, receiving more USDC than deposited. The process was repeated in a loop; the strategy's arbitrage check (3% threshold) did not catch the ~1% share-price move. The USDC vault was hit 17 times within 4 minutes and the USDT vault 13 times within 3 more minutes. The vault share prices fell from 0.980007 to 0.834953 (USDC) and from 0.978874 to 0.844812 (USDT), losing about **$33.8 million** ≈ 3.2% of protocol TVL (the project also cites a $24 million figure in some communications).

| Field | Value |
|---|---|
| Date | 26 October 2020, 02:53:31 AM UTC |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,129,473** |
| Vulnerable contracts | Harvest `fUSDC` vault `0xf0358e8c3CD5Fa238a29301d0bEa3D63A17bEdBE` (proxy → impl `0x0de5f3a958…`); `fUSDT` vault (same code); strategies `CRVStrategyStableMainnet` |
| Manipulated price source | Curve `y` pool (yDAI/yUSDC/yUSDT/yTUSD) — `0x45F783CCE6B7FF23B2ab2D70e416cdb7D6055f51` |
| Flash-loan source | Uniswap V2 USDC/ETH pair `0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc` and USDT/ETH pair `0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852` |
| Attacker EOA | `0xf224ab004461540778a914ea397c589b677e27bb` |
| Attacker contract | `0xc6028a9fa486f52efd2b95b949ac630d287ce0af` |
| First USDC-vault attack tx | `0x35f8d2f572fceaac9288e5d462117850ef2694786992a8c3f6d02612277b0877` |
| First USDT-vault attack tx | `0x0fc6d2ca064fc841bc9b1c1fad1fbb97bcea5c9a1b2b66ef837f1227e06519a6` |
| Loss | ≈$33.8M per Harvest's post-mortem (≈3.2% of TVL); the project's public statements also cite ~$24M; registry PoC nets ≈$1.39M (839,318 USDC + 554,532 USDT) |
| Bug class | Oracle / share-price manipulation — a vault that mints and redeems shares against a flash-loan-manipulable AMM spot quote |

## Sources (analysis articles)

1. **Harvest Finance** — *Harvest Flashloan Economic Attack Post-Mortem*, 26 October 2020 — <https://medium.com/harvest-finance/harvest-flashloan-economic-attack-post-mortem-3cf900d65217>
2. **SlowMist** — *Slow Mist: Analysis of Harvest.Finance's Hacked Event*, 26 October 2020 — <https://slowmist.medium.com/slow-mist-analysis-of-harvest-finances-hacked-event-63450b49e6a5>
3. **Harvest Finance docs** — *fUSDC/fUSDT Economic Attack Oct 26 2020* — <https://docs.harvest.finance/other/security/incidents/fusdc-fusdt-economic-attack-oct-26-2020> (redirected copy: <https://harvest.finance/docs/other/security/incidents/fusdc-fusdt-economic-attack-oct-26-2020>)

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text. An addendum summarises Tudor Gheorghiu's post "DeFi Pricing Oracles: Flawed by Design", which quotes the vulnerable code.

---

## 1. Harvest Finance — "Harvest Flashloan Economic Attack Post-Mortem" (rewrite)

### Summary

1. Harvest takes responsibility for this engineering error and is ensuring such incidents are mitigated in future.
2. Formulating a remediation plan for affected users is the top priority for the coming week.
3. Harvest humbly requests that the funds be returned to the deployer so they can be distributed back to users.

### What happened

On 26 October 2020, 02:53:31 AM UTC, an attacker executed a theft of funds from the USDC and USDT vaults of Harvest Finance. The attacker exploited an arbitrage and impermanent loss that influences the value of individual assets inside the **Y pool of Curve.fi**, which is where the funds of Harvest's vaults were invested. The following mechanics allowed the attack:

1. Harvest's investment strategies calculate the real-time value of assets invested in the underlying protocols. The vaults use the value of the assets to calculate the number of shares to issue to a depositor; they also use the value of the assets when users remove funds to calculate the payout upon exit.
2. The assets inside some vaults (including USDC and USDT) are deposited into **shared pools** of underlying DeFi protocols (such as the Y pool on Curve.fi). The assets inside such pools are subject to market effects such as impermanent loss, arbitrage and slippage, so their value can be manipulated via market trades with a large volume.

The attacker repeatedly exploited the effects of impermanent loss of USDC and USDT inside the Y pool: using the manipulated asset value to deposit into Harvest's vaults and obtain vault shares for a beneficial price, and later exit the vault at a regular share price, generating a profit.

### Timeline of the attack transaction

01. The attacker's wallet is `0xf224ab004461540778a914ea397c589b677e27bb`. It deployed contract `0xc6028a9fa486f52efd2b95b949ac630d287ce0af` through which the entire attack was carried out on 26 October 2020, 02:53:31 AM UTC. The **10 ETH** for the attack was sourced through Tornado in transaction `0x4b7b9e387a79289720a0226f695913d1d11dbdc681b7218a432136cc089363c4`.
02. The attack itself initiated in transaction `0x35f8d2f572fceaac9288e5d462117850ef2694786992a8c3f6d02612277b0877`.
03. The attacker sourced a large amount of USDT (**18,308,555.417594**) and USDC (**50,000,000**) from Uniswap into the attacking contract.
04. The contract converted **17,222,012.640506 USDT** into USDC via a swap inside the Y pool. The swap raised the value of USDC inside the Y pool as the other assets incurred impermanent loss. The smart contract obtained roughly the equivalent amount of **17,216,703.208672 USDC**.
05. The attacker deposited **49,977,468.555526 USDC** into Harvest's USDC vault, receiving **51,456,280.788906 fUSDC** at **0.97126080216 USDC per share**. The price of a share before the attack was **0.980007 USDC**, so the attacker decreased the value of the share by approximately 1%. The arbitrage check inside Harvest's strategy did not exceed the **3%** threshold and thus did not revert the transaction.
06. The attacker exchanged **17,239,234.653146 USDC** back into USDT via the Y pool, restoring the original lower value of USDC inside the Y pool as the impermanent-loss effect reverted. The attacker received **17,230,747.185604 USDT** back.
07. The attacker withdrew from Harvest's USDC vault, trading all fUSDC shares back for **50,596,877.367825 USDC**. The price of a share was **0.98329837664 USDC** as the value of USDC inside the Y pool decreased. The USDC was paid entirely from the USDC vault's buffer, not interacting with the Y pool at all. The net profit (not accounting for flash-loan fees) was **619,408.812299 USDC**. The attacker repeated the process several times within the same transaction.
08. After executing **17 attack transactions** aimed at the USDC vault within 4 minutes, the attacker repeated the process in an analogous way for the USDT vault, starting with transaction `0x0fc6d2ca064fc841bc9b1c1fad1fbb97bcea5c9a1b2b66ef837f1227e06519a6`. They executed **13 transactions** targeting the USDT vault within another 3 minutes.
09. At the end of the process, on 26 October 2020, 03:01:48 AM UTC, the attacker transferred **13,000,000 USDC** and **11,000,000 USDT** from the attacking contract to address `0x3811765a53c3188c24d412daec3f60faad5f119b` in transaction `0x53fae6f1d6b8a76a666a0bf7f9c724e6006465e544f89f1515b939d8911e8c58`.
10. The attacker transferred some funds back to the Harvest deployer in transaction `0x25119cd54a4562aa427d9770af383512f9cb5e8e4d17232ad96b69dc293a3510`: **1,761,898.396474 USDC** and **718,914.048541 USDT**.

### Immediate response and damage

Harvest Finance acted and withdrew all funds from the shared pools immediately after evaluating the attack and reconstructing the process — DAI, USDC, USDT, TUSD as well as WBTC and renBTC. The funds then sat in the vaults and could not suffer further market manipulation. The attack did not involve DAI, TUSD, WBTC and renBTC, and depositors in those vaults were not affected.

The share price of the USDC vault decreased from **0.980007 to 0.834953**, and the USDT vault's share price dropped from **0.978874 to 0.844812** — a decrease of **13.8%** and **13.7%** respectively. The value lost was about **$33.8 million**, approximately **3.2%** of the total value locked in the protocol before the attack.

The team maintained its regular weekly schedule: it announced the mint of 19,637.46 FARM on Tuesday 27 October 2020 (tx `0x18c0874968c057847c5c1aa22b3e47dbe86f28d907be8212bc40f92916d1da59`), held back previously scheduled contract improvements for reassessment, and kept the funds in shared-pool vaults withdrawn from strategies until mitigation measures were in place.

### Possible mitigations in the future

1. **Commit-and-reveal for deposits** — removes the ability to deposit and withdraw in a single transaction, making flash-loan attacks infeasible. The user's tokens would be transferred in one transaction, and the user would claim shares in another, ideally in a different block — a UX change with a higher, but acceptable, gas cost.
2. **Stricter configuration of the existing deposit arb check** — the current threshold was **3%**, insufficient to protect the vault. A stricter threshold can make the attack economically infeasible but may limit deposits during natural impermanent-loss events; the events of that Sunday over 7 minutes show the measure is not effective enough on its own.
3. **Withdrawals in an underlying asset** — depositors into shared-pool vaults effectively trade a single asset for the pool asset (such as yCurve). If users withdrew only the underlying asset, they would trade it for an asset combination at current market conditions; if the market were manipulated, the trade would also be subject to the manipulation, preventing the attacker from profiting. The disadvantage: it binds the vault withdrawal mechanism to the current strategy.
4. **Using oracles for asset price** — approximate prices from external oracles (Chainlink or Maker) would have a very loose connection to the real share price; if the value of assets inside the underlying DeFi protocol differed from the oracle, the vault would be exposed to free arbitrage and a flash-loan attack. Not a solution for Harvest, but oracles will be considered.

### Remediation for affected users

Distribute the returned funds with a snapshot and the MerkleDistributor, in contact with the developers who helped create these tools; additional remediation methods to be analysed and voted on in governance.

### Attacker information and bounty

- Fresh Ethereum address `0xf224ab004461540778a914ea397c589b677e27bb`.
- Tornado tx `0x4b7b9e387a79289720a0226f695913d1d11dbdc681b7218a432136cc089363c4`.
- Attack initiated in tx `0x35f8d2f572fceaac9288e5d462117850ef2694786992a8c3f6d02612277b0877`.
- The attacker transferred bitcoin via the REN Protocol to: `1Paykw4s2WX4SaVjDrQkwSiJr16AiANhiM`, `1HLG86DDEzAxAGmEzxr1SUfPCWcnWA6bMm`, `14stnrgMFNR4LesqQRUdo5n1VUx9xdAMeg`, `18w2Bm2cCsbLjWQU9BcnjzK8ErmzozrVa3`, `1FS2t2eAjmjaNmADN6SMHYo7G4XGpX1osS`, `1NdAJ89k1qpRMpZLwuYGQ7VnM45xD2NJXa`, `1CLHhshrusvT4XADWA29R2H4ndsSUamEWn` and made several transactions into known Binance deposit addresses (Blockstream tx links `7777569f…` and `9fcc273f…`).
- Harvest offered a **$100k bounty** to the first person or team that helps return the funds, and **$400k** if returned within 36 hours.

---

## 2. SlowMist — "Slow Mist: Analysis of Harvest.Finance's Hacked Event" (rewrite)

On 26 October 2020, per information from SlowMist Zone, the Harvest Finance project suffered a flash-loan attack, with losses exceeding **$4 million** at the time of writing. The SlowMist security team's brief analysis:

1. The attacker transferred 20 ETH through Tornado.cash as the subsequent attack fee.
2. The attacker borrowed huge amounts of USDC and USDT through a Uniswap V2 flash loan.
3. The attacker first used Curve's `exchange_underlying` function to change USDT into USDC. At that time the `investedUnderlyingBalance` in the Curve yUSDC pool becomes correspondingly smaller.
4. The attacker then deposited a huge amount of USDC into the vault through Harvest's deposit. When depositing, the vault mints fUSDC, computed as

   ```
   amount.mul(totalSupply()).div(underlyingBalanceWithInvestment())
   ```

   The `underlyingBalanceWithInvestment` part takes the value of `investedUnderlyingBalance` from Curve, so the change in Curve's `investedUnderlyingBalance` causes the vault to mint more fUSDC.
5. The attacker then used Curve to change USDC back into USDT, bringing the unbalanced price back to normal.
6. Finally, returning the fUSDC to the vault yields more USDC than was deposited.
7. The attacker repeated the process to keep profiting.

Reference transaction: `0x35f8d2f572fceaac9288e5d462117850ef2694786992a8c3f6d02612277b0877`.

**Summary:** the attack is mainly because Harvest Finance's fTokens (fUSDC, fUSDT, …) use the quotations in the Curve y pool when minting — i.e. they use Curve as a price-feed source — which lets an attacker manipulate the external price through huge exchanges to control the number of fTokens minted, to profit.

---

## 3. Harvest Finance docs — "fUSDC/fUSDT Economic Attack Oct 26 2020" (rewrite)

At 02:53 UTC on Monday 26 October 2020 attackers launched an economic attack on the fUSDC and fUSDT vaults to drain a total of **$24 million**.

At around 03:30 UTC, users in the Harvest Finance Discord began noticing significant drops in their USDT and USDC balances in the respective vaults. The Harvest dev team was informed immediately; shortly after, all DAI, TUSD, renBTC, wBTC and remaining USDC and USDT funds on Curve were reverted into the vaults pending investigation. Converting into these pools was shortly disabled; the revertings were unaffected.

The attacker repeatedly exploited the effects of impermanent loss of USDC and USDT inside the Y pool on Curve.fi. They used the manipulated asset value to convert funds into Harvest's vaults and obtain vault shares for a beneficial price, and later exited the vault at a regular share price, generating a profit.

At around 19:00 UTC the same day a post-mortem was posted on Medium. All WETH, UNI LP and SUSHI LP converting was immune from a similar attack; those funds remained invested and continued to compound. Remaining non-reverted funds in the Curve strategies continued to earn FARM.

---

## Addendum — the vulnerable valuation code (from Tudor Gheorghiu, "DeFi Pricing Oracles: Flawed by Design")

Tudor Gheorghiu's post quotes the Harvest vault/strategy code path that made the attack possible:

```solidity
uint256 toMint = amount.mul(totalSupply()).div(underlyingBalanceWithInvestment());
_mint(beneficiary, toMint);

function investedUnderlyingBalance() public view returns (uint256) {
    uint256 shares = IERC20(ycrvVault).balanceOf(address(this));
    uint256 price = IVault(ycrvVault).getPricePerFullShare();
    uint256 precision = 10 ** 18;
    uint256 ycrvBalance = shares.mul(price).div(precision);
    uint256 ycrvValue = underlyingValueFromYCrv(ycrvBalance);
    return ycrvValue.add(IERC20(underlying).balanceOf(address(this)));
}

function underlyingValueFromYCrv(uint256 ycrvBalance) public view returns (uint256) {
    return IPriceConvertor(convertor).yCrvToUnderlying(ycrvBalance, uint256(tokenIndex));
}

function yCrvToUnderlying(uint256 _token_amount, uint256 i) public view returns (uint256) {
    return zap.calc_withdraw_one_coin(_token_amount, int128(i));
}
```

The author's point: the last line `return zap.calc_withdraw_one_coin(_token_amount, int128(i));` is the "$24,000,000 line" — the *virtual price* should have been used instead. The contract calculates the value of its yCRV tokens in terms of its underlying asset (USDC) using the exact market price; when USDC has a higher value in the Y pool (because of the huge buy), `yCrvToUnderlying()` is lower → `underlyingValueFromYCrv()` is lower → `ycrvValue` is lower → `investedUnderlyingBalance()` is lower → `underlyingBalanceWithInvestment()` is lower → `toMint` is higher, so more shares are minted.

---

## Addendum — the registry reproduction in numbers

The registry entry `2020-10-HarvestFinance_exp` reproduces the loop on a mainnet fork at block 11,129,473 against the fUSDC vault `0xf0358e8c3CD5Fa238a29301d0bEa3D63A17bEdBE`:

- Flash-borrows **50,000,000 USDC** and **17,300,000 USDT** from the Uniswap V2 USDC/ETH and USDT/ETH pairs.
- In each of 6 loop iterations: swaps ~17.2M USDT → USDC through the Curve y pool (pushing the vault's `investedUnderlyingBalance` down from ~52.21M to ~51.11M), deposits ~49M USDC to receive ~50,445,459 fUSDC, swaps ~17.31M USDC back → USDT (restoring `investedUnderlyingBalance` to ~52.21M) and withdraws ~49,313,741 USDC.
- Net result of the single PoC transaction: **839,318 USDC** and **554,532 USDT** (≈$1.39M) of profit, with all principal and both flash loans repaid in the same transaction.
