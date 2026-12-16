# 2022-04 — DEUS Finance DEI: a flash-loaned 143.2M USDC swap skews the DEI/USDC pool, the Muon oracle prints an inflated DEI price, and `DeiLenderSolidex` lends 17.2M DEI against 71k DEI of collateral

**Incident summary:** **DEUS Finance** (Fantom) runs the synthetic stablecoin **DEI** (pegged 1:1 to USD, backed partially by USDC) with a lending market **`DeiLenderSolidex`** (`0x8D643d954798392403eeA19dB8108f595bB8B730`) and a DEI/USDC **Solidly-style BaseV1 pair** (`0x5821573d8F04947952e76d94f3ABC6d7b43bF8d0`). The protocol used the **Muon oracle**, which computes a **volume-weighted average price (VWAP)** from swaps in the Solidly USDC/DEI pool. On **28 April 2022** (02:40 UTC) an attacker — funded from Tornado Cash, 2M USDC bridged to Fantom via Multichain — exploited it in two stages:
1. **Four minutes before the main attack**, a separate transaction "faked" a swap of ~**2M USDC to 100k DEI** to set up the oracle;
2. **Main attack:** flash-borrowed **143,200,000 USDC**, **swapped it to 9,547,716 DEI** via the sAMM-USDC/DEI pool, which made DEI **extremely expensive** in the manipulated pool, and used the skewed price to **borrow 17,246,885 DEI** from `DeiLenderSolidex` with just **71,436 DEI collateral**, repaid the flash loan and **kept ~$13.4M**. Tx `0x39825ff84b44d9c9983b4cff464d4746d1ae5432977b9a65a92ab47edac9c9b5`.

Funds were bridged to Ethereum and laundered via **Tornado Cash**. The DEUS token fell ~16.5% in 24 hours; the team said **user funds were safe** (no liquidations) and **paused DEI lending**. This was the **second** DEUS exploit in two months — the first, on **15 March 2022**, was a similar flash-loan Muon-oracle manipulation on the same pool that cost ~**$3M** (200,000 DAI + 1,101.8 ETH; funds through Tornado Cash). (A third DEUS exploit followed in **May 2023**, a `burnFrom` parameter-reversal bug in DEI worth ~$6.4–6.5M across Arbitrum/BSC/Ethereum.) **The registry's bundled PoC (`2022-04-deus_exp`, Fantom fork block 37,093,708) abstracts away the real flash loan**: it pranks the fUSDC owner (`0xC564EE9f21Ed8A2d8E7e76c085740d5e4c5FaFbE`) and calls the privileged **`Swapin(bytes txhash, address to, uint256 amount)`** mint on Fantom USDC (`0x04068DA6C83AFCFA0e13ba15A6696662335D5B75`) to mint **150,000,000 USDC** out of nothing, then walks the exact live flow — see the Addendum.

