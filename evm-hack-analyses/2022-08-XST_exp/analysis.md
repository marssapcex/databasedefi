# 2022-08 — XSTABLE.PROTOCOL (XST): `skim()` on the XST/WETH pair is treated as a "buy", so the elastic-supply contract rebase-mints 1% of the skim into the pool and the attacker swaps it for 27 WETH

**Incident summary:** **XSTABLE.PROTOCOL** is an **elastic-supply (rebase) "synthetic commodity"** on Ethereum. Its token **XST** is a proxy (`0x91383A15C391c142b80045D8b4730C1c37ac0378`) pointing to logic **`XStable2`** (`0xb276647E70CB3b81a1cA302Cf8DE280fF0cE5799`, Solidity v0.6.12, optimizer 2000 runs), traded in the **Uniswap V2 XST/WETH pair** `0x694f8F9E0ec188f528d6354fdd0e47DcA79B6f2C`. By design, **any "buy" in a supported pool triggers a supply expansion of at least 1% of the buy size**, distributed to all holders **inside the same transaction**. On **8 August 2022** (fork block **15,310,016**) an attacker (`0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` in the PoC; real incident tx `0x873f7c77d5489c1990f701e9bb312c103c5ebcdcf0a472db726730814bfd55f3`) used a **Uniswap V2 WETH/USDT flash swap** (`0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852`) and crucially **`UniswapV2Pair.skim()`**:
- the contract classifies transfers into a supported pool (e.g. WETH→XST and the `skim` payout) as "buys" and **re-mints/rebase-inflates the pool's own XST balance**;
- the **`skim()` transfer of surplus XST out of the pair** is itself counted as a buy → **XST is minted to holders/pool for free** → the pair's XST reserve is inflated while its WETH reserve is fixed, and the attacker **swaps the freshly incremented XST balance back out for 27.13 WETH** (≈$43K at ETH ~$1.6K; SlowMist tracks the loss at ~$26–27K; other trackers list **27.4 ETH / $46.2K**).

The registry's bug class: **"Fee/mint-on-transfer interacting with `UniswapV2Pair.skim()` → permissionless re-minting of the pool's own token reserve, breaking constant-product `k`"**; its "elastic-supply (rebase) accounting abuse — pool-side balance inflation via `skim()` re-classified as a 'buy' that mints new tokens". (Unrelated to the **XSTABLE rugpull** of 9 August 2022 noted elsewhere, where the team pulled ~233 ETH from the pool.) The registry PoC (`2022-08-XST_exp`) nets **27.13 WETH** per exploit; the duplicate registry entry `2022-08-XST_exp2` (`XST_exp2`) is the same exploit (labeled "XSTABLE.PROTOCOL (XST) Exploit — skim-Driven Rebase Mint Inflates Pool Reserves", same contract/pair/tx, fork 15,310,016).

| Field | Value |
|---|---|
| Date | ~8 August 2022 (fork block **15,310,016**; adversarial-analysis tracker dates 2022-08-10) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `XStable2` impl `0xb276647E70CB3b81a1cA302Cf8DE280fF0cE5799` via `XST` proxy `0x91383A15C391c142b80045D8b4730C1c37ac0378` (impl Solidity v0.6.12, optimizer 2000 runs) |
| Victim pool | Uniswap V2 `XST/WETH` pair `0x694f8F9E0ec188f528d6354fdd0e47DcA79B6f2C`; flash source: Uniswap V2 `WETH/USDT` pair `0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852` |
| Attacker (PoC) | `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; tx `0x873f7c77d5489c1990f701e9bb312c103c5ebcdcf0a472db726730814bfd55f3` |
| Attack tx | `0x873f7c77d5489c1990f701e9bb312c103c5ebcdcf0a472db726730814bfd55f3` |
| Loss | **~27.13 WETH** in the PoC (≈**$43K** at $1,600 ETH; reported 27.4 ETH / $46.2K; SlowMist ~$26K) |
| Bug class | Fee/mint-on-transfer interacting with `UniswapV2Pair.skim()` → permissionless re-minting of the pool's own token reserve, breaking constant-product `k` |

## Sources (analysis articles)

1. **SunWeb3Sec / DeFiHackLabs** — *XST_exp* reproduction (2022-08) — <https://github.com/SunWeb3Sec/DeFiHackLabs>
2. **CPMM-Exploiter paper (arXiv 2404.05297)** — *Automated Attack Synthesis for Constant Product Market Makers* — table entry: XST, invariant 2, 2022/08/10, 27.4 ETH, $46.2K — <https://arxiv.org/html/2404.05297v1>
3. **SlowMist Hacked database** — *XSTABLE / XST (2022-08)* — <https://hacked.slowmist.io/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. DeFiHackLabs — "XST_exp" (rewrite)

The attacker (PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`) takes a **Uniswap V2 WETH/USDT flash swap** and interacts with the **XStable2** token's fee/mint-on-transfer logic through the `XST/WETH` pair `0x694f8F9E0ec188f528d6354fdd0e47DcA79B6f2C`:

