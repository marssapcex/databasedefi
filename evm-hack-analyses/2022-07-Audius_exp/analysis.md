# 2022-07 — Audius Governance: the proxy's `proxyAdmin` sits in storage slot 0, so the `Initializable` flags read "truthy", `initialize()` can be re-called and the attacker rewrites governance to drain 18.56M AUDIO

**Incident summary:** **Audius** is a decentralized music-streaming platform on Ethereum. Its upgradeable contracts use an **`AudiusAdminUpgradabilityProxy`** that stores the **`proxyAdmin` address in storage slot 0** — the same slot where OpenZeppelin's **`Initializable`** keeps its `initialized` and `initializing` booleans (first and second bytes). Because the proxyAdmin address's **last byte is `0xac`** and second byte is `0xab`, both booleans **read as truthy**, so the `initializer` modifier's `require(initializing || isConstructor() || !initialized, "Contract instance has already been initialized")` **always succeeded**; and because `initializing` was already true, the call was not considered a `topLevelCall`, so both flags were left unchanged — allowing **repeated invocations of any function using the `initializer` modifier**. On **23 July 2022** (fork block **15,201,793**) the attacker (`0xa0c7BD318D69424603CBf91e9969870F21B8ab4c`, attack contract `0xbdbb5945f252bc3466a319cdcc3ee8056bf2e569`) **called `initialize` again on the `Governance` (`0x4DEcA517D6817B6510798b7328F2314d3003AbAC` proxy, logic `0x1c91af03…b44b`), `Staking` and `DelegateManagerV2` contracts** and:
1. **re-defined voting** on the Audius protocol and **modified the governance contract's guardian address**;
2. **set the governance address of both the Staking & DelegateManagerV2 contracts to a custom deployment of Audius governance** (the attacker contract `0xbdbb5945…`);
3. **marked a second erroneous delegation of 10,000,000,000,000 $AUDIO to themselves** — the attacker tried to pass a governance vote (first proposal failed, second passed) and **transferred 18,564,497.22 AUDIO from the community treasury**;
4. dumped the AUDIO and **swapped it for 704.18 ETH (~$1.09M) on Uniswap** (AUDIO/WETH pair `0xC730EF0f4973DA9cC0aB8Ab291890D3e77f58F79`). Attack txs include `0xfefd829e…a984`, `0x3c09c630…d5d5`, `0x4227bca8…0dc9`, `0x82fc2399…28b3`.

Audius was alerted ~30 minutes after the first delegation attempt, found the bug in under an hour and deployed an initial fix; the **OpenZeppelin team had audited the exploited contracts twice in two years and the bug was not caught**. The registry PoC (`2022-07-Audius_exp`, fork block 15,201,793) reproduces the re-initialization takeover: loss **704.18 ETH (~$1.08M)** from draining **18,564,497.82 AUDIO**. Compiler: Solidity v0.5.17, optimizer 200 runs.

