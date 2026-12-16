# 2021-05 — JulSwap: `addBNB()` prices liquidity from a flash-manipulated JULb/WBNB pool

**Incident summary:** JulSwap's `JulProtocolV2` has an `addBNB()` function that lets a user deposit WBNB: the contract computes how much JULb is required to pair with that WBNB for liquidity, transfers the resulting LP tokens to itself, and credits the deposited WBNB to the user's mining stake. The JULb amount is derived from the **instantaneous reserves** of the JULb/WBNB pair. The attacker manipulated that pool with a flash loan: borrowed **70,000 JULb** from a JULb-paired BSCswap pair, sold it into the JULb/WBNB pair for **1,400 BNB**, then called `addBNB()` with the 1,400 WBNB. Because the JULb had just been dumped, the pool's JULb price was at its lowest, and JulProtocolV2 calculated it needed only **~144k JULb to pair with 515 WBNB** — far too little WBNB for the amount of JULb, leaving large amounts of LP value in the pool. It transferred the LP tokens to itself, leaving the attacker with 885 WBNB. The attacker then used the remaining WBNB to buy back JULb — because the pool now held much more JULb liquidity, only **363 WBNB** was needed to buy back **70k JULb** to repay the loan, leaving **522 WBNB** of profit. The registry reproduces **522.84 WBNB** net profit from a single transaction (~$155–190k at late-May-2021 prices); DeFiHackLabs lists cumulative damage around $1.5M and PeckShield's roundup cites $700k.

| Field | Value |
|---|---|
| Date | 27 May 2021 (~22:56 UTC) |
| Chain / block | BNB Chain (BSC); registry PoC forks at block **7,785,586** |
| Vulnerable contract | `JulProtocolV2` — `0x41a2F9AB325577f92e8653853c12823b35fb35c4` (`addBNB()` entry point; Solidity v0.6.12, optimizer 1000 runs) |
| Token | JULb / ERC677BridgeToken — `0x32dFFc3fE8E3EF3571bF8a72c0d0015C5373f41D` |
| Victim pool | JULb/WBNB BSCswap pair — `0xCcFE1A5b6e4aD16A4e41A9142673dEc829f39402` |
| Flash-loan source | JULb-paired BSCswap pair — `0x0242c5C11E3eaeb53298b45C7395DbaDc8a120E7` |
| Router | BSCswapRouter02 — `0xbd67d157502A23309Db761c41965600c2Ec788b2` |
| Attacker EOA | `0xc3bc29941677db01b9645f7b8b72d27e3ba75372` |
| Attacker contract | `0x7c591aab9429af81287951872595a17d5837ce03` |
| Attack tx | `0x1751268e620767ff117c5c280e9214389b7c1961c42e77fc704fd88e22f4f77a` |
| Loss | 522.84 WBNB in the reproduced tx (~$155k–$190k); ~$700k per PeckShield's roundup; ~$1.5M cumulative per DeFiHackLabs |
| Bug class | AMM spot-price manipulation — liquidity provisioning sized from instantaneous reserves |

## Sources (analysis articles)

1. **Knownsec Blockchain Lab** — *Analysis of JulSwap Lightning Loan Attack*, 31 May 2021 — <https://medium.com/@Knownsec_Blockchain_Lab/knownsec-blockchain-lab-analysis-of-julswap-lightning-loan-attack-d7dad37b5210>
2. **PeckShield** — *Brief Analysis of BurgerSwap Lightning Loan Attack: The logic behind the DeFi protocol is more important than the code*, 29 May 2021 (covers JulSwap in the same attack wave) — <https://blockcast.cc/peckshield-brief-analysis-of-burgerswap-lightning-loan-attack-the-logic-behind-the-defi-protocol-is-more-important-than-the-code/>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. Knownsec Blockchain Lab — "Analysis of JulSwap Lightning Loan Attack" (rewrite)

