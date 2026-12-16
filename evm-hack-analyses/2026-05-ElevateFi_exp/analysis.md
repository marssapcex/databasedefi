# 2026-05 — ElevateFi: ElevateFi Exploit — Fixed-USD Staking Packages Priced from Spot DAI/EFI Reserves

**Incident summary:** 1. ElevateFi's staking implementation lets a user open a *fixed-USD* package (e.g. package 7 = $25,000) by calling stakeEFI(packageId) (Staking_Implementation.sol#L1575-L1610). The contract reads the *current* EFI price from a Uniswap-V2 pair and burns ceil(packageUsd / price) EFI from the staker, then mints the same EFI into the vault as principal. 2. The price comes from getPriceUSD() (#L1471-L1479), which is raw spot: resD * 1e18 / resE straight off pricePair.getReserves(). No TWAP, no sanity bound, no oracle. Whoever controls the pair's instantaneous reserves controls the EFI price the staking contract believes. 3. The reward accounting is denominated in the fixed USD value of the package, *not* in the EFI deposited. _createV4StakeEntry credits activeRewardUsdRate[user] += stakeUsd * ratePpm (#L1641). Package 7 pays ratePpm = 10000 = 1% of $25,000 per epoch = $250/epoch/package, regardless of how little EFI was actually deposited. 4. So the attack is a two-sided price game. With the EFI spot price pumped ~1,100×, $25,000 of "package value" costs only 7.0512 EFI (output.txt:120).

**Loss: ~$16,000 — 6,264.86 EFI paid out of the ElevateFi staking vault (asserted profit 6264864558928525376422 wei).** Bug class: **vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | Polygon / fork at 87,132,216 (claim at 87,132,251) / May 2026 |
| Chain / block | Polygon / fork at 87,132,216 (claim at 87,132,251) / May 2026 |
| Vulnerable contract | Staking_Implementation — 0xcDdc83A34FC9A7B9e6b1dF7c14B585cf73283174 |
| Victim / pool | ElevateFi staking vault proxy — 0x816EC92012e61269dcFe72188fe6d2352dEFCe74 (impl 0x13fe99b0889472ccd4ca5e414e69900ac4614e50) |
| Attacker | 0x7abD3f84E28f49f8F3d64Fa21981fA36E4Fb37f0 |
| Attacker contract | EIP-7702 authorised code 0x0511889ef593412386a889a3b7e3327cbc81f19e (execution from the attacker EOA itself) |
| Attack tx | 0x2bd7213a764dd93d18dedeca7f4e0cf5c3cdce1739d79b53e41b72ec9efed87e |
| Loss | ~$16,000 — 6,264.86 EFI paid out of the ElevateFi staking vault (asserted profit 6264864558928525376422 wei) |
| Bug class | vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-ElevateFi_exp/ElevateFi_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-ElevateFi_exp" (rewrite)

1. ElevateFi's staking implementation lets a user open a *fixed-USD* package (e.g. package 7 = $25,000) by calling stakeEFI(packageId) (Staking_Implementation.sol#L1575-L1610). The contract reads the *current* EFI price from a Uniswap-V2 pair and burns ceil(packageUsd / price) EFI from the staker, then mints the same EFI into the vault as principal. 2. The price comes from getPriceUSD() (#L1471-L1479), which is raw spot: resD * 1e18 / resE straight off pricePair.getReserves(). No TWAP, no sanity bound, no oracle. Whoever controls the pair's instantaneous reserves controls the EFI price the staking contract believes. 3. The reward accounting is denominated in the fixed USD value of the package, *not* in the EFI deposited. _createV4StakeEntry credits activeRewardUsdRate[user] += stakeUsd * ratePpm (#L1641). Package 7 pays ratePpm = 10000 = 1% of $25,000 per epoch = $250/epoch/package, regardless of how little EFI was actually deposited. 4. So the attack is a two-sided price game. With the EFI spot price pumped ~1,100×, $25,000 of "package value" costs only 7.0512 EFI (output.txt:120).

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-ElevateFi_exp`: loss ~$16,000 — 6,264.86 EFI paid out of the ElevateFi staking vault (asserted profit 6264864558928525376422 wei); date Polygon / fork at 87,132,216 (claim at 87,132,251) / May 2026.
- Registry classes: `vuln/oracle/spot-price · vuln/oracle/price-manipulation · vuln/logic/price-calculation`.
