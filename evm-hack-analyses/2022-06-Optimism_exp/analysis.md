# 2022-06 — Optimism / Wintermute: a Gnosis Safe proxy deployed on L1 but not L2 — anyone could call `setup()` on the uninitialized proxy first and claim 20M OP

**Incident summary:** The **Optimism Foundation** engaged **Wintermute** for liquidity-provisioning with a **temporary grant of 20,000,000 OP** from the Foundation's Partner Fund. Wintermute provided a **Gnosis Safe multisig address** — `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81`, a **Gnosis Safe proxy on Ethereum mainnet** created in 2020 via the **old ProxyFactory** (using `CREATE`, not `CREATE2`) — **but no contract existed at that address on Optimism**. On **27 May 2022** the Optimism team sent the 20M OP to that address **on L2**, assuming Wintermute controlled it. Since the address had **code deployed? No — all storage was zero**: the Gnosis Safe `Proxy` at `0x4f3a120E…cb81` on Optimism had **code present but `setup()` had never executed** (no owner set; singleton `0xE7145dd6287AE53326347f3A6694fCf2954bcD8A` at slot 0). The first caller of **`setup()`** becomes the owner. On **5 June 2022** (Optimism block **10,607,735**) an attacker (`0x60B28637879B5a09D21B68040020FFbf7dbA5107`) watched for the **ProxyFactory 1.1.1 (`0x76E2cFc1F5Fa8F6a5b3fC4c8F4788F0116861F9B`) deployment** and **front-ran the recovery**: called `createProxy` (deploying a Proxy at the same address — `CREATE` is nonce-based) and **`setup()`** with their own owner, taking control of the **20M OP** (PoC calls this "contract hijacking" — Fairyproof). They **sold 1M OP for ~720 ETH (~$17M)** and sent a further 1M OP to Vitalik's address; the rest stayed in the address, with Wintermute buying OP to protect the market. Optimism made a **second 20M OP grant** to Wintermute to continue market-making. The registry PoC (`2022-06-Optimism_exp`, fork block **10,607,735**) re-creates the reconnaissance: proxy/factory code is Solidity v0.5.14 (optimizer disabled, 200 runs); `ProxyFactory` uses plain `CREATE`; the PoC test is `pragma 0.8.10`. The loss is the exposed **20,000,000 OP**; Wintermute said the initial error was "100% Wintermute's fault". (The address is `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81` on both chains.)

| Field | Value |
|---|---|
| Date | Grant sent 27 May 2022; hijack 5 June 2022 (Optimism block **10,607,735**) |
| Chain / block | Optimism (L2) — with the matching L1 Gnosis Safe at the same address |
| Vulnerable contract | Uninitialised Gnosis Safe `Proxy` at `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81` (singleton `0xE7145dd6287AE53326347f3A6694fCf2954bcD8A`, storage slot 0 = 0); factory `0x76E2cFc1F5Fa8F6a5b3fC4c8F4788F0116861F9B` (ProxyFactory, `CREATE`) |
| Victim | Wintermute market-making wallet — recipient of Optimism Foundation's **20M OP** grant |
| Attacker | `0x60B28637879B5a09D21B68040020FFbf7dbA5107` (Optimism) — direct EOA → proxy `setup()` (no contract needed) |
| Attack tx / date | Optimism, June 2022 (block **10,607,735**); ~1M OP sold for ~720 ETH |
| Loss | **20,000,000 OP** exposure (~**$17M** for 1M OP sold; rest held); Wintermute bought back 1M OP; second 20M OP grant made |
| Bug class | Deployment / front-running — deployed-but-uninitialised proxy: the proxy code was live on L2 but `setup()` had never executed, so all storage was zero and the first caller of `setup()` became the owner |

## Sources (analysis articles)

1. **Fairyproof** — *Analysis & Solution to the Attack on Optimism*, 9 June 2022 — <https://fairyproof.substack.com/p/analysis-solution-to-the-attack-on-optimism-by-fairyproof-95b09443dbf7>
2. **Rekt** — *Wintermute — REKT*, 9 June 2022 — <https://rekt.news/wintermute-rekt>
3. **The Block** — *Attacker snipes 20 million OP tokens intended for Wintermute loan*, 8 June 2022 — <https://www.theblock.co/news/ecosystems/2022-06-08-attacker-snipes-20-million-op-tokens-intended-for-wintermute-loan-150966>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Fairyproof — "Analysis & Solution to the Attack on Optimism" (rewrite)

On **May 27**, when the Optimism team was sending **20 million OP tokens** to Wintermute, it mistakenly sent the assets to the address of `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81` on **Layer 2 (Optimism)**. However, this address was **inactive and not controlled by Wintermute** — the expected receiving address provided by Wintermute was `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81` on Layer 1 (Ethereum), where it was a Gnosis Proxy multisig contract address. Someone (the attacker of the later attack on Optimism) was acquainted with this solution and had been closely watching the Optimism team's subsequent operations.