| Field | Value |
|---|---|
| Date | 28 April 2022, 02:40 UTC (fork block **37,093,708**) |
| Chain / block | Fantom (chainId 250) |
| Vulnerable contracts | DEI./USDC BaseV1 pair `0x5821573d8F04947952e76d94f3ABC6d7b43bF8d0` (price source for the Muon VWAP oracle); `DeiLenderSolidex` `0x8D643d954798392403eeA19dB8108f595bB8B730` (borrow with manipulated collateral price). PoC target: fUSDC `0x04068DA6C83AFCFA0e13ba15A6696662335D5B75` `Swapin` mint; downstream DEI mint `ISSPv4` `0xbe9dE5747317F27f9A39ea5924ed4c51b34fB0d1`, `LpDepositor` `0x26E1A0d851CF28E697870e1b7F053B605C8b060F` |
| Attacker | `0x6334Ab…` (PeckShield/Rekt); PoC contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496`; pranked fUSDC owner `0xC564EE9f21Ed8A2d8E7e76c085740d5e4c5FaFbE` |
| Attack tx | `0x39825ff84b44d9c9983b4cff464d4746d1ae5432977b9a65a92ab47edac9c9b5` (live); PoC `Swapin` txhash argument `0x33e48143c6ea17476eeabfa202d8034190ea3f2280b643e2570c54265fe33c98` |
| Loss | **~$13.4M** (live, 28 Apr 2022); first exploit ~$3M (15 Mar 2022); registry PoC: 150M USDC minted via `Swapin` → **581,923.74 USDC + 14.78M DEI** net (~$1.3M in the PoC's ledger) |
| Bug class | Oracle manipulation (Solidly pool VWAP) — flash-loan-swapped pool price used as DEI collateral price in `DeiLenderSolidex.borrow`; plus, in the registry PoC, a centrally-mintable "stablecoin" (`Swapin` privileged mint) feeding a DEI mint + LP + lending stack that performs no independent collateral-provenance check |

## Sources (analysis articles)

1. **Rekt** — *Deus DAO — REKT 2*, 28 April 2022 — <https://rekt.news/deus-dao-rekt-2>
2. **CoinDesk** — *How Deus Finance Was Exploited for $13.4M on Fantom*, 28 April 2022 — <https://www.coindesk.com/tech/2022/04/28/how-deus-finance-was-exploited-for-134m-on-fantom>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own).

---

## 1. Rekt — "Deus DAO — REKT 2" (rewrite)

**Deus DAO dealt double damage.** On 15th March, the project's users were liquidated for a total of **$3M**. In an unfortunate sequel, the protocol has now lost a further **$13.4M**. Deus DAO recognised the exploit stating that: 1. **User funds are safe. No users were liquidated**; 2. **DEI lending has been temporarily halted**; 3. **$DEI peg has been restored.**

This attack used a similar technique to the first — oracle manipulation to inflate the value of DEI collateral — however this time the process was more complex. The **Muon oracle** monitors transactions within the **Solidly USDC/DEI pool** to calculate a **Volume Weighted Average Price (VWAP)**. Four minutes before the main attack transaction, a separate transaction was able to "fake" a swap of **~2M USDC to 100k DEI**. The funds necessary to finance this manipulation were initially withdrawn from **Tornado Cash** before being sent on to the exploiter's address, swapped for **$2M USDC** and then sent via **Multichain** to Fantom. The main takeaway, based on the whitehackers' analysis, is to change Muon VWAP pricing to filter out obscure swaps and use multiple data sources.

After having prepared the Muon oracle, at **02:40 UTC** the main attack targeted the USDC/DEI pool used by the lending contract as an on-chain oracle for DEI, using the same process as before:
1. **Flashloan 143,200,000 USDC**;
2. **Swap 143,200,000 USDC to 9,547,716 DEI** via `sAMM-USDC/DEI_USDC_DEI` (so DEI becomes extremely expensive);
3. With **71,436 DEI** as collateral, the attacker **borrows 17,246,885 DEI** from `DeiLenderSolidex` due to the manipulated price in step 2;
4. **Repay the flashloan** with **~$13M as hack profit**.

---

## 2. CoinDesk — "How Deus Finance Was Exploited for $13.4M on Fantom" (rewrite)

Decentralized finance protocol **Deus Finance** was exploited for the second time in two months, with the attacker gaining **more than $13.4 million** in early Asian hours, security researchers at **PeckShield** said. The exploit occurred on the **Fantom Network**. The attacker used a **flash loan to trick the way Deus's smart contracts read data on the platform's liquidity pools**. This allowed the attacker to artificially inflate the value of some assets, borrow funds and make a profit after repaying the loan. PeckShield said the total losses to the protocol could be much higher.

The Deus ecosystem comprises two tokens: **DEUS** (governance) and **DEI**. Minting DEI, a stablecoin pegged 1:1 to the U.S. dollar, burns DEUS, and redeeming DEI mints DEUS. Thursday's exploit was the second in two months on the protocol, which was attacked in a similar manner in March for **$3 million**. Using the flash loan, Deus's attackers were able to temporarily manipulate prices on a liquidity pool consisting of **USDC and DEI**, and use the manipulated DEI price to borrow and drain the pool. The attackers took out a flash loan of over **143 million USDC** and used it to swap **9.5 million DEI**, causing the price of DEI to suddenly become more expensive than the usual exchange rate of $1. The attacker then used some **71,000 DEI** to borrow over **17.2 million DEI** using the manipulated prices. The flash loan was then repaid, and the attacker **pocketed $13.4 million**. DEUS prices fell **16.5%** in the past 24 hours.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-deus_exp` reproduces the exploit on a **Fantom fork at block 37,093,708**, but obtains the attacker's capital differently: instead of the flash loan it **pranks the fUSDC owner** `0xC564EE9f21Ed8A2d8E7e76c085740d5e4c5FaFbE` and calls **`fUSDC.Swapin(bytes txhash, address to, uint256 amount)`** — the owner-gated bridge-mint (`0x04068DA6…`), nominally used to mirror L1 USDC deposits — minting **150,000,000 USDC** out of `0x0` (txhash argument `0x33e48143…3c98`). From there it walks the same DEUS lending stack:

1. `sspv4.buyDei(1_000_000 USDC)` → mints **1,000,000 DEI** at the on-chain collateral ratio **800,000 ppm = 80%** (`ISSPv4` `0xbe9dE574…`);
2. `router.addLiquidity(DEI, USDC)` into the DEI/USDC BaseV1 pair (`0x5821573d…`) → **927,698,034,221,650,769 LP**;
3. `LpDepositor.deposit(lpToken)` (`0x26E1A0d8…`) → `DepositToken` receipt → `DeiLenderSolidex.addCollateral` locks it as borrow collateral;
4. `router.swapExactTokensForTokensSimple(143,200,000 USDC → DEI)` → **9,425,359,003,112,343,047,431,767 DEI** (the same 143.2M USDC swap that in the live attack was the flash-loan leg), pushing the on-chain DEI/USD oracle reading to `20,824,251,961,275,304,317,088,252`;
5. `DeiLenderSolidex.borrow(17_246_885_701_212_305_622_476_302 DEI, …)` — **17,246,885.70 DEI** borrowed at the skewed price (the exact live incident figure), after the Solidex/Schnorr price-feed signature verifies;
6. swaps DEI back to **145,747,418,738,185 USDC**, repays the 150M "principal" via `usdc.transfer(owner_of_usdc, 150_000_000 USDC)`, and keeps **581,923.74 USDC + ~14.78M DEI** residual.

PoC Solidity 0.8.10, `evm_version = cancun`; registry notes no `sources/` were bundled (snippets reconstructed from traces and public ABIs).
