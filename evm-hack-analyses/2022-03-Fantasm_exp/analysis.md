# 2022-03 — Fantasm Finance: `mint()` never required any FTM input, so FSM-only deposits minted xFTM for free and drained ~$2.62M

**Incident summary:** **Fantasm Finance** is a synthetic-asset protocol on **Fantom** in which users deposit collateral (FTM and **FSM**) to mint the fractional-algorithmic synthetic **xFTM**. On **9 March 2022** (≈13:50–14:00 UTC) an attacker exploited a **flaw in the error-checking code of the protocol's mint function**: `Pool.mint` was supposed to require a minimum amount of **FTM** input when minting xFTM, but the check was missing — a transaction sending **only FSM and no FTM** was accepted. The attacker deployed contract `0x944b58c9b3b49487005cead0ac5d71c857749e3e` and repeatedly: **minted xFTM by inputting only FSM without any FTM → `collect()`-ed the xFTM → sold xFTM for FTM → bought more FSM and repeated** with ever-larger amounts (the attacker started with ~50 FTM and swapped **over 2.8 million xFTM** in total). CertiK notes the mint formula in `calcMint` — `_xftmOut = (_fantasmIn * _fantasmPrice * COLLATERAL_RATIO_MAX * (PRECISION - mintingFee)) / PRECISION / (COLLATERAL_RATIO_MAX - collateralRatio) / PRICE_PRECISION` — and says that because of a **decimal error** the `_xftmOut` is bigger than it should be. The attacker sold all FTM for ETH and bridged it to Ethereum via **Celer Bridge**: total exploited **1008.498875252390151 ETH (~$2,622,097)**, then sent to **Tornado Cash** (`0x47091E015b294B935BAbDA2d28aD44e3Ab07ae8D`). The team **white-hacked 935,415 FTM** from the protocol themselves once alerted, to refund XFTM holders via a snapshot at block **32,970,600**; fees (174,327.763 FTM) were distributed to FSM stakers/lockers; and the protocol relaunched with a new token. XFTM fell 82.28% within 24 hours. The registry PoC (fork block **32,971,742**) shows the decimal/precision expression minting **27,808,380,491,957,617,661,247 xFTM (~27,808 xFTM) for 100 FSM**.

| Field | Value |
|---|---|
| Date | 9 March 2022, ~01:50:20 PM UTC (fork block **32,971,742**) |
| Chain / block | Fantom (+ BNB Chain and Ethereum for funding/laundering) |
| Vulnerable contract | Fantasm `Pool` — `0x880672AB1d46D987E5d663Fc7476CD8df3C9f937`; xFTM token `0xfBD2945D3601f21540DDD85c29C5C3CaF108B96F` |
| Attacker | exploit contract `0x944b58c9b3b49487005cead0ac5d71c857749e3e`; ETH/Tornado cash-out `0x47091E015b294B935BAbDA2d28aD44e3Ab07ae8D` |
| Attack tx | BSC funding txs `0x11407dd1…3133`, `0xeffe3e64…6f28`; BSC→Fantom via Celer `0x2b5f6177…e007` |
| Loss | **1008.498875252390151 ETH ≈ $2,622,097** (over 2.8M xFTM minted/sold); team white-hacked 935,415 FTM for a snapshot refund |
| Bug class | Decimal/precision error — `Pool.mint` computes `_xftmOut` with the wrong decimal scaling and a missing minimum-FTM-input check, so the attacker receives far more xFTM than the FSM deposited should yield; the excess is then `collect()`-able. |

## Sources (analysis articles)

1. **Fantasm Finance** — *Fantasm Finance Post Mortem: Exploit 09 March 2022*, 10 March 2022 — <https://medium.com/@fantasmfinance/fantasm-finance-post-mortem-exploit-09-march-2022-daf48ead016f>
2. **CertiK** — *Fantasm Finance* incident analysis, March 2022 — <https://www.certik.com/resources/blog/fantasm-finance>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Fantasm Finance — "Fantasm Finance Post Mortem: Exploit 09 March 2022" (rewrite)

The team apologised for the exploit which occurred on 9 March 2022 and thanked everyone who helped handle the event and fix the vulnerability; the vulnerability was patched and the newly committed code shared with the auditor.

### What happened

On **March 09, starting at approximately 02:00 p.m. UTC**, Fantasm became aware of suspicious transactions related to the protocol which resulted in a **loss of $2.62M**. Forensic analysis of the exploiter's actions:

**BNB Chain**
1. The exploiter got funds from BNB Chain via Tornado Cash (txs `0x11407dd1…` and `0xeffe3e64…`).
2. Swapped BNB to USDC via PancakeSwap (`0xe47bd667…`).
3. Bridged USDC to Fantom via **Celer Bridge** (`0x2b5f6177…`).

