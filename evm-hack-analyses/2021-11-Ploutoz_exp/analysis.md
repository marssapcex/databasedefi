# 2021-11 — Ploutoz Finance: a flash-loaned 1,700× pump of DOP on its own Twindex pair turns a $1,000 loan into 330,710 BUSD of bad debt

**Incident summary:** On **23 November 2021** (PeckShield alert) **Ploutoz Finance**, a lending protocol on BSC, was exploited for about **$365,000** — the attacker's profit — by manipulating the price of its **DOP** (Dollar Online) token. Ploutoz's six `pToken` lending pools (`pCAKE`, `pDOLLY`, `pWETH`, `pBTCB`, `pUSDT`, `pBUSD`) are a fork of **bZx/Fulcrum**: users post collateral and borrow the pool's underlying, with the borrow limit set by the **USD value of the collateral** as reported by a price feed contract (`PriceFeed` at `0xA41BF81be90fe9666CD566A80c85871f41529aed`). For DOP that feed reads the **spot reserves** (`getReserves()`) of the **Twindex DOP/BUSD AMM pair** `0xC789F6C658809eED4d1769a46fc7BCe5dbB8316E` — a single, thin, manipulable source with no TWAP or sanity check. The attacker (whose seed funds came from Tornado Cash) flash-borrowed **1,000,400 BUSD** from a PancakeSwap pair, spent **1,000,000 BUSD** on Twindex to buy **570,234 DOP**, which moved the pair's reserves from `584,267 DOP / 24,535 BUSD` (~0.042 BUSD/DOP) to `14,033 DOP / 1,024,535 BUSD` — a **~1,700×** price pump to **73.0 BUSD/DOP**. At that inflated price, small amounts of DOP were posted as collateral to borrow **85 CAKE, 18,000 DOLLY, 18 WETH, 1.6 BTCB, 89,000 USDT** across the pools; the attacker then sold the 570,625 DOP back to Twindex for 999,872 BUSD, repaid the flash loan (1,002,951 BUSD incl. 0.25% fee), and kept the borrowed assets, swapping them via ParaSwap and PancakeSwap to BNB and passing through Tornado Cash. The registry PoC replays the attack at BSC block **12,886,415** for a net profit of **330,710.47 BUSD** from a starting balance of zero.

| Field | Value |
|---|---|
| Date | 23 November 2021 (PeckShield alert); registry fork block **12,886,415** |
| Chain / block | BSC |
| Vulnerable contracts | Ploutoz `LoanToken` lending pools (bZx/Fulcrum fork) — proxy impl `0x8e9654f15ee934eDab16350E933577E0F9566d27` (Solidity v0.5.17, optimizer 200 runs); price feed `0xA41BF81be90fe9666CD566A80c85871f41529aed` reading the Twindex DOP/BUSD pair |
| Victim pools / collateral | six `pToken` pools (`pCAKE`, `pDOLLY`, `pWETH`, `pBTCB`, `pUSDT`, `pBUSD`); collateral asset **DOP** `0x844FA82f1E54824655470970F7004Dd90546bB28` (v0.6.6) |
| Price source abused | Twindex DOP/BUSD pair `0xC789F6C658809eED4d1769a46fc7BCe5dbB8316E` (spot `getReserves()`) |
| Attacker | EOA `0x2f618493b9ff77d61426e4dbf3b844666a6b315e`; contract `0xcd8206410b55e278a9538071a69ef9e185856d24`; attack tx `0x7fe46c2746855dd57e18f4d33522849ff192e4e26c74835799ba8dab89099457` |
| Loss | **~330,710 BUSD** net profit to the attacker (PeckShield/DeFiHackLabs headline: ~**$365K** of assets drained; protocol loss larger); PoC net **+330,710.47 BUSD** |
| Bug class | Manipulable single-source spot-price oracle → under-collateralized borrow (flash-loan price manipulation) |

## Sources (analysis articles)

1. **PeckShield** — *FlashLoanAlert: Ploutoz Finance exploited*, 23 November 2021 — <https://x.com/peckshield/status/1463113809111896065>
2. **CoinCodeCap** — *Ploutoz Finance Exploited using a Price Oracle Manipulation Hack*, 24 November 2021 — <https://coincodecap.com/ploutoz-finance-exploited>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording is our own), plus source-level detail from the registry's extracted `LoanToken`/`DoppleToken` code.

