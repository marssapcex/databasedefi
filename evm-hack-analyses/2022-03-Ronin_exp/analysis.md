# 2022-03 — Ronin Bridge: five of nine validator keys compromised (4 Sky Mavis + 1 stale Axie DAO allowlist) forge two withdrawals worth ~$625M

**Incident summary:** **Ronin** is Sky Mavis' Ethereum sidechain for **Axie Infinity**. Its bridge used a **5-of-9 multisig** validator scheme to authorise deposits/withdrawals. Sky Mavis controlled **4 of the 9** validator nodes directly, and in **November 2021** the **Axie DAO** had **allowlisted Sky Mavis** to sign transactions on its behalf (to distribute free transactions during a user-load spike) — a temporary arrangement that was **discontinued in December 2021 but whose allowlist access was never revoked**. On **23 March 2022** an attacker compromised **Sky Mavis' systems** (the post-mortem and U.S. Treasury attribute the breach to North Korea's **Lazarus Group**, via a **social-engineering fake job offer** to a Sky Mavis engineer) and extracted **four validator private keys**. Using the still-active Axie DAO delegation, they routed a forged withdrawal **through the Axie DAO validator via a gas-free RPC node**, obtaining the **fifth signature**: 4 + 1 = 5 of 9. With those keys they signed and executed **two fraudulent withdrawal transactions** — the bridge contract executed them as valid because the code worked exactly as designed. **173,600 ETH + 25.5M USDC (~$625M)** was drained in two transactions (withdrawal requests with IDs 2,000,000 and 2,000,001 in the PoC's replay at block 14,442,834). The breach went **undetected for six days** — no monitoring of large outflows existed; it was discovered on **29 March** when a user reported being unable to withdraw **5,000 ETH**. The FBI attributed the attack to Lazarus; the U.S. Treasury sanctioned the receiving address. Sky Mavis raised **$150M** (Binance-led, with Animoca, a16z, Paradigm) to reimburse users, added validator nodes and reopened the bridge in June 2022; later some funds (~$5.7M by Norwegian police, $40M frozen) were recovered. The registry PoC replays the forged withdrawals at block **14,442,834**; there is **no smart-contract bug** — this is operational/key-management security.

| Field | Value |
|---|---|
| Date | 23 March 2022 (discovered 29 March 2022; fork block **14,442,834**) |
| Chain / block | Ethereum mainnet (bridge contract) / Ronin sidechain |
| Vulnerable contract | Ronin Bridge (Ethereum side) — `0x1A2a1c938CE3eC39b6D47113c7955bAa9DD454F2`; `withdrawERC20For` honoured forged validator signatures |
| Attacker (pranked) | `0x098B716B8Aaf21512996dC57EB0615e2383E2f96` (Lazarus-group-attributed) |
| Attack txs | two `withdrawERC20For` requests (`withdrawalId` 2,000,000 WETH and 2,000,001 USDC) |
| Loss | **~$625M** — **173,600 WETH + 25.5M USDC** (largest DeFi hack at the time); ~$5.7M recovered, $40M frozen; $150M raised to reimburse |
| Bug class | Operational/key-management — the attacker compromised enough Sky Mavis validator nodes to forge a quorum of valid signatures on fake withdrawal requests; the bridge contract's `withdrawERC20For` then honoured them |

## Sources (analysis articles)

1. **Ronin / Sky Mavis** — *Back to Building: Ronin Security Breach Postmortem*, April 2022 — <https://web.archive.org/web/20230518085104/https:/blog.roninchain.com/p/back-to-building-ronin-security-breach>
2. **SlowMist** — *Ronin Exploit, Largest Crypto Hack to Date*, 27 April 2022 — <https://slowmist.medium.com/ronin-exploit-largest-crypto-hack-to-date-8b7c581e38fd>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own). The original articles at the links above are the authoritative text.

---

## 1. Ronin / Sky Mavis — "Back to Building: Ronin Security Breach Postmortem" (rewrite)