On 28 May 2021 it was reported that JulSwap — a DEX protocol and automated liquidity protocol on BSC — had been attacked by a flash loan. Knownsec Blockchain Lab analysed it immediately.

**Attacker transaction:** `0x1751268e620767ff117c5c280e9214389b7c1961c42e77fc704fd88e22f4f77a`, from attack contract `0x7c591aab9429af81287951872595a17d5837ce03`.

### Event analysis

1. From the transaction records, the attacker borrowed **70,000 JULb** tokens through a flash loan and called the **JULb–WBNB** trading pair to exchange them for **1,400 BNB**. At this point the attack contract holds **1,400 WBNB**.
2. The attack contract then called the **`addBNB` function of the `JulProtocolV2` contract (`0x41a2F9AB325577f92e8653853c12823b35fb35c4`)** for collateral mining. The job of this function is: when WBNB is transferred in, the contract calculates how many JULb tokens are needed to add liquidity for mining, and then records the amount of WBNB transferred as the mining stake.
3. Because the flash loan had just exchanged the tokens for WBNB, the `JulProtocolV2` contract **incorrectly calculated that 144,000 JULb (14.4w JULb) could be paired with 515 WBNB** to add liquidity, and transferred the LP tokens to the `JulProtocolV2` contract. At this point the attack contract has **885 WBNB** left.
4. The attacker then used the remaining WBNB to exchange for JULb. Since a large amount of JULb liquidity had been added to the pair, only **363 WBNB** was needed to exchange for **70,000 JULb** to repay the loan. That leaves **885 − 363 = 522 WBNB** in the contract. Finally, these WBNB were transferred to the wallet address, completing the flash-loan arbitrage.

### Event follow-up

JulSwap's CEO tweeted that the incident was caused by exchange arbitrage using flash loans. The official side said it would replace the protocol with a new version and try to start repurchasing JULb tokens to compensate users. Knownsec adds a general warning: project teams should audit and test their DeFi code carefully, especially when original functional requirements change.

---

## 2. PeckShield — same wave, the fork problem (rewrite of the JulSwap portion)

PeckShield's 29 May article groups JulSwap with BurgerSwap: on 28 May both BSC projects "forked Uniswap" and were hit by flash-loan attacks one after another. In JulSwap's case the attacker **borrowed 70,000 JULb as a flash loan, swapped it into ~1,400 BNB in the JULb/WBNB pair, then called `addBNB()` on `JulProtocolV2` for "mining",** where the contract mis-computed how much JULb was needed to pair with the WBNB — 144k JULb against ~515 WBNB — and handed the LP tokens to itself. The attacker then used the remaining WBNB to buy the JULb back more cheaply because the pair now contained a lot of new JULb liquidity, repaid the 70k JULb loan, and kept the surplus (**~522 WBNB**). The wider lesson: **$JULB fell by more than 95%** in a short time. PeckShield's conclusion is that fork protocols must understand the original protocol's mathematics and get audited before launch.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-05-JulSwap_exp` replays the attack on a BSC fork at block **7,785,586**:

- Flash loan of **70,000 JULb** from the JULb-paired BSCswap pair `0x0242c5C11E3eaeb53298b45C7395DbaDc8a120E7`; swap them for **1,400.146882 WBNB** in the JULb/WBNB pair `0xCcFE1A5b6e4aD16A4e41A9142673dEc829f39402` (step 2 of the registry trace: "+1,400.146882").
- Call `JulProtocolV2.addBNB()` with the WBNB (step 3: "−515.000000" WBNB) — the contract buys JULb at the manipulated price and stakes the resulting LP.
- Swap the remaining WBNB back into JULb to repay the flash loan; net profit logged by the test: **+522.838343 WBNB**.
- Context from the registry notes: `JulProtocolV2` is Solidity v0.6.12 with optimizer 1000 runs; the JULb token is an `ERC677BridgeToken`; the router is BSCswapRouter02 `0xbd67d157502A23309Db761c41965600c2Ec788b2`.
