# 2021-06 — PancakeHunny: a 56-CAKE donation to `HunnyMinter` inflates `mintFor()` rewards

**Incident summary:** PancakeHunny (Hunny Finance), a PancakeSwap yield-farm aggregator on BSC, pays vault rewards through a `HunnyMinter` contract. Its `mintFor()` computes the reward amount to mint from **`balanceOf(this)` of the fee token in the minter contract** — not from the declared fee parameter — and converts at a **fixed ratio of 1 BNB : 3,200 HUNNY** (`hunnyPerProfitBNB`). On **3 June 2021 at 02:12 UTC** an attacker: swapped WBNB to CAKE on PancakeSwap; **transferred 56 CAKE directly to the `HunnyMinter` contract** (`0x109Ea28dbDea5E6ec126FbC8c33845DFe812a300`), inflating the balance the minter reads; staked into the CAKE-BNB **CakeFlipVault** so that `getReward()` called `mintFor()`; the minter was thereby "tricked" into minting far more HUNNY than the actual fee; and the attacker unstaked to collect the HUNNY and sold it on PancakeSwap. The same loop ran **100 transactions**, netting **216 BNB** (Beosin: 43 ETH ≈ $100k+; registry: 10,420.33 HUNNY minted in the replayed tx). The team halted the minter at 02:42 UTC, said no Hive (vault) was breached, changed the minter to mint only from vault profits, and sent the patched code to CertiK.