---

## 1. PeckShield — FlashLoanAlert thread (rewrite)

PeckShield's alert (23 November 2021): the BSC lending protocol **Ploutoz Finance** was attacked, the hacker making a profit of about **$365,000**, while the protocol's loss was larger. The attack was possible because the attacker **manipulated the price oracle of the `$DOP` token**. Specifically, the hacker used the manipulated `$DOP` as collateral to **borrow other assets, including `$CAKE`, `$ETH`, `$BTCB`, etc.** The attacker then swapped the proceeds to BNB through **ParaSwap and PancakeSwap** and sent them to **Tornado Cash**. Notably, the **initial funds for the attack were also withdrawn from Tornado Cash**, i.e. the attacker's wallet was funded through the mixer shortly before the exploit, mirroring the pattern of a professional, privacy-conscious operator.

---

## 2. CoinCodeCap — "Ploutoz Finance Exploited using a Price Oracle Manipulation Hack" (rewrite)

Ploutoz Finance was exploited for a gain of about **$365K** for the hacker. The hack was made possible due to a **price oracle manipulation of `$DOP`**. The protocol's loss was larger than the attacker's realized gain. The hacker leveraged the manipulated DOP as collateral to borrow other assets, including **CAKE, ETH, BTCB**, etc. The initial funds to launch the hack were withdrawn from **Tornado Cash**; the resulting gains were swapped via **ParaSwap and PancakeSwap**, then washed via **Tornado Cash** again.

The attacker was able to drain the liquidity pools using a **flash loan attack** — borrowing from one DeFi platform or service provider and using the borrowed money to interact with smart contracts in a way that manipulates token prices in their favor, draining the project's pool at favorable prices. CoinCodeCap notes that flash loans remain a popular vector: exploits of this kind do not require breaching the system, but demand deep knowledge of how a project's contracts interact with external markets.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-11-Ploutoz_exp` reproduces the attack on a BSC fork at block **12,886,415** (all figures from the PoC trace):

| Step | Action | Result |
|---|---|---|
| 0 | Initial Twindex DOP/BUSD reserves | `584,267 DOP / 24,535 BUSD` → **0.042 BUSD/DOP** |
| 1 | Flash loan from PancakeSwap pair `0x58F876…` via `swap(0, 1,000,400 BUSD, attacker, "X")` | attacker receives 1,000,400 BUSD; `pancakeCall` fires |
| 2 | Pump #1 — swap **1,000,000 BUSD → 570,234 DOP** on Twindex | reserves become `14,033 DOP / 1,024,535 BUSD` → **73.0 BUSD/DOP** (~1,700× pump) |
| 3 | Pump #2 — swap 400 BUSD → 8,841 DOP on a PancakeSwap DOP pair | tops up DOP held; aligns the secondary pair |
| 4a | `pCAKE.borrow(85 CAKE, 50 DOP collateral)` | oracle values 50 DOP at 73.0 → loan approved |
| 4b | `pDOLLY.borrow(18,000 DOLLY, 500 DOP)` | 18,000 DOLLY pulled |
| 4c | `pWETH.borrow(18 WETH, 1,900 DOP)` | 18 WETH pulled |
| 4d | `pBTCB.borrow(1.6 BTCB, 2,000 DOP)` | 1.6 BTCB pulled |
| 4e | `pUSDT.borrow(89,000 USDT, 2,000 DOP)` | 89,000 USDT pulled |
| 5 | Swap 570,625 DOP back to Twindex for **999,872 BUSD** | recovers most of the pump capital; reserves return toward `584,658 DOP / 24,663 BUSD` |
| 6 | Repay flash loan — **1,002,951 BUSD** back to `0x58F876…` | flash loan + 0.25% fee repaid |

Final attacker BUSD balance: **330,710.47** (starting balance 0) → net profit **+330,710.47 BUSD**. There is no whitelist, no TWAP and no per-block manipulation check anywhere on the price path. Registry notes: lending impl Solidity v0.5.17 (optimizer 200 runs), DOP token v0.6.6; live attacker EOA `0x2f618493…15e`, contract `0xcd820641…d24`, attack tx `0x7fe46c27…9457`.
