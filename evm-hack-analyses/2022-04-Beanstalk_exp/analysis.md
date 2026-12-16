# 2022-04 — Beanstalk Farms: a $1B flash loan buys 67% of Stalk, and the `emergencyCommit` proposal self-executes the treasury drain

**Incident summary:** **Beanstalk Farms** is a credit-based algorithmic stablecoin protocol on Ethereum whose governance token is **STALK**, earned by holding LP tokens (**BEAN3CRV-f**, **BEAN3LUSD-f**). STALK grants voting power, and a proposal (**BIP**) could be executed by the `emergencyCommit` path if it reached a **super-majority of ⅔** of the voting power. On **17 April 2022 at 12:24 UTC**, an attacker took out **~$1 billion in flash loans from Aave** (DAI, USDC, USDT) and used them to accumulate enough BEAN/LP assets to capture **over 67% of the voting power**:
- bought **32 million BEAN** from Uniswap V2 (~$6.38M), **11M LUSD** from SushiSwap, and flash-borrowed **150M USDT, 500M USDC, 350M DAI**;
- added **964M 3CRV** to mint **795M BEAN3CRV-f** and added **32M BEAN + 265M LUSD** to mint **58.9M BEAN3LUSD-f**;
- converted those LP tokens into **Stalk** for **>67%** of the vote.

With that voting power, the attacker **proposed and executed** two BIPs the same day (issued 18 April in some reports): **BIP-18** executed malicious calldata through the protocol's governance, draining the Silo; **BIP-19** sent **$250,000 of BEAN** to the **Ukraine crisis donation address**. The `emergencyCommit` function let the attacker **bypass the normal proposal lifecycle** and execute BIP-18 immediately after reaching super-majority (BlockSec: the attackers waited a day after the emergency period before invoking it). **~$182M** was stolen — PeckShield's breakdown: **79,238,241 BEAN3CRV-f, 1,637,956 BEAN3LUSD-f, 36,084,584 BEAN, 0.54 UNI-V2_WETH_BEAN**; the exploiter had already made off with roughly **$80M** in ETH and BEAN, and the rest of the ~$182M TVL was lost. BEAN fell ~83% to $0.17 (trough $0.06). The exploiter swapped BEAN for ETH and sent the proceeds to **Tornado Cash**; the project had no VC backing to recoup losses ("We are f\*\*ked", Publius wrote), and reached out to the FBI. The audit (by **Omniscia**) predated the flash-loan vulnerability; BlockSec was the protocol auditor for the later design. The registry PoC (`2022-04-Beanstalk_exp`, fork block **14,595,905**, tx `0xcd314668…1198`) replays the flash-loan-governance self-pass through the Beanstalk **Diamond** `0xC1E088fC1323b20BCBee9bd1B9fC9546db5624C5` (Solidity 0.7.6).