| Field | Value |
|---|---|
| Date | 3 June 2021; attack 02:12 UTC → 02:42 UTC (deployment 01:46 UTC) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,962,338** |
| Vulnerable contract | `HunnyMinter` — `0x109Ea28dbDea5E6ec126FbC8c33845DFe812a300` (Solidity v0.6.12, optimizer 200 runs); `mintFor()` at `HunnyMinter.sol:2965–2981` |
| Victim vault (PoC) | `CakeFlipVault` (CAKE-BNB Hive) — `0x12180BB36DdBce325b3be0c087d61Fce39b8f5A4` |
| Reward token | HUNNY — `0x565b72163f17849832A692A3c5928cc502f46D69`; HUNNY/WBNB pair `0x36118142F8C21a1F3fd806D4A34F56f51F33504F` |
| Attacker EOA | `0x515Fb5a7032CdD688B292086cf23280bEb9E31B6` (PoC staking account); `0x0ef50be29c82ecf2158ec1886dc6692a2b0db411` (team's exploiter wallet) |
| Attacker contract | `0xb9b0090aaa81f374d66d94a8138d80caa2002950` |
| Attack tx | `0x765de8357994a206bb90af57dcf427f48a2021f2f28ca81f2c00bc3b9842be8e` |
| Loss | 216 BNB total per the team; ~$700K–$1M per registry notes; Beosin: 43 ETH (~$100k+); registry single-tx free mint **10,420.33 HUNNY** |
| Bug class | Accounting flaw — reward minting derived from `balanceOf(this)` instead of the declared fee amount (donation-poisonable "profit") |

## Sources (analysis articles)

1. **Hunny Finance (PancakeHunny team)** — *PancakeHunny Post Mortem Analysis*, 3 June 2021 — <https://medium.com/hunnyfinance/pancakehunny-post-mortem-analysis-de78967401d8>
2. **Beosin-Eagle Eye** — *A brief analysis of the hacking of BSC on-chain project PancakeHunny*, 3–5 June 2021 — <https://coinyuppie.com/a-brief-analysis-of-the-hacking-of-bsc-on-chain-project-pancakehunny/>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Hunny Finance — "PancakeHunny Post Mortem Analysis" (rewrite)

There was an incident in PancakeHunny. This article gives a detailed analysis to establish the nature of the attack and prevent similar exploits. **No hives (vaults) were breached. All funds are safe.** Hives continued auto-compounding with rewards in the native token only.

**Exploiter's wallet:** `0x0ef50be29c82ecf2158ec1886dc6692a2b0db411`. **Total exploited transactions: 100. Total BNB gained by the attacker: 216 BNB.**

### Timeline, 3rd June 2021

- **01:46 UTC** — attacker deployed a contract and added 0.5 BNB from external wallet `0x6be5a267b04e9f24cdc1824fd38d63c436be91ab`.
- **02:12 UTC** — the attack begins:
  1. WBNB was swapped to CAKE at PancakeSwap.
  2. The attacker sent CAKE to the HUNNY Minter contract.
  3. The attacker staked on the CAKE-BNB Hive in PancakeHunny.
  4. The HUNNY Minter was "tricked" into minting more HUNNY tokens.
  5. The attacker unstaked from the CAKE-BNB Hive to receive the HUNNY tokens from the Minter.
  6. The attacker sold the HUNNY tokens on PancakeSwap.
- **02:42 UTC** — attacker converted all remaining WBNB into ETH and sent it to external wallet `0x2E5Ea63d69b2ed33C869eED58433f0F799E1F7AA`. End of attack.
- **02:42 UTC** — the team halted the Minter to protect users, then reviewed and enhanced the contracts.

### Services affected

All Hives were unaffected. Since the minter was switched off, HUNNY profits could not be allocated to Hives until 10:40 UTC. Because of the nature of the attack, users staked in the HUNNY Hive saw an increase in profit and in unlocked HUNNY — the Minter also distributed more profits to the HUNNY Hive — so apart from a price dip, users benefited.

### Way forward

The team changed the HUNNY Minter logic so it only mints HUNNY based on profits received from vaults, and continued its anti-whale feature. Enhanced code was sent to **CertiK**. The team said it would use earned fees to buy back and burn HUNNY until the price returned to pre-attack levels. All Hives remain intact — the incident happened two days after PancakeSwap listing — and the team says all funds are SAFU.

---

## 2. Beosin-Eagle Eye — "A brief analysis of the hacking of BSC on-chain project PancakeHunny" (rewrite)

At **11:11 pm Beijing time on June 3**, Beosin-Eagle Eye's situational-awareness platform flagged that PancakeHunny, a project on BSC, had been hacked. By Beosin's count the hacker made a total profit of **43 ETH** (more than **$100,000**). PancakeHunny is another fork of PancakeBunny; the attack was broadly similar to the earlier PancakeBunny incident — mint a large amount of tokens in a short time, dump them on the market, and crash the token price.

From the disclosed clues and the attack transactions, the hacker mainly exploited a **design flaw in the HunnyMinter function**. The `mintFor()` function is meant to convert the collected fee into HunnyToken and return it to the user; but **when reading the fee to convert it wrongly uses `balanceOf` as the parameter**, and when converting to HunnyToken it uses a **fixed exchange ratio (at the time 1 BNB : 3,200 HunnyToken)**, which gave the hacker an opening.

The hacker first **sent 56 CAKE tokens into the HunnyMinter contract**, then called `getReward()` in the CakeFlipVault contract, which indirectly triggered `mintFor()` in HunnyMinter. Because the hacker's CAKE was sitting in HunnyMinter, the function could exchange for a large number of HunnyToken; and the price of HunnyToken at that moment exceeded the fixed conversion value, creating an arbitrage opportunity. The hacker kept repeating the same method until the project set the fixed ratio `hunnyPerProfitBNB` to zero.

Beosin concludes that this is another fork of a BSC project being hacked after May's incidents (Merlin, AutoShark Finance, etc.), and warns fork projects to strengthen security.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-06-PancakeHunny_exp` replays the mint-inflation primitive on a BSC fork at block **7,962,338**:

- The attacker (EOA `0x515Fb5a7032CdD688B292086cf23280bEb9E31B6` with contract `0xb9b0090aaa81f374d66d94a8138d80caa2002950`) sends CAKE directly into `HunnyMinter` `0x109Ea28dbDea5E6ec126FbC8c33845DFe812a300`, then triggers `getReward()` on the `CakeFlipVault` `0x12180BB36DdBce325b3be0c087d61Fce39b8f5A4` so that `mintFor()` reads the inflated `balanceOf(this)` and mints **10,420.33 HUNNY** (at 1 BNB = 3,200 HUNNY), which the attacker sells into the HUNNY/WBNB pair `0x36118142F8C21a1F3fd806D4A34F56f51F33504F`.
- Registry notes: the attack tx is `0x765de8357994a206bb90af57dcf427f48a2021f2f28ca81f2c00bc3b9842be8e`; the live incident was 100 transactions and 216 BNB per the team's own timeline; the minter's fixed `hunnyPerProfitBNB` ratio was the amplifier.
