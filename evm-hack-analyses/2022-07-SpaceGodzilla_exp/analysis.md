# 2022-07 — SpaceGodzilla: public `swapTokensForOther()` + `swapAndLiquifyStepv1()` add the contract's own BUSD into an already-skewed PancakeSwap pair, letting a flash loan trade back for ~$25K profit

**Incident summary:** **SpaceGodzilla** is a token on BSC — `0x2287C04a15bb11ad1358BA5702C1C95E2D13a5E0` (Solidity ^0.8.6) — traded in a **SpaceGodzilla/USDT PancakeSwap V2 pair** (`0x8AfF4e8d24F445Df313928839eC96c4A618a91C8`). Its contract had **publicly callable state-mutating helpers** with no access control: **`swapTokensForOther()`** and **`swapAndLiquifyStepv1()`**. The latter takes the **BUSD/USDT and SpaceGodzilla the contract itself holds and adds both (as liquidity) into its PancakeSwap pair** — a typical "auto-liquidity" feature — but it could be invoked by **anyone at any time**, including when the pool ratio was badly unbalanced. On **2 July 2022** (block **19,523,980**) — some trackers date it 13–14 July — an attacker (`0x00a62eb08868ec6feb23465f61aa963b89e57e57`, contract `0x3d817ea746edd02c088c4df47c0ece0bd28dcd72`) chained it with flash loans:
1. took flash loans from a basket of pools raising **~2,952,797.73 USDT/BUSD** (Numen: from many platforms, e.g. Venus, 16 pools);
2. called **`swapTokensForOther()`** and swapped **2,952,797.73 USDT → ~71,562,167,863,336 SpaceGodzilla** in the PancakeSwap pair — **pushing the SpaceGodzilla price up** and leaving the pool heavily unbalanced;
3. called the **public `swapAndLiquifyStepv1()`**, which added the **contract's own 30,395.26 USDT and 22,634,745,200 SpaceGodzilla** into the unbalanced pool at the skewed ratio;
4. **sold the 71.56 trillion SpaceGodzilla back to the pair for 2,978,176.48 USDT**; repaid the flash loans and kept roughly **25,378.78 BUSD/USDT (~$25K)** profit (`~$22,516` in the registry PoC, whose 22,516.38 USDT comes from a single pair drain; DeFiHackLabs headline ~25,378 BUSD). Proceeds swapped to BNB and sent through **Tornado Cash**.

The registry's "Bug class" is "**missing access control on state-mutating helpers → manipulable AMM reserve accounting (logic / privilege error)**"; tx `0x7f183df11f1a0225b5eb5bb2296b5dc51c0f3570e8cc15f0754de8e6f8b4cca4` (BSC).

| Field | Value |
|---|---|
| Date | 2 July 2022 (block **19,523,980**; some trackers 13–14 July 2022) |
| Chain / block | BSC |
| Vulnerable contract | `SpaceGodzilla` — `0x2287C04a15bb11ad1358BA5702C1C95E2D13a5E0` (Solidity ^0.8.6) — public `swapTokensForOther()` / `swapAndLiquifyStepv1()` |
| Victim pool | SpaceGodzilla/USDT PancakeSwap V2 pair `0x8AfF4e8d24F445Df313928839eC96c4A618a91C8` |
| Attacker | EOA `0x00a62eb08868ec6feb23465f61aa963b89e57e57`; contract `0x3d817ea746edd02c088c4df47c0ece0bd28dcd72` |
| Attack tx | `0x7f183df11f1a0225b5eb5bb2296b5dc51c0f3570e8cc15f0754de8e6f8b4cca4` |
| Loss | **~$25,378.78** (Numen) / ~$22,516.38 USDT (PoC); flash loans ~2,952,797.73 USDT; contract's 30,395.26 USDT + 22.6B SpaceGodzilla added at skewed price |
| Bug class | Missing access control on state-mutating helpers → manipulable AMM reserve accounting (logic / privilege error) |

## Sources (analysis articles)