| Field | Value |
|---|---|
| Date | 23 July 2022 (fork block **15,201,793**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contracts | `Governance` logic `0x1c91af03a390b4c619b444425b3119e553b5b44b` behind proxy `0x4DEcA517D6817B6510798b7328F2314d3003AbAC`; `AudiusAdminUpgradabilityProxy` (proxyAdmin in slot 0 colliding with `Initializable` flags); also `Staking` & `DelegateManagerV2` |
| Victim | Audius Governance treasury (~18.75M AUDIO) + AUDIO/WETH Uniswap V2 pair `0xC730EF0f4973DA9cC0aB8Ab291890D3e77f58F79` |
| Attacker | EOA `0xa0c7BD318D69424603CBf91e9969870F21B8ab4c`; contract `0xbdbb5945f252bc3466a319cdcc3ee8056bf2e569` |
| Attack txs | `0xfefd829e246002a8fd061eede7501bccb6e244a9aacea0ebceaecef5d877a984`; `0x3c09c6306b67737227edc24c663462d870e7c2bf39e9ab66877a980c900dd5d5`; `0x4227bca8ed4b8915c7eec0e14ad3748a88c4371d4176e716e8007249b9980dc9`; `0x82fc23992c7433fffad0e28a1b8d11211dc4377de83e88088d79f24f4a3f28b3` |
| Loss | **18,564,497.82 AUDIO → 704.18 ETH (~$1.08M; ~$6.05M at the AUDIO peak price)** |
| Bug class | Uninitialized/re-initializable upgradeable proxy via storage-layout collision → permissionless governance takeover |

## Sources (analysis articles)

1. **Frontal** — *Audius Hacked, $6M Stolen*, 22 August 2022 — <https://frontal.io/audius-exploited-for-6-million/>
2. **CryptoSlate** — *Attackers stole $6 million from Audius by exploiting a bug in the contract*, 26 July 2022 — <https://cryptoslate.com/attackers-stole-6-million-from-audius-by-exploiting-a-bug-in-the-contract/>
3. **DEV Community (bloqarl)** — *Audius lost 18 million tokens because its proxy kept the admin in slot 0*, 20 November 2026 — <https://dev.to/bloqarl/audius-lost-18-million-tokens-because-its-proxy-kept-the-admin-in-slot-0-a-proxy-upgradeability-4bje>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Frontal — "Audius Hacked, $6M Stolen" (rewrite)

The attacker's re-initialization of Audius contracts caused a **collision with OpenZeppelin's `Initializable` contract's `initialized` and `initializing` boolean state**, which are also stored in **slot 0** (the first and second bytes). Because the **last byte of the proxyAdmin address is `0xac`**, `initialized` was interpreted as a truthy value; similarly, because the **second byte of the proxyAdmin address is `0xab`**, `initializing` was also interpreted as a truthy value. This caused the `initializer()` modifier to always succeed:

```solidity
require(initializing || isConstructor() || !initialized, "Contract instance has already been initialized");
```

Furthermore, because `initializing` was already true, the call was **not considered to be a top-level call**, which meant that both `initializing` and `initialized` were left unchanged. This allowed for **repeated invocations of any function which used the `initializer` modifier**. Using this bug, the attacker was able to call the initializer method of deployed Audius contracts that implement `Initializable` and change storage state intended to be set only once in initialization. Specifically, the attacker called `initialize` on the **Governance, Staking & DelegateManagerV2** contracts.

With this, the attacker was able to: (1) **re-define voting** on the Audius protocol and modify the governance contract's **guardian address**; (2) set the governance address of both the Staking & DelegateManagerV2 contracts to that of a **custom deployment of the Audius governance contract** (`0xbdbb5945f252bc3466a319cdcc3ee8056bf2e569`) and abuse the Audius protocol by **marking a second erroneous delegation of 10,000,000,000,000 $AUDIO to themselves** in an attempt to pass a governance vote, which did pass and transferred the funds; (3) **transferring 18,564,497 $AUDIO tokens from the community treasury**.

---

## 2. CryptoSlate — "Attackers stole $6 million from Audius" (rewrite)

Decentralized music streaming platform **Audius** was exploited on **July 23** when an attacker exploited a vulnerability in its governance smart contract code. According to Audius' analysis of the hack, the attacker stole **over 18.5 million AUDIO tokens**, worth around **$6.05 million** at the time. The hacker identified a flaw in the **contract initialization code** that helped the perpetrator manipulate Audius' **governance, staking, and delegation** contracts. Through the exploit, the attacker **re-defined voting** on the Audius protocol and attempted to **delegate 10 trillion AUDIO tokens twice** to their wallet to pass governance proposals; the first attempt failed but the second malicious proposal was passed. This enabled the attacker to **steal 18,564,497 AUDIO tokens from the community treasury** and transfer them to an Ethereum wallet. The attacker then **swapped the stolen tokens for 704.17 Ether (ETH)**, valued at over **$1.09 million** at the time, on Uniswap. The Audius team was first alerted to the exploit over half an hour after the attacker's first attempt to delegate 10 trillion AUDIO tokens; the team found the bug in less than an hour and deployed an initial fix. The exploited contracts were **audited twice in a span of two years by the OpenZeppelin team, but the bug was not caught**.

---

## 3. DEV Community — "Audius lost 18 million tokens because its proxy kept the admin in slot 0" (rewrite)

In July 2022 someone called **`initialize` a second time on Audius's governance contract, and it went through**. The proxy in front of it, **`AudiusAdminUpgradabilityProxy`**, kept its **`proxyAdmin` address in storage slot 0**. OpenZeppelin's `Initializable` keeps its `initialized` and `initializing` flags **in slot 0 as well**. With an address sitting on top of those two booleans, the initializer check could always pass. The attacker **re-initialized Governance, Staking and DelegateManagerV2 with their own settings** and passed a proposal that moved **18,564,497 AUDIO** out of the community treasury. (Audius post-mortem.)

The checklist lessons: **proxy variables belong in ERC-1967 slots**; a deploy script that creates the proxy and calls `initialize` in a second transaction leaves a window where someone else can initialize first; **every parent initializer must be called**; validate inputs in initializers; V2 setup should use `reinitializer(2)` passed to the upgrade via `upgradeToAndCall`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-Audius_exp` forks Ethereum at block **15,201,793**:

- Re-calling `initialize()` on the **Governance** proxy `0x4DEcA517D6817B6510798b7328F2314d3003AbAC` (logic `0x1c91af03…b44b`) and on **Staking/DelegateManagerV2** lets the attacker set themselves as governance admin and **delegate 10 trillion AUDIO**, then pass the vote that **transfers 18,564,497.82 AUDIO** from the treasury; the tokens are dumped into the AUDIO/WETH pair at `0xC730EF0f…8F79` for **704.18 ETH (~$1.08M)**.
- Live: attacker `0xa0c7BD318D69424603CBf91e9969870F21B8ab4c`, contract `0xbdbb5945f252bc3466a319cdcc3ee8056bf2e569`; txs `0xfefd…a984`, `0x3c09…d5d5`, `0x4227…0dc9`, `0x82fc…28b3`; Solidity v0.5.17 (optimizer 200 runs); two OpenZeppelin audits missed it.
- Registry notes: proxy admin address bytes `0x…abac` make `Initializable` slot-0 flags read true, so the `initializer` modifier is bypassed for repeated calls (uninitialized/re-initializable proxy via storage-layout collision → permissionless governance takeover).
