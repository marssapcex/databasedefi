# 2021-03 — PAID Network: compromised deployer key → malicious `upgradeTo` → 59,471,745.571 PAID minted

**Incident summary:** PAID Network's ERC20 token lived behind an OpenZeppelin `AdminUpgradeabilityProxy`. The proxy admin and the token owner were a **single deployer key**; PAID's own post-mortem concedes that ownership had not been fully transferred when the team believed it had been, so the original deployer key still held `transferOwnership`/upgrade power. On **5 March 2021** an attacker holding that compromised key loaded the deployer address with ETH, called `transferOwnership` on the proxy, deployed a new malicious implementation, and pointed the proxy at it. The malicious logic could burn and re-mint; burning was necessary because PAID's maximum supply had already been reached. The attacker burned PAID held by the staking-rewards address and then called `mint()` for **59,471,745.571 PAID** in a single transaction, dumping 2,501,203 PAID on Uniswap for **2,040.4339 ETH** (≈$3M) before the team pulled the Uniswap liquidity at 21:01 UTC+2. SlowMist's post-hoc decompilation of the non-open-source implementation showed that `mint()` **was** access-controlled — the authorised minter was the attacker's own address `0x187…65be` — which points to a stolen key rather than an unauthenticated mint. The team relaunched the token (v2, airdropped to v1 holders, attacker's tokens erased) and moved control to a multisig.

| Field | Value |
|---|---|
| Date | 5 March 2021 (attack setup from 10:28 UTC+2; exploit 19:37 UTC+2; detected 20:17 UTC+2) |
| Chain / block | Ethereum mainnet; registry PoC forks at block **11,979,839** |
| Token proxy | `PAID` — `AdminUpgradeabilityProxy` `0x8c8687fC965593DFb2F0b4EAeFD55E9D8df348df` |
| Implementation (at exploit time) | `0xB828E66eB5B41B9Ada9Aa42420a6542CD095B9C7` (unverified, Solidity 0.6.8, optimizer off) |
| Attacker / privileged caller | EOA `0x18738290AF1Aaf96f0AcfA945C9C31aB21cd65bE` (the compromised deployer/owner key) |
| Mint tx | `0x4bb10927ea7afc2336033574b74ebd6f73ef35ac0db1bb96229627c9d77555a0` |
| Supporting txs (post-mortem) | fund deployer `0x28494ebc…18c7`; `transferOwnership` `0x733dd279…33d9`; deploy new impl `0xfe6eb580…d9b8`; burn `0x3a483dd8…4b9b`; approve Uniswap `0x1a23506c…4a38` |
| Loss | 59,471,745.571 PAID minted from nothing (≈$160M notional at pre-dump price, SlowMist cites "nearly $160 million"); 2,501,203 PAID realised for 2,040.4339 ETH ≈ **$3M** |
| Bug class | Access control / key management — single hot key controlling proxy upgrade + uncapped `mint()` |

## Sources (analysis articles)

1. **PAID Network (Kyle Chassé)** — *PAID Network Attack Postmortem, March 7, 2021* — <https://paidnetwork.medium.com/paid-network-attack-postmortem-march-7-2021-9e4c0fef0e07>
2. **SlowMist** — *SlowMist: Analysis of Paid Network's Hacked Event*, 6 March 2021 — <https://slowmist.medium.com/slow-mist-analysis-of-paid-networks-hacked-event-b13a44415131>
3. **Halborn (Rob Behnke)** — *Explained: The PAID Network Hack (March 2021)*, 9 March 2021 — <https://www.halborn.com/blog/post/explained-the-paid-network-hack-march-2021>

> The sections below are full English rewrites of the three articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. PAID Network (Kyle Chassé) — "PAID Network Attack Postmortem, March 7, 2021" (rewrite)

### Opening

Kyle Chassé's letter thanks the community for its support during the investigation of the attack that happened on **Friday, 5 March, at 20:00 UTC+2**. An attacker exploited the PAID Network deployer contract to steal over **59 million PAID** tokens. The attacker used a **compromised private key of the original contract deployer** to leverage the contract's **upgrade** function, then "upgraded" to a new contract with the ability to burn and re-mint tokens. With the upgraded contract the attacker minted **59,471,745.571 PAID**, which they proceeded to sell — **2,501,203 PAID** on Uniswap for **2,040.4339 ETH** before the attack was discovered at 20:17 UTC+2. On discovery the PAID team pulled liquidity from Uniswap, minimising damage, and asked holders to cease transactions. They called in industry experts (Cipherblade, Parsiq, Acheron, CertiK and Immunefi) to safeguard users and specify next steps.