On **March 23rd**, Sky Mavis's **Ronin validator nodes and Axie DAO validator nodes were compromised**, resulting in **173,600 Ethereum and 25.5M USDC** drained from the Ronin bridge. The hack occurred on March 23rd 2022 and was discovered on **March 29th** by the Sky Mavis team. "We didn't have a proper tracking system for monitoring large outflows from the bridge, which is why the breach wasn't discovered immediately." Once the new bridge is deployed it will not be possible to withdraw transactions at this size without human interaction.

The attacker managed to get **control over five of the nine validator private keys — 4 Sky Mavis validators and 1 Axie DAO** — in order to forge fake withdrawals, resulting in **173,600 Ethereum and 25.5M USDC** drained in two transactions. At the time, Sky Mavis controlled 4/9 validators, which would not be enough to forge withdrawals. The validator key scheme is set up to be decentralized so that it limits an attack vector similar to this one, but the attacker found a **backdoor through the gas-free RPC node**, which they abused to get the signature for the Axie DAO validator.

This traces back to **November 2021** when Sky Mavis requested help from the **Axie DAO** to distribute free transactions due to an immense user load. The Axie DAO **allowlisted Sky Mavis** to sign various transactions on its behalf. This was discontinued in December 2021, **but the allowlist access was not revoked**. Once the attacker got access to Sky Mavis systems they were able to get the signature from the Axie DAO validator by using the gas-free RPC.

The vulnerability was fixed by adding additional validator nodes. The **FBI attributed North Korea-based Lazarus Group** to the Ronin validator security breach; the U.S. Treasury Department sanctioned the address that received the stolen funds.

---

## 2. SlowMist — "Ronin Exploit, Largest Crypto Hack to Date" (rewrite)

On **March 29, 2022**, the Axie Infinity sidechain Ronin Network issued a community warning regarding a security breach. A total of **173,600 ETH and $25.5 million USDC** were stolen from the Ronin Bridge, resulting in a loss of more than **$610 million**. SlowMist conducted a post-mortem.

According to Axie's official release, the attacker **used compromised private keys to forge withdrawal signatures** and withdrew most of the funds from the Ronin bridge in just **two transactions**. The incident occurred as early as **March 23** but went unnoticed until users reported they were unable to withdraw **5k ETH** from the bridge. The main cause traces back to November 2021, when Sky Mavis asked Axie DAO to help distribute free transactions; due to the huge user load, Axie DAO whitelisted Sky Mavis, allowing it to sign various transactions on its behalf. This process **stopped in December; however, access to the whitelist was never revoked** — once an attacker gains access to the Sky Mavis system, they can sign from the Axie DAO authenticator through the gas-free RPC.

The Ronin chain consists of **nine verification nodes**, of which at least **five signatures** are required to identify deposit or withdrawal events. The attacker discovered a backdoor through the gas-free RPC node and gained access to **five private keys**: four Ronin validators for Sky Mavis and a third-party validator run by Axie DAO. The attacker obtained the permission of four verification nodes by invading the Sky Mavis system, signed a malicious withdrawal transaction, then used the Axie DAO's whitelist permission to push the malicious withdrawal through the gas-free RPC to obtain the fifth verification node's signature, passing the **5/9 signature verification**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-Ronin_exp` reproduces the forged withdrawals at block **14,442,834**:

- Two `withdrawERC20For` requests — withdrawal IDs **2,000,000 (173,600 WETH)** and **2,000,001 (25.5M USDC)** — executed by the bridge `0x1A2a1c938CE3eC39b6D47113c7955bAa9DD454F2`; the attacker (pranked in the PoC) is `0x098B716B8Aaf21512996dC57EB0615e2383E2f96`, the Lazarus-attributed address.
- Timeline: drain 23 March 2022; discovered 29 March 2022 when a 5,000 ETH withdrawal failed; loss **~$625M**; funds later partially recovered/frozen (~$5.7M recovered by Norwegian police; $40M frozen); Sky Mavis raised **$150M** (Binance-led).
- Registry notes: no smart-contract vulnerability — the bridge did exactly what the compromised 5-of-9 signatures told it to; the fix was adding validator nodes and revoking the stale Axie DAO allowlist.