| Field | Value |
|---|---|
| Date | 17 April 2022, 12:24 UTC (fork block **14,595,905**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Beanstalk **Diamond** `0xC1E088fC1323b20BCBee9bd1B9fC9546db5624C5` (Solidity 0.7.6); governance `emergencyCommit` / `_init` delegatecall |
| Attacker | EOA `0x1da5…` (Aave flash-loan funded); attack/proposal contract `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (in the trace) |
| Attack tx | `0xcd314668aaa9bb442bf1d273f1d1c8a7a47ef0f1d01d6c2030b0ff4af2da1198` |
| Loss | **~$182M** — 79,238,241 BEAN3CRV-f, 1,637,956 BEAN3LUSD-f, 36,084,584 BEAN, 0.54 UNI-V2_WETH_BEAN; ~$1B flash loans from Aave; 67%+ of Stalk acquired in one transaction |
| Bug class | Governance hijack via flash-loan instant Stalk + unrestricted Diamond `_init` delegatecall |

## Sources (analysis articles)

1. **Merkle Science** — *Hack Track: Analysis of Beanstalk Flash Loan Attack*, 17 April 2022 — <https://www.merklescience.com/blog/hack-track-analysis-of-beanstalk-flash-loan-attack>
2. **PeckShield** — *@BeanstalkFarms loss ~$182m* alert, 17 April 2022 — <https://x.com/peckshield/status/1515644951180292097>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Merkle Science — "Hack Track: Analysis of Beanstalk Flash Loan Attack" (rewrite)

In a flash-loan attack the scammer takes the loan in order to manipulate the market and/or exploit software vulnerabilities in the code. The attackers bought **32 million BEAN tokens** from Uniswap V2 worth around **$6,382,805**. Using the billion-dollar collateral, they also bought **LiquityUSD (LUSD) amounting to $11 million** from SushiSwap, along with **150 million USDT, 500 million USDC and 350 million DAI** (all flash-borrowed). The attackers then added **964 million 3CRV** to another contract to mint **795 million BEAN3CRV-f** tokens, and added **32 million BEAN** and **265 million LUSD** to generate **58.9 million BEAN3LUSD-f** tokens. The attackers generated BEAN3CRV-f and BEAN3LUSD-f LP tokens to acquire **Stalks** — the more Stalks a user has, the more voting power they get. The LP tokens were converted into Stalks giving the attackers **more than 67% of the voting power**; only **⅔ of the votes** are required to execute an "emergency" governance action.

This voting power was used to execute two proposals issued on **April 18, 2022**: the first, **BIP-18**, was executed to **steal all the money from the protocol**; the second, **BIP-19**, sent **$250k worth of BEAN** to the **Ukraine donation address**. These proposals contained malicious code designed to drain the protocol's funds. According to **Omniscia**, Beanstalk's governance module contains an **`emergencyCommit`** function that allowed attackers to circumvent the usual lifecycle of a proposal and execute BIP-18 as soon as they attained super-majority voting power. **BlockSec**, Beanstalk's protocol auditor, said the attackers waited a day after the passing of the emergency period to invoke the emergency commit.

---

## 2. PeckShield — alert thread (rewrite)

PeckShield's initial analysis: "@BeanstalkFarms loss is **~$182m**" with the stolen-asset breakdown: **79,238,241 BEAN3CRV-f, 1,637,956 BEAN3LUSD-f, 36,084,584 BEAN, and 0.54 UNI-V2_WETH_BEAN**. The exploiter had already made off with roughly **$80 million** in Ether (ETH) and Beanstalk's BEAN, while the whole protocol lost its **$182 million TVL**. BEAN fell about **83%** to $0.17 (having troughed at **$0.06** when the exploiter dumped). The exploiter swapped BEAN for ETH and sent the funds to **Tornado Cash**; it also sent **250,000 USDC** to the **Ukraine crypto donation wallet**. At 11:49 PM UTC on April 17, Publius wrote that the project was likely lost because there was no venture-capital backing to recoup losses. The exploit was a **flash-loan governance attack**: the attacker borrowed ~$1 billion across DAI/USDC/USDT from Aave, accumulated >67% of governance via Stalk, and passed a self-executing proposal. The protocol's smart contracts had been audited (**Omniscia**) before the flash-loan vulnerability was introduced.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-Beanstalk_exp` replays the governance hijack at block **14,595,905**:

- The attacker uses a **flash loan** to mint the LP-based **Stalk** needed for a super-majority, then executes a malicious **BIP** through the Beanstalk **Diamond** `0xC1E088fC1323b20BCBee9bd1B9fC9546db5624C5`'s governance (including the `_init` delegatecall path) — draining the non-Bean assets (USDC, USDT, DAI, 3Crv, etc.) worth ~**$182M**.
- Live attack tx `0xcd314668aaa9bb442bf1d273f1d1c8a7a47ef0f1d01d6c2030b0ff4af2da1198`; BIP-18 (drain) and BIP-19 ($250k to Ukraine); >67% of Stalk from ~$1B Aave flash loan; BEAN −83% to $0.17 (trough $0.06).
- Registry notes: Diamond source Solidity **0.7.6**; attacker EOA `0x1da5…`; dump proceeds to Tornado Cash.