To prevent further damage PAID Network announced it would **relaunch the token** to wipe the attacker from the ledger of holders, move control of the new token contract to a **multisig**, and commission comprehensive security and process audits.

### Timeline of events on 5 March 2021

- **10:28 UTC+2** — attacker loads the PAID Network deployer with funds.
- **19:37 UTC+2** — attacker takes control of the PAID token contract to mint tokens to himself.
- **20:17 UTC+2** — the team notices unusual transactions as the attacker sells large amounts of PAID on Uniswap.
- **20:45 UTC+2** — PAID Network initiates a war room to understand the attack.
- **21:01 UTC+2** — PAID Network pulls liquidity from Uniswap.
- **21:16 UTC+2** — the team starts calling in support partners (Cipherblade, Parsiq, Acheron, CertiK, Immunefi, etc.).
- **21:20 UTC+2** — the team announces the hack to the community and warns users not to transact.

### Technical analysis of the attack

The root cause was a combination of two vulnerabilities: a **leaked private key** and a **failure in key management**. "Our code was not compromised, and we maintain faith in our CertiK audit."

- The first failure was the private key leak. The team says it identified the cause and mitigated it, but is not disclosing details while the matter with the responsible party is unresolved. As far as they can tell, it was not a malicious leak.
- The second failure was key management. The compromised key provided access to the token contract and was used to modify it to allow burning and re-minting. **Burning was required in order to mint, because the max supply had already been reached.** The attacker sold the re-minted tokens on Uniswap until the team pulled liquidity.

"Ownership of the contract was not fully transferred, while we had reason to believe the transfer was total and complete to the fullest extent. We were mistaken, and assume full responsibility for our lack of thorough verification."

The attacker used the compromised key to do the following (with tx hashes as published):

1. Load the contract deployer address with ETH — `0x28494ebcd854735e4d84f55890f0a92376d1af17553d998b2ee391a25dbc18c7`.
2. Call `transferOwnership` on the PAID token contract from the PAID deployer address — `0x733dd279b3d24f3415f3850b8eceafc651c1998163dcd0352b9e83c46e2b33d9`.
3. Deploy a new contract — `0xfe6eb5800741e986d6375d8e3f94eefd00cc64ba8896389142fdb6162a34d9b8`.
4. Burn PAID tokens on the staking rewards address — `0x3a483dd881d98541ebbd51e9a64daa700546bae9c2b33a30c2192f9981334b9b`.
5. Mint 59,471,745.571 tokens, sent to the attacker's address — `0x4bb10927ea7afc2336033574b74ebd6f73ef35ac0db1bb96229627c9d77555a0`.
6. Approve trading on Uniswap for the attacker's address — `0x1a23506c2a53e9811ebe7ab9d78ba1ab9e02766d2440ff152437a3176a314a38`.
7. Sell 2,501,203 PAID on Uniswap for **2,040.4339 ETH** before being stopped by the liquidity pull. All funds (PAID and ETH) remain at `0x18738290af1aaf96f0acfa945c9c31ab21cd65be`.

### What's next for PAID Network

The post-mortem lists: relaunch the token contract to wipe the attacker's tokens (v2 PAID airdropped to v1 holders, with fair details to be worked out); move contract control to a **multisig** controlled by members of the C-level team so no single private key can compromise the network; and commission security process audits and adopt key-management best practice — "all private keys will be heavily secured if in use, or destroyed if not".

---

## 2. SlowMist — "SlowMist: Analysis of Paid Network's Hacked Event" (rewrite)

The Ethereum DApp PAID Network was attacked. The attacker minted nearly **160 million U.S. dollars** of PAID tokens through contract vulnerabilities and made a profit of **2,000 ETH (about 3 million U.S. dollars)**. The SlowMist team analysed the incident.

### Attack details analysis