Right after a **Gnosis Safe: Proxy Factory 1.1.1** contract was deployed on **June 5**, the attacker `0x60B28637879B5a09D21B68040020FFbf7dbA5107` on Optimism promptly called **`createProxy`** to deploy a **Proxy contract at `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81`** on Optimism and withdrew **all 20 million OP tokens**. The attacker successfully completed all these operations **before the Optimism team and the Wintermute team**. The attacker exchanged the exploited 20 million OP tokens for ETH and cashed out **729 ETH** valued at around **$17 million** via **Tornado Cash** on Ethereum. Fairyproof calls this a new kind of attack: **"contract hijacking"**.

---

## 2. Rekt — "Wintermute — REKT" (rewrite)

But Wintermute provided the address of their **multisig on Ethereum** as the destination address **on Optimism** — an address they did not control. According to the Optimism Foundation's announcement, Wintermute then confirmed receipt of two test transactions, first for 1 OP and then for 1M OP, without checking that they had access to the funds. Once the tokens had been sent, they were sitting out in the open, ready to be taken by anyone who spotted them. The hint was the fact that the address corresponded to a Gnosis Safe proxy on mainnet, but had **no contract deployed at the Optimism address**. Nobody could take control of the address as an EOA — that would require the private key. However, there was a way to access the funds: anyone could take control of the address by **deploying a Gnosis Safe proxy to it**.

Wintermute state: "After consulting with the Optimism and Safe teams, Wintermute made the assessment that the funds were potentially retrievable, and that nobody other than Wintermute could recover those funds... Retrieval was scheduled for 7th of June. However, the assumption that the funds can only be recoverable by Wintermute proved to be false." As Wintermute's Gnosis Safe on mainnet had been created back in **2020**, it was deployed using an old version of the ProxyFactory contract, which includes the out-of-date **`create`** opcode rather than `create2`. **Wintermute's multisig on Ethereum:** `0x4f3a120e72c76c22ae802d129f599bfdbc31cb81`. **Hijacked address on Optimism:** `0x4f3a120e72c76c22ae802d129f599bfdbc31cb81`. So far, 1M OP has been sent to the exploiter's EOA and sold for 720 ETH, and a further 1M OP was sent to Vitalik's address.

---

## 3. The Block — "Attacker snipes 20 million OP tokens intended for Wintermute loan" (rewrite)

Optimism's token-recovery process involving Wintermute was interfered with by an attacker, resulting in the loss of some **20 million OP governance tokens**. "The Optimism Foundation engaged Wintermute for liquidity provisioning services... To carry out this engagement, a temporary grant of 20 million OP tokens was allocated to Wintermute from the Foundation's Partner Fund." But things went awry when Wintermute mistakenly provided a multi-signature Ethereum address that had not yet been deployed on Optimism (a Gnosis Safe). Per Optimism: "Wintermute began a recovery operation with the goal to deploy the L1 multisig contract to the same address on L2. Unfortunately, an attacker was able to deploy the multisig to L2 with **different initialization parameters** before the recovery operation was completed and took control of the 20 million OP tokens. This address has since sold 1 million tokens, and can easily sell the rest." Wintermute purchased those 1 million OP tokens and intended to purchase more as the exploiter sells. Evgeny Gaevoy: "the initial error is **100% Wintermute's fault**"; the Foundation made a **second short-term grant of 20 million OP** to Wintermute so it could continue.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-06-Optimism_exp` re-creates the takeover on an Optimism fork at **block 10,607,735**:

- The Gnosis Safe `Proxy` at `0x4f3a120E72C76c22ae802D129F599BFDbc31cb81` has code (masterCopy `0xE7145dd6287AE53326347f3A6694fCf2954bcD8A` in slot 0) but **all other storage zero**; the ProxyFactory `0x76E2cFc1F5Fa8F6a5b3fC4c8F4788F0116861F9B`'s `createProxy` uses **plain `CREATE`** (nonce-derived address), so the attacker can deploy the proxy to the same address and call **`setup()`** first with their own owner — walking away with the **20,000,000 OP** sitting there.
- Live: attacker `0x60B28637879B5a09D21B68040020FFbf7dbA5107`; 1M OP sold for ~720 ETH (~$17M) via Tornado Cash, 1M OP to Vitalik, remainder held/traded; ProxyFactory/Proxy Solidity v0.5.14 (optimizer off, 200 runs); PoC test `pragma 0.8.10`.
- Registry notes: "deployed-but-uninitialised proxy — the proxy code was live on L2 but `setup()` had never executed, so all storage was zero and the first caller of `setup()` became the owner."
