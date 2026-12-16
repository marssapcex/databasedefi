# 2021-10 — Cream Finance (2nd 2021 exploit): donating yCrv to the yUSD vault doubles `pricePerShare` and lets the attacker borrow $130M against fake collateral

**Incident summary:** On **27 October 2021** Cream Finance's Ethereum v1 markets were drained of **~$130M** in a single transaction — the largest DeFi hack of 2021 at the time and Cream's second (after the August AMP reentrancy) of three 2021 exploits. The root cause was Cream's **`PriceOracleProxy` valuation of `crYUSD`**, which priced the Yearn **yUSD** vault token from its `pricePerShare()` — i.e. the vault's `yCrv` balance divided by `yUSD.totalSupply()`. That number can be moved by **anyone** in one transaction, simply by transferring `yCrv` (the Curve Y-pool LP token: yDAI/yUSDC/yUSDT/yTUSD) **directly to the vault contract**, minting no new yUSD shares and thereby raising the value of every existing share. The attacker used two addresses: **Address A** flash-borrowed **500M DAI** from MakerDAO, minted yUSD through Curve/Yearn, supplied it as crYUSD with a **2B ETH** flash loan (Aave) posted as collateral by **Address B**; then recursively borrowed and re-supplied to build **~$1.5B of crYUSD** and $500M of yUSD. They then redeemed ~$500M of the yUSDVault for yCrv, **dropping yUSD's total supply to ~$8M**, and **donated ~$8M of yCrv straight to the yUSD vault**. `yCrv.balanceOf(yUSD)` doubled to ~16M against 8M supply → **`pricePerShare() ≈ 2`**, and Cream's oracle valued the collateral at ~$3B. Address A then borrowed $2B ETH to repay B's flash loan, unwound yUSD to repay the DAI loan, and used the remaining ~$1B of inflated crYUSD to **borrow and default on everything Cream's Ethereum v1 markets had lendable (~$130M across 68 token types, incl. 2,760+ ETH, 76 BTC).** Yearn later salvaged **$9.42M** of the donated yCrv. The registry PoC replays the core on a fork at block **13,499,797**: `pricePerShare` goes from `1,000,996,623,491,813,646` to `2,001,993,246,983,627,292` (1.001e18 → 2.002e18).

