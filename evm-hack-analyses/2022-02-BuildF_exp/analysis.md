# 2022-02 — Build Finance DAO: a low-quorum proposal hands `Governance` to an attacker, who mints 1.1M BUILD, drains the LPs and then mints 1B more

**Incident summary:** Build Finance DAO was a venture-DAO on Ethereum using a **GovernorAlpha-style** `Governance` contract (`0x5A6eBeB61A80B2a2a5e0B4D893D731358d888583`) that controlled the **BUILD** token (`0x6e36556B3ee5Aa28Def2a8EC3DAe30eC2B208739`), its minting keys and its treasury, and held BUILD locked by voters. On **10–14 February 2022** an attacker (`Suho.eth`, `0xD6dBed6297B539A11f1aAb7907e7DF7d9FFeda7e`) attempted a **hostile governance takeover**: at block **14,169,198** their first malicious proposal failed, so they moved the tokens to a second address (`0xdcc8a38a…2c28`) which **submitted a proposal that passed at block 14,175,830** — the proposal simply **replaced the governor/governance contract** (or executed arbitrary calldata via the governor's `execute`) using a **low quorum threshold** and very little voting power; no counter-votes were cast in time. With full control of the `Governance` contract — "the attacker has full control of the governance contract, minting keys and treasury; the DAO no longer has control over any part of the key infrastructure" — the attacker:
- **minted 1,107,600 BUILD in three transactions** (blocks 14,182,042; 14,182,048; 14,182,054) and **drained most of the liquidity in the Balancer and Uniswap pools**;
- **took control of the Balancer pools through the governance contract** and drained the remaining funds, including **130,000 METRIC tokens**, and **sold all 130k METRIC into every available pool** — both the Uniswap and Fantom METRIC pools saw intense sell pressure;
- then **minted 1,000,000,000 BUILD at block 14,188,763** and sold it into any pool with remaining liquidity.

The BUILD price collapsed from ~$1.5 to near zero. The team declared "a total and irrecoverable loss of BUILD DAO treasury assets through the deeds of one malicious actor"; the attacker showed "no appetite for a dialogue, much less any reparations." Knownsec Blockchain Lab noted the **low-threshold proposal** as the root cause — anyone with a modest BUILD balance could propose and pass a takeover; the proposal code itself had no bug. The registry PoC (fork block **14,235,712**) demonstrates the takeover: after acquiring 101.53 BUILD, the test contract reaches **329,224.64 BUILD** from the Governance contract's treasury.

| Field | Value |
|---|---|
| Date | 10–14 February 2022 (first failed attempt block 14,169,198; successful takeover block 14,175,830; mint blocks 14,182,042/48/54 and 14,188,763; fork block **14,235,712**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | Build `Governance` (GovernorAlpha-style) — `0x5A6eBeB61A80B2a2a5e0B4D893D731358d888583` (Solidity v0.6.12, optimizer off); BUILD token `0x6e36556B3ee5Aa28Def2a8EC3DAe30eC2B208739` (v0.5.17) |
| Attacker | `Suho.eth` `0xD6dBed6297B539A11f1aAb7907e7DF7d9FFeda7e` → takeover address `0xdcc8a38a3a1f4ef4d0b4984dcbb31627d0952c28`; PoC drains the Governance contract via `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | takeover block 14,175,830; three mints at 14,182,042 / 14,182,048 / 14,182,054; 1B mint at 14,188,763 |
| Loss | **1,107,600 BUILD (~$1.7M)** minted and dumped + majority of Balancer/Uniswap LP liquidity drained + **130,000 METRIC** sold + a further **1,000,000,000 BUILD** minted; treasury "totally and irrecoverably" lost; BUILD ~$1.5 → ~$0 |
| Bug class | Governance takeover — low quorum + low proposal threshold + arbitrary-calldata `execute` lets a small BUILD holder pass a proposal that self-approves a spender on the treasury's token balance |

## Sources (analysis articles)

1. **Build Finance team (@finance_build)** — *hostile governance takeover thread*, 14 February 2022 — <https://twitter.com/finance_build/status/1493223190071554049>
2. **Knownsec Blockchain Lab** — *Build Finance suffers from governance attack*, 17 February 2022 — <https://www.reddit.com/user/KS_Blockchain/comments/sueru6/knownsec_blockchain_lab_build_finance_suffers/>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Build Finance team — hostile takeover thread (rewrite)

The Build Finance DAO has been the target of a **hostile governance takeover**, in which a malicious actor put forward and succeeded with a proposal to **take control of the Build token contract**:

"The attacker succeeded in the takeover by having a large enough vote in favour of the proposal and there were not enough countervotes to prevent the takeover from happening." A timeline:
1. **Suho.eth attempted a malicious takeover at block height 14,169,198. This failed.**
2. Suho.eth then transferred tokens to `0x…2c28` and attempted another malicious takeover, which **succeeded at block height 14,175,830**.
3. `0x…2c28` **minted 1,107,600 BUILD in three transactions** (blocks 14,182,042, 14,182,048 and 14,182,054) and **drained the majority of the funds in the liquidity pools on Balancer and Uniswap**.
4. `0x…2c28` then **took control of the Balancer pools via the governance contract** and drained the remaining funds, including **130k METRIC tokens**.
5. Both METRIC liquidity pools on Uniswap and Fantom were then subject to **intense sell pressure** as the attacker sold all 130k METRIC into the available liquidity.
6. `0x…2c28` then **minted 1,000,000,000 BUILD at block height 14,188,763**.

"As things stand, the attacker has full control of the governance contract, minting keys and treasury. The DAO no longer has control over any part of the key infrastructure. **Do not buy BUILD tokens on any platform.**" The value of the BUILD token dropped from around $1.5 just before the attack to essentially zero. The team said it had made direct contact with the attacker "but there seems to be no appetite for a dialogue, much less any reparations", and concluded: "It is with deep regret that we have to inform the community of this total and irrecoverable loss of BUILD DAO treasury assets through the deeds of one malicious actor."

---

## 2. Knownsec Blockchain Lab — "Build Finance suffers from governance attack" (rewrite)

**Build Finance**, a venture-capital DAO, said on social media that the project suffered a **malicious governance attack**, in which attackers minted 1.1 million BUILD and sold them for profit. Knownsec Blockchain Lab was the first to track and analyse the incident in depth.

The attacker **Suho.eth** (`0xD6dBed6297B539A11f1aAb7907e7DF7d9FFeda7e`) **failed** in a malicious takeover attempt at block height **14,169,198**; subsequently, **a proposal successfully passed at block 14,175,830**. The governance mechanism's `function` method allows any user with a certain number of assets to initiate a proposal, and other holders to vote on it. **No security issues were found in the function code** — so the lab speculates the attacker may have initiated the proposal through a contract. After the proposal passed, the attacker **minted 1.1 million BUILD**, depleting most of the Balancer and Uniswap liquidity pools, and finally **minted 100 million more BUILD** to sell into any pool that still had liquidity.

In February 2022, a proposal initiated by Suho.eth to **replace the governor with `0xdcc8a38a3a1f4ef4d0b4984dcbb31627d0952c28`** used a **low voting threshold** to maliciously seize control and mint coins to cash out. Knownsec concludes the root cause was the ability to **create a low-threshold proposal and pass it with only a small number of votes**: decentralised governance is necessary, but it should not allow an attacker to pass a proposal with so few votes.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-02-BuildF_exp` replays the takeover on an Ethereum fork at block **14,235,712**:

- A voter holding only **101.53 BUILD** (transferred into the attack contract) is enough for a proposal to reach the low quorum; the attacker's proposal then reaches the treasury inside `Governance` `0x5A6eBeB61A80B2a2a5e0B4D893D731358d888583`, where **329,224.64 BUILD** was reachable post-takeover (trace `output.txt:1668`).
- Community coverage of the live incident reports **~120,000 BUILD (~$110K)** initially, then **1,107,600 BUILD (~$1.7M)** minted in three txs, **130k METRIC** drained, plus the final **1B BUILD** mint.
- Registry source notes: Governance Solidity v0.6.12, optimizer off; BUILD v0.5.17, optimizer off; attacker addresses `Suho.eth 0xD6dBed…da7e` and `0xdcc8a38a…2c28`; live blocks 14,169,198 (failed), 14,175,830 (passed), 14,182,042/48/54, 14,188,763.