Looking at the call flow of the whole attack, the process is very simple: the attacker ends the attack by calling a function with the signature **`0x40c10f19`** on the proxy contract. Looking up the signature shows that it corresponds to **`mint`** — so the attacker ends the process by directly calling `mint`. At first glance, one might conclude that `mint` is unauthenticated and allows arbitrary minting; Etherscan token-transfer analysis seems to support this.

But is that really the case? To verify, the logic of the specific implementation contract (`0xb8…9c7`) has to be examined. Because PAID Network uses an upgradeable model, the logic lives in a separate implementation — and that contract was **not open source** on Etherscan. SlowMist therefore used **decompilation**. After decompiling, an important fact emerged: the `mint` function **is authenticated**, and the authorised address is the attacker's address `0x187…65be`.

Why, then, could a function with authentication be called by the attacker? Since the contract is not open source, the finer logic could not be inspected; based on what is known, SlowMist's assessment is that the private key of `0x187…65be` was stolen, or some other cause allowed the attacker to call `mint` directly for arbitrary minting.

### Summary

Although the attack process was simple, the detailed analysis produced an important finding — and it sounds the alarm once more about **excessive authority**. If the authentication granted to `mint` had been a multi-signature address or used some other permission-distribution method, this attack would not have occurred.

**Reference:** the attack transaction — `0x4bb10927ea7afc2336033574b74ebd6f73ef35ac0db1bb96229627c9d77555a0`.

---

## 3. Halborn (Rob Behnke) — "Explained: The PAID Network Hack (March 2021)" (rewrite)

On 5 March 2021 the PAID Network smart contract was compromised. Exploiting flaws in how the contract was secured and managed, the attacker extracted approximately **$100 million** worth of PAID tokens and converted about **$3 million** of it into Ether before being blocked by the team.

### How the hack worked

The PAID attacker took advantage of **poor key-management practices** at PAID, not a vulnerability in the smart contract. The network relied on a **single private key** to manage the contract; by compromising that key, the attacker gained control over the contract's upgrade functionality. With that control, the attacker upgraded and replaced the original contract with a malicious version allowing tokens to be burned and minted. **Burning was necessary because the maximum supply of PAID had already been reached.** By destroying existing tokens and minting new ones, the attacker created brand-new tokens under their control: in total **59,471,745.571 PAID**, of which **2,501,203** were converted to Ether before the team could block PAID/ETH swaps on Uniswap; the **2,040.4339 ETH** produced were worth over $3 million.

### Lessons learned

The PAID contract had previously passed a security audit (a CertiK audit of PAID Network), and this hack did not exploit any smart-contract vulnerability. However, the weakness it did exploit — a **single private key controlling vital functionality** — could have been identified and communicated as a point of risk: one user having full control of the contract functions. Following the hack the PAID team implemented key-management best practices, including multi-signatures for critical functionality such as contract upgrades, and planned to audit its processes. Halborn's takeaway: private-key security is not just a problem for blockchain users — platforms built on smart contracts must also protect against account compromise.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-03-PAID_exp` reproduces the mint primitive on a mainnet fork at block **11,979,839** against:

- proxy `0x8c8687fC965593DFb2F0b4EAeFD55E9D8df348df` (stock OpenZeppelin `AdminUpgradeabilityProxy`, Solidity 0.6.8, optimizer off; implementation read from the EIP-1967 slot and `delegatecall`ed);
- implementation `0xB828E66eB5B41B9Ada9Aa42420a6542CD095B9C7` (owner-only `mint(address, uint256)`, no `MAX_SUPPLY` check, no per-call cap, no timelock).

The PoC pranks the privileged key (`0x18738290AF1Aaf96f0AcfA945C9C31aB21cd65bE`) and calls `mint(address(this), 59_471_745_571_000_000_000_000_000)`. The trace confirms:

| Quantity | Before | After |
|---|---:|---:|
| `totalSupply` (slot 103) | 535,245,710.139 PAID | 594,717,455.71 PAID |
| **delta minted** | — | **59,471,745.571 PAID** (+11.11% of old supply, +10% of new) |
| attacker balance | 0 | 59,471,745.571 PAID |

Because the call goes through the proxy as a `delegatecall`, the inflated supply is the canonical PAID supply seen by integrators, DEXes and holders. Market dumping — the second half of the live incident — is off-chain monetisation and is not reproduced by the harness.