| Field | Value |
|---|---|
| Date | 27 October 2021 (fork block **13,499,797**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `yUSD` Yearn V2 vault `0x4B5BfD52124784745c1071dcB244C6688d2533d3` (vyper 0.2.11, opt 1 run) — *as priced by* Cream's `PriceOracleProxy` for `crYUSD`; Cream Comptroller/Unitroller `0x3d5BC3c8d13dcB8bF317092d84783c2697AE9258`; crYUSD market `0x4BAa77013ccD6705ab0522853cB0E9d453579Dd4` (cTokens: solc 0.5.17) |
| Attacker EOA | `0x24354D31bC9D90F62Fe5f2454709C32049cf866b` (Address B); Address A exploit contract `0x961d2b694d9097f35cfffa363ef98823928a330d` (registry lists `0x38c40427efbAAe566407e4cdE0F2a4017A6Fb04E` as attacking contract in the PoC) |
| Attack tx | `0x0fe2542079644e107cbf13690eb9c2c65963ccb79089ff96bfaf8dced2331c92` |
| Loss | **~$130M** drained from Cream Ethereum v1 markets (incl. 2,760+ ETH, 76 BTC in renBTC/WBTC/HBTC, tens of millions in stables); Yearn recovered **$9.42M** of the donated yCrv |
| Bug class | Manipulable share-price oracle — collateral mispricing via permissionless ERC-20 donation to a Yearn vault |

## Sources (analysis articles)

1. **C.R.E.A.M. Finance** — *C.R.E.A.M. Finance Post Mortem: Flash Loan Exploit Oct 27*, 31 October 2021 — <https://medium.com/cream-finance/post-mortem-exploit-oct-27-507b12bb6f8e>
2. **Rekt** — *Cream Finance — REKT 2*, 28 October 2021 — <https://rekt.news/cream-rekt-2>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. C.R.E.A.M. Finance — "C.R.E.A.M. Finance Post Mortem: Flash Loan Exploit Oct 27" (rewrite)

Dear C.R.E.A.M. community, partners & friends — first, thanks for the support, and to everyone who helped handle this exploit, especially **Yearn**. As communicated earlier, the vulnerability has been patched and only the **Ethereum v1 markets** were impacted; all other C.R.E.A.M. Finance v1 markets and the Iron Bank are safe. The team is working with authorities to trace the attacker and has created a plan to restore funds lost; details of the repayment plan will be disclosed as soon as finalized.

### What happened

This attack was a mix of **economic and oracle exploits**. The attacker flash-borrowed DAI from MakerDAO to create a large amount of yUSD tokens, while simultaneously exploiting the price oracle calculation for the yUSD price through the manipulation of the multi-asset liquidity pool (containing yDAI, yUSDC, yUSDT and yTUSD) on which the price oracle relied. All of this took place in a **single transaction** (`0x0fe25420…`). Having increased the yUSD price per share, the attacker's yUSD position was artificially increased, creating sufficient borrow limit to remove the vast majority of the liquidity from C.R.E.A.M. Ethereum v1 markets.

### How did it happen

Let's start with yUSD and yCrv. **yUSD** is a Yearn vault token whose underlying is **yCrv** (the Curve Y Pool LP token for yDAI/yUSDC/yUSDT/yTUSD). Two addresses, A and B, were involved:

1. Address A flash-borrowed **$500M DAI** and deposited into Curve and the Yearn Vault for yUSD, then supplied the yUSD to get crYUSD.
2. Address B flash-borrowed **$2B ETH** and added it as collateral.
3. Address B borrowed yUSD and supplied yUSD recursively, then transferred all crYUSD to Address A (the ETH collateral allowed the transfer). Address A now had **$1.5B crYUSD** as collateral and $500M yUSD in the address.
4. Address A converted yUSD to yCrv via the withdraw function, leaving $8M yUSD in yCrv: `yCrv.balanceOf(yUSD) ≈ 8m`, `yUSD.totalSupply() ≈ 8m` → `pricePerShare ≈ 1`.
5. Address A transferred **$8M yCrv to the yUSD contract**, leading to an increase in pricePerShare: `yCrv.balanceOf(yUSD) ≈ 16m`, `yUSD.totalSupply() ≈ 8m` → **`yUSD.pricePerShare() ≈ 2`**.
6. Thus the collateral value in Address A doubled and became **$3B**.
7. Address A borrowed $2B ETH from C.R.E.A.M. Ethereum v1 to repay B's debt from step 2, and unwrapped yUSD to repay the DAI flash loan from step 1.
8. Address A borrowed all the liquidity from C.R.E.A.M. Ethereum v1 markets with the rest of the collateralized **~$1B crYUSD**.

### Actions taken

All interactions with Ethereum v1 markets were suspended; crTokens on those markets are locked and cannot be transferred. **Yearn Finance salvaged $9.42 million** the attacker "donated" to the yUSD vault to manipulate pricePerShare, to be returned to the C.R.E.A.M. multisig. The key vulnerability lies in the **price calculation of a wrappable token**; supply/borrow of all wrappable tokens — including all PancakeSwap LP tokens — was stopped.

### Impact & repayment

The attacker removed **~$130m USD** worth of tokens from C.R.E.A.M. Ethereum v1 markets. A partial repayment will be announced. A **10% bug bounty** is offered for the return of funds.

---

## 2. Rekt — "Cream Finance — REKT 2" (rewrite)

Cream Finance has been hacked **again** for ~$130 million — position number three on the leaderboard, the second entry for Cream, and ten positions in total for the Yearn ecosystem. Rekt's piece frames the hack around the size of the Yearn ecosystem and its track record: "all DeFi degenerates are aware of the risks, but we can't ignore this track record."

**Exploiter wallets:** Address A `0x961d2b69…a330d`, Address B `0x24354d31…866b`. The hacker took advantage of a **pricing vulnerability by repeatedly lending and borrowing flash-loaned funds across two addresses**, accumulated yUSDVault-collateralised crYUSD, manipulated the price of the underlying yUSDVault token to double the collateral value, and finally drained Cream's lending vaults. A full table of the stolen funds — including over **2,760 ETH**, **76 BTC** in renBTC/WBTC/HBTC, and tens of millions in stablecoins and other tokens — was published by SlowMist.

Using Address A, the attacker took a **500M DAI** flash loan from MakerDAO, deposited into Curve's yPool for yDAI, which was used to mint yUSD, and deposited the yUSD into Yearn's yUSD strategy. Using yUSDVault tokens from Yearn as collateral on Cream, the attacker could mint **~$500M of crYUSD**. With Address B, the hacker took an **AAVE flash loan worth $2B in ETH** as collateral on Cream, which allowed borrowing a further ~$500M of yUSD, deposited again to mint crYUSD. The two accounts then looped deposit/borrow with B transferring ~$500M in yUSDVault tokens to A each time, until A held **~$1.5B crYUSD and ~$500M yUSDVault**.

The attacker then exploited Cream's internal **`PriceOracleProxy`** for yUSDVault tokens. The price of yUSDVault depends on its `pricePerShare`, defined as the vault's yUSD balance ÷ `yUSDVault.totalSupply()`. By redeeming ~$500M yUSDVault for the underlying yUSD, the attacker reduced the vault's total supply to just **$8M**; combining that depletion with a deposit of ~$8M in yUSD into the vault led Cream to raise the value of yUSDVault shares by roughly **2×**. Cream now saw Address A as holding **$3B crYUSD** in collateral; $2B of that was withdrawn in ETH to repay B's flash loan while ~$500M of yUSD redeemed from the yUSDVault paid off A's DAI loan. The **$1B left over was more than enough to drain Cream's $130M of lendable assets.**

Funds were then pulled from the exploit contract back to the wallet `0x24354d31…866b`, which had been **funded by Tornado Cash ~30 minutes before the attack** in two transactions. The hacker has been using **renBridge** to send funds to BTC and added over $40M CRETH2 in single-sided liquidity to Uniswap's ETH–CRETH2 pool, presumably attempting to offload as much as possible. A message was left in the main exploit transaction's input data: *"aave lucky, iron bank lucky, cream not. ydev : incest bad, dont do"*. In Mudit Gupta's "Observations and Theories", he argued the hacker(s) were experienced DeFi developers rather than an average black-hat.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-10-Cream_2_exp` replays the core manipulation on a mainnet fork at block **13,499,797**:

- The USD value of `crYUSD` is read from Yearn's `yUSD` vault `pricePerShare`; the PoC's trace shows the delegatecall returning **`1,000,996,623,491,813,646`** before the donation ("pricepershare start : 1") and **`2,001,993,246,983,627,292`** after the yCrv transfer ("pricepershare end : 2") — a clean doubling.
- Working capital in the PoC: **500M DAI** (MakerDAO flash loan) and **524,102 WETH** (Aave flash loan), both repaid in-transaction; exploited contracts: `yUSD` `0x4B5BfD…3d3` (vyper 0.2.11), crYUSD `0x4BAa7701…9Dd4`, Comptroller `0x3d5BC3c8…9258`, attacker EOA `0x24354D31…866b`.
- Registry note on the transaction hash: `0x0fe2542079644e107cbf13690eb9c2c65963ccb79089ff96bfaf8dced2331c92` is the **Oct-27 yUSD attack** transaction. The registry's older `2021-08-Cream_exp` folder also prints this hash in its "Attack tx (incident)" row, but that August incident (AMP reentrancy) is actually the 17-transaction set beginning `0x00167456…`; the hash belongs to this entry.
- Registry loss figure **~$130M**; the PoC's own residual balances are aggregated at Oct-2021 prices. Yearn recovered $9.42M of the donated yCrv.
