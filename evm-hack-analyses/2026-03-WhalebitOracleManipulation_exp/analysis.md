# 2026-03 — WhalebitOracleManipulation: Whalebit Oracle Manipulation Exploit — Spot-Priced Level Staking Round-Trips a Manipulable Algebra Pool

**Incident summary:** 1. Whalebit sells fixed-size "levels". A user calls staking.deposit(level) and pays a *fixed* CES sticker amount for that level (level 12 = 6,426.84 CES, returned by levels.getPriceForLevel(12) at output.txt:168). Internally the staking contract does not credit the user with that fixed CES amount — it converts the deposit into a price-denominated "level balance" using the Whalebit pricer (getPrice() / getActualPrice()), and on withdrawal it converts that balance back into CES at the then-current price. 2. The pricer reads the CES/USDT Algebra pool's spot price. Both pricer.getPrice() and pricer.getActualPrice() ultimately read algebraPool.globalState() (the instantaneous sqrtPriceX96) — see the getActualPrice → globalState chain at output.txt:201-209. The "average price" leg (getAveragePrice(120)) is itself derived from getSingleTimepoint(0)/getSingleTimepoint(300) reads of the *same* pool's current state (output.txt:191-205), so it is not a protective TWAP — it tracks the spot price within the transaction. 3. Deposit high, manipulate down, withdraw low. The attacker, inside a flash

**Loss: 9,745.17 CES net intra-transaction profit (150,701.56 − 140,956.39 CES), drained out of Whalebit's level-staking pricer; the operation is value-equivalent to the public ~$824K incident report. CES token: 0x1Bdf71EDe1a477.** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation**.

| Field | Value |
|---|---|
| Date | Polygon (chainId 137) / fork block 84,938,871 / March 2026 |
| Chain / block | Polygon (chainId 137) / fork block 84,938,871 / March 2026 |
| Vulnerable contract | Whalebit staking logic 0x9153e149b0d90dEA634ED9f7DF6ff71C2109B654 behind entry proxy 0x40465755EB5846d655bBcC8C186A477469f9Ce36; pricer impl 0x0729eA061132bCD76F420F9139af8957b41B90cb (proxy 0xB5ea1d17…) |
| Victim / pool | CES/USDT Algebra (QuickSwap v3) pool — 0xD3A9331A654444F9fe7DdbaEC6678C2Dc9113197 (also the CES/USDT flash-lender 0x296b95DD…) |
| Attacker | 0xe66b37DE57b65691B9f4Ac48DE2c2b7be53C5c6F |
| Attacker contract | 0xb5a8d7a37d60aa662f4dc9b3ef4c32a3fe21fadf (PoC redeploys equivalent logic as WhalebitExploit) |
| Attack tx | 0x5d54fa839821e370b020d13a9b11b6f4f8cadc4eaed0a404ea17ad1bd725dbde |
| Loss | 9,745.17 CES net intra-transaction profit (150,701.56 − 140,956.39 CES), drained out of Whalebit's level-staking pricer; the operation is value-equivalent to the public ~$824K incident report. CES token: 0x1Bdf71EDe1a4777dB1EebE7232BcdA20d6FC1610 |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-WhalebitOracleManipulation_exp/WhalebitOracleManipulation_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-WhalebitOracleManipulation_exp" (rewrite)

1. Whalebit sells fixed-size "levels". A user calls staking.deposit(level) and pays a *fixed* CES sticker amount for that level (level 12 = 6,426.84 CES, returned by levels.getPriceForLevel(12) at output.txt:168). Internally the staking contract does not credit the user with that fixed CES amount — it converts the deposit into a price-denominated "level balance" using the Whalebit pricer (getPrice() / getActualPrice()), and on withdrawal it converts that balance back into CES at the then-current price. 2. The pricer reads the CES/USDT Algebra pool's spot price. Both pricer.getPrice() and pricer.getActualPrice() ultimately read algebraPool.globalState() (the instantaneous sqrtPriceX96) — see the getActualPrice → globalState chain at output.txt:201-209. The "average price" leg (getAveragePrice(120)) is itself derived from getSingleTimepoint(0)/getSingleTimepoint(300) reads of the *same* pool's current state (output.txt:191-205), so it is not a protective TWAP — it tracks the spot price within the transaction. 3. Deposit high, manipulate down, withdraw low. The attacker, inside a flash

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-WhalebitOracleManipulation_exp`: loss 9,745.17 CES net intra-transaction profit (150,701.56 − 140,956.39 CES), drained out of Whalebit's level-staking pricer; the operation is value-equivalent to the public ~$824K incident report. CES token: 0x1Bdf71EDe1a4777dB1EebE7232BcdA20d6FC1610; date Polygon (chainId 137) / fork block 84,938,871 / March 2026.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation`.