**Fantom Chain**
4. Received USDC from Celer Bridge.
5. Received FTM from a faucet.
6. Swapped USDC for more FTM.
7. Deployed a contract `0x944b58c9b3b49487005cead0ac5d71c857749e3e` to trigger the exploit. That contract exploited the error in Fantasm's `Pool` contract where **the developer missed the condition checking for the minimum amount of input FTM when minting XFTM**.
8. The contract repeatedly performed: (i) mint XFTM by inputting only FSM without any FTM; (ii) collect XFTM; (iii) sell XFTM to FTM; (iv) buy more FSM and repeat step one to get a larger amount of FTM.
9. Eventually sold all FTM for ETH and bridged the ETH to Ethereum via Celer Bridge: **1008.498875252390151 ETH (~$2,622,097)**.

**Ethereum Chain**
10. The exploiter used **Tornado** (`0x47091E015b294B935BAbDA2d28aD44e3Ab07ae8D`) to siphon the stolen funds.

**Forensic analysis:** the exploiter acquired 2 BNB from Tornado Cash on BSC — implying two deposits of 1 BNB each a short time earlier; the team tracked the BSC addresses that deposited 1 BNB yesterday, noting one `0x1e9f656b…` was created the previous day and received 2.3 BNB from the Binance hot wallet.

**Repayment plan:** (1) accumulated FTM fees distributed to FSM stakers and lockers starting 11 March 2022 9 AM UTC; (2) **935,415 FTM white-hacked by the team** returned to XFTM holders via a snapshot at block **32,970,600**; (3) relaunch with a new token, airdropped to XFTM and FSM holders/LPs/stakers/lockers by snapshot; (4) all FSM farms stopped emitting and no more XFTM could be minted. A further 174,327.763 FTM in accumulated protocol fees would go to FSM stakers as the only feasible distribution path. 10% bug bounty offered for returning funds.

---

## 2. CertiK — "Fantasm Finance" incident analysis (rewrite)

**TL;DR:** On **March 9 2022, at 01:50:20 PM +UTC**, Fantasm Finance's collateral reserve pool was exploited for **~$2.62M**. The attacker was able to mint more XFTM tokens than anticipated and swapped all the tokens to ETH via Tornado Cash.

**Event summary.** Fantasm Finance announced on Twitter on March 9, 2022 that its collateral reserve had been exploited. Fantasm Finance is a DeFi project aimed at developing synthetic tokens for the Fantom ecosystem; FTM is Fantom's native token and one of the tokens used as collateral backing on Fantasm.

The hack took advantage of a flaw in the **error-checking code of the protocol's mint function**. The attacker performed a transaction that sent **only FSM tokens and no FTM tokens**. The incorrect error-checking code permitted the transaction, allowing the attacker to **mint XFTM tokens without depositing any FTM**. The hacker could mint XFTM (a representation of Fantom's FTM on Fantasm) using a small amount of FSM. The hackers started with **50 FTM**, gradually using larger amounts to swap **over 2.8 million XFTM** in total. The stolen funds were swapped for over **1,007 ETH (~$2.62 million)** and passed through Tornado Cash. All funds in the pool were withdrawn using the same method by the deployer, which Fantasm developers said in a follow-up tweet was partly **"white hacked"**; they would compensate affected users by distributing accumulated FTM fees to FSM stakers.

**Attack technical analysis** (per Fantasm's post-mortem): BNB Chain → Tornado funding → PancakeSwap BNB→USDC → Celer Bridge to Fantom → USDC→FTM → deploy `0x944b58…` → repeatedly mint XFTM with only FSM, collect, sell to FTM, buy more FSM → sell FTM for ETH → bridge to Ethereum → Tornado (`0x47091…`).

**Contract vulnerability analysis.** In function `calcMint`, the contract uses the following formula:

```
_xftmOut = (_fantasmIn * _fantasmPrice * COLLATERAL_RATIO_MAX * (PRECISION - mintingFee))
          / PRECISION / (COLLATERAL_RATIO_MAX - collateralRatio) / PRICE_PRECISION;
```

Due to the **decimal error**, the `_xftmOut` is **bigger than it is supposed to be**.

**Profit and assets tracing.** The attacker gained about **1,000 ETH**, all transferred to `0x47091…` on Ethereum and sent to the Tornado proxy. **Conclusion:** the exploit was made possible by incorrect error-checking code within the project's smart contract; the attacker minted XFTM for a fraction of their true value and sold them back to drain value from the project. XFTM fell **82.28%** within 24 hours of the exploit.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Fantasm_exp` reproduces the bug on a Fantom fork at block **32,971,742**:

- Depositing **100 FSM** into the Fantasm `Pool` `0x880672AB1d46D987E5d663Fc7476CD8df3C9f937` returns **27,808,380,491,957,617,661,247 xFTM** (≈ 27,808 xFTM) — the decimal-miscalculated `_xftmOut` from `calcMint` — which is then `collect()`-able against the pool's collateral.
- Live impact: **1008.498875252390151 ETH ≈ $2,622,097**; exploit contract `0x944b58c9b3b49487005cead0ac5d71c857749e3e`; white-hacked **935,415 FTM**; snapshot block **32,970,600**; xFTM `0xfBD2945D3601f21540DDD85c29C5C3CaF108B96F`.