1. Swaps WETH → XST in the pair — the contract counts this as a **buy in a supported pool**, so it **expands supply by ≥1% of the buy size**, distributed to all holders **within the same transaction**; the pair is a holder.
2. Calls **`pair.skim()`** to harvest the excess XST sitting above the pair's cached reserve; but the `skim` transfer itself is again processed by the contract's transfer hook as a **buy/incoming trade**, minting **new XST to the pool-side balance for free** (the "pool-side balance inflation via `skim()` re-classified as a buy that mints new tokens").
3. `sync()`/`swap()` then converts the **inflated XST reserve** into the pair's WETH — **27.13 WETH** net to the attacker — repaying the flash swap.

---

## 2. CPMM-Exploiter (arXiv 2404.05297) — table entry (rewrite)

The paper's table of CPMM composability bugs found in the DeFiHackLabs dataset lists **XST**: **invariant broken = 2**, **date of exploit 2022/08/10**, **reported loss 27.4 ETH**, **reported loss in USD $46.2K**. The authors' definition: "if the attacker is able to decrease y or increase one's own balance of Y tokens without cost, then the attacker is able to gain more than the expected X tokens… Such vulnerabilities have been exploited to extract significant portions of DEX token balances." XST's rebase-on-buy hook lets the attacker break the pair's `x·y = k` invariant by causing the token contract to **mint pool-side XST** on a `skim`.

---

## 3. SlowMist Hacked database — entry (rewrite)

The SlowMist Hacked database tracks the XSTABLE (XST) incident on Ethereum in August 2022 at roughly **$26K** in loss, with the "contract vulnerability" attack method (same exploit reproduced by the two registry entries `XST_exp` and `XST_exp2`). (Separately, the XSTABLE protocol was rugpulled by its team on 9 August 2022 for ~233 ETH via the Liquidity Reserver `0xdc958664bc528a55723740b2f32f11ca8b601c83` / Stabilizer `0x16a17e12031db06932cd3b2eb7450112b7c91289` — a different event.)

---

## Addendum — the registry reproduction in numbers

The registry entries `2022-08-XST_exp` and `2022-08-XST_exp2` both fork Ethereum at block **15,310,016** and reproduce the same exploit:

- Flash-swap from the **WETH/USDT pair** `0x0d4a11d5EEaaC28EC3F61d100daF4d40471f1852` → **buy** XST at the pair `0x694f8F9E0ec188f528d6354fdd0e47DcA79B6f2C` (rebase mints ≥1% to holders) → **`skim()`** the surplus (the transfer hook treats it as another buy, re-minting to the pool) → **`sync`/`swap`** out **27.13 WETH** (PoC; reported 27.4 ETH / $46.2K; the historical incident drained the pool's WETH).
- Registry notes: `XStable2` v0.6.12+commit.27d51765, optimizer 2000 runs; pair v0.5.16, optimizer 999999 runs; tx `0x873f7c77…55f3`.