1. **Numen Cyber Labs** — *SpaceGodzilla Attack Event Analysis*, 15 July 2022 — <https://medium.com/numen-cyber-labs/spacegodzilla-attack-event-analysis-d29a061b17e1>
2. **Smart Contract Hacking** — *Space Godzilla Hack (2022) — $25K* — <https://smartcontractshacking.com/hacks/space-godzilla-hack-2022>

> The sections below are full English rewrites of the two sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Numen Cyber Labs — "SpaceGodzilla Attack Event Analysis" (rewrite)

On **July 14th**, the **SpaceGodzilla** project on BSC Chain was hit by a flash loan attack. Hackers use flash loans to borrow large amounts of funds to **manipulate the price of the platform coin in the PancakeSwap trading pool** and exploit the vulnerabilities in the project to attack. This attack netted the hacker **25,378.78 BUSD**.

1. The attacker exchanged the borrowed **2,952,797.73 BUSD to 71,562,167,863,336 SpaceGodzilla tokens** in the PancakeSwap transaction pool. As a result, the proportion of SpaceGodzilla and BUSD in the trading pool was affected and the price of SpaceGodzilla was pulled up.
2. The attacker called the **`swapAndLiquifyStepv1()`** function in the contract, and **added 30,395.26 BUSD and 22,634,745,200.05 SpaceGodzilla under the current contract** into the PancakeSwap trading pool. At this time the proportion of the transaction pool is actually **unbalanced**.
3. The attackers exchanged the previous **71,562,167,863,336 SpaceGodzilla tokens to 2,978,176.48 BUSD** in the PancakeSwap trading pool, returned the funds from the lending platform, and made a **profit of 25,378.78 BUSD**.

---

## 2. Smart Contract Hacking — "Space Godzilla Hack (2022)" (rewrite)

**Net attacker profit (Numen) $25K — Jul 13, 2022 — BNB Chain — Flash Loan Attack.** SpaceGodzilla, a token on BNB Smart Chain, was drained through **its own liquidity-adding function** in a flash-loan attack (Numen reports it as July 14). The attacker made about **25,378 USD in stablecoins** and even more by estimates; according to Numen, the profit was swapped to BNB and sent through **Tornado Cash**.

The token contract had a **`swapAndLiquifyStepv1()`** function that took the USDT and SpaceGodzilla the contract held and **added both to its PancakeSwap pair as liquidity**. **Anyone could call it.** Numen identifies it as the root cause: the function added liquidity **while the pool's ratio was badly unbalanced**. The attacker skewed the pool with borrowed funds, called the function to put the contract's own tokens into the skewed pool, then traded back at a profit:

1. The attacker took flash loans from **16 pools**, raising about **2.95 million USDT**.
2. It called the token's public **`swapTokensForOther()`** function, then swapped **2,952,797.73 USDT for about 71.56 trillion SpaceGodzilla** in the PancakeSwap pair — pushing the SpaceGodzilla price up and leaving the pool heavily unbalanced.
3. It called the public **`swapAndLiquifyStepv1()`**, which added the contract's own **30,395.26 USDT and 22,634,745,200 SpaceGodzilla** to the unbalanced pool.
4. It **sold the 71.56 trillion SpaceGodzilla back** to the pair for **2,978,176.48 USDT**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-SpaceGodzilla_exp` forks BSC at block **19,523,980**:

- The PoC calls the public **`swapTokensForOther()`** to push the pair into imbalance, invokes the public **`swapAndLiquifyStepv1()`** so the token contract's **30,395.26 USDT + 22,634,745,200 SpaceGodzilla** get added as liquidity at the skewed ratio, then sells back the tokens — draining **22,516.38 USDT** from the SpaceGodzilla/USDT pair `0x8AfF4e8d24F445Df313928839eC96c4A618a91C8` (DeFiHackLabs headline ~25,378 BUSD incl. flash-loan fees).
- Live: attacker `0x00a62eb08868ec6feb23465f61aa963b89e57e57`, contract `0x3d817ea746edd02c088c4df47c0ece0bd28dcd72`, tx `0x7f183df1…cca4`; profits to BNB and Tornado Cash; compiler Solidity `^0.8.6` (source verified 2022-07-02).
- Registry notes: "missing access control on state-mutating helpers → manipulable AMM reserve accounting (logic / privilege error)."
