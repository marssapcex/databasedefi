# 2022-10 — Xave Finance: a SafeSnap/Zodiac Reality `DaoModule` left at its insecure default (`timeout = 1 s`, `minimumBond = 0`, self-answerable question) lets anyone pass a proposal instantly and mint 100,000,000,000,000 RNBW

**Incident summary:** On **8 October 2022** (Ethereum block **15,704,736**, tx `0xc18ec2eb7d41638d9982281e766945d0428aaeda6211b4ccb6626ea7cff31f4a`) **Xave Finance** (formerly HaloDAO) lost control of its token contracts via a **SafeSnap / Zodiac Reality `DaoModule`** — `0x8f9036732b9aa9b82D8F35e54B71faeb2f573E2F` (Solidity `>=0.8.0`) — attached to the Xave Finance **Gnosis Safe multisig** `0x7eaE370E6a76407C3955A2f0BBCA853C38e6454E` that owned `$RNBW`, `$LPOP` and the `PrimaryBridge`. BlockUnderFire's classification: **"library misconfiguration, CWE-453: Insecure Default Variable Initialization"** — the DAO system allowed the attacker to propose and then **execute immediately**: the `zodiac-module-reality` `DaoModule`'s default setting had not been changed, and one of those parameters was precisely the one that gave the module **time to check a proposal before accepting it** (BlockUnderFire/Ancilia: "DaoModule misconfig exploit on HaloDao contracts… `DaoModule.sol#L261-L264`").

Mechanism (SlowMist):
1. the attacker deployed attack contract `0xE167cdAAc8718b90c03Cf2CB75DC976E24EE86D3` (EOA `0x0f44f3489D17e42ab13A6beb76E57813081fc1E2`);
2. it called **`executeProposalWithIndex()`** on the `DaoModule` `0x8f90…3E2F` with a proposal answered through **Reality.eth** (`Realitio` `0x325a2e0F3CCA2ddbaeBB4DfC38Df8D19ca165b47`) by the attacker itself — the "DAO vote" was a Reality question with **a 1-second timeout and zero minimum bond**, so the attacker posted the bond, answered, waited 1 second and executed;
3. the proposal's content was to call **`mint()`** — **100,000,000,000,000 RNBW (100 trillion tokens, 1e32 wei)** — and to **transfer ownership** of the contracts to the attacker;
4. the attacker swapped the minted RNBW for xRNBW, held at `0x0f44f348…c1E2`; Xave Finance: "we have identified the likely cause of the old token compromise and it seems to be caused by an external dependency (related to the DAOModule component of Gnosis' SafeSnap) that was linked to this old token contract for off-chain governance voting". The new tokens were frozen / validators intervened — SlowMist records the realized loss at just **$635** (dollar value of the drained pool), while the mint itself was 100 trillion RNBW.

**Loss: 100,000,000,000,000 RNBW minted (1e32 wei) + full ownership of `$RNBW` (`0xE94B97b6b43639E238c851A7e693F50033EfD75C`), `$LPOP` (`0x6335A2E4a2E304401fcA4Fc0deafF066B813D055`) and `PrimaryBridge` (`0x579270F151D142eb8BdC081043a983307Aa15786`) seized from the multisig; realized $ value in the pool ≈ $635 per SlowMist** — the headline is the governance takeover, not the cash. Bug class: **broken access control / misconfigured governance — the module's "DAO vote" is a self-answerable Reality question with a 1-second timeout and zero minimum bond, executable by anyone**.

| Field | Value |
|---|---|
| Date | 8 October 2022 (block **15,704,736**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `DaoModule` (SafeSnap / Zodiac Reality Module fork) `0x8f9036732b9aa9b82D8F35e54B71faeb2f573E2F` (pragma `>=0.8.0`) |
| Trusted oracle | Reality.eth `0x325a2e0F3CCA2ddbaeBB4DfC38Df8D19ca165b47` |
| Victim | Xave Finance Gnosis Safe multisig `0x7eaE370E6a76407C3955A2f0BBCA853C38e6454E` |
| Affected assets | `$RNBW` `0xE94B97b6b43639E238c851A7e693F50033EfD75C`, `$LPOP` `0x6335A2E4a2E304401fcA4Fc0deafF066B813D055`, `PrimaryBridge` `0x579270F151D142eb8BdC081043a983307Aa15786` |
| Attacker | EOA `0x0f44f3489D17e42ab13A6beb76E57813081fc1E2`; contract `0xE167cdAAc8718b90c03Cf2CB75DC976E24EE86D3` |
| Attack tx | `0xc18ec2eb7d41638d9982281e766945d0428aaeda6211b4ccb6626ea7cff31f4a` |
| Loss | **100,000,000,000,000 RNBW minted** + ownership seized; realized pool value ≈ **$635** (SlowMist) |
| Bug class | Broken access control / misconfigured governance — self-answerable Reality question, 1 s timeout, 0 bond |

## Sources (analysis articles)

1. **SlowMist Hacked** — Xave Finance entry, 2022-10-09 — <https://hacked.slowmist.io/?c=&page=75>
2. **BlockUnderFire (AccessDenied)** — *2022 — Hacktober in DeFi* (October 2022 monthly review) — <https://rya-sge.github.io/access-denied/2022/12/11/hacktober-defi/>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist Hacked — Xave Finance entry (rewrite)

**2022-10-09 — Hacked target: Xave Finance.** The Xave Finance project was hacked, resulting in a **1000× increase in RNBW issuance**. The attack transaction is `0xc18ec2eb7d41638d9982281e766945d0428aaeda6211b4ccb6626ea7cff31f4a`. The attacker first creates the attack contract `0xe167cdaac8718b90c03cf2cb75dc976e24ee86d3`. The attack contract calls the **`executeProposalWithIndex()`** function of the `DaoModule` contract `0x8f90…` to execute the proposal. **The content of the proposal is to call the `mint()` function to mint 100,000,000,000,000 RNBWs and transfer ownership rights to the attacker.** Finally, the hacker exchanged it for xRNBW, stored at the attacker's address (`0x0f44f3489D17e42ab13A6beb76E57813081fc1E2`). Amount of loss: **$635**. Attack method: contract vulnerability. (Xave Finance's own tweet: the likely cause of the old token compromise is an external dependency related to the DAOModule component of Gnosis' SafeSnap linked to the old token contract for off-chain governance voting.)

---

## 2. BlockUnderFire — "2022 — Hacktober in DeFi" (rewrite)

**2022-10-09 / Xave Finance / DAO — amount of loss: $635.** Vulnerability: **library misconfiguration, CWE-453: Insecure Default Variable Initialization**. The DAO system had a vulnerability allowing the attacker to issue a proposal to the DAO and then execute it immediately. The attackers profited by **minting 100,000,000,000,000 tokens** and swapping them in the two Uniswap RNBW:ETH pools. The issue concerned the use of the library **`zodiac-module-reality`**: **the default setting had not been changed and one of those parameters was precisely the one that gave the Gnosis module the time to check the proposal before accepting it.** References: Ancilia, Xave Finance post-mortem; DaoModule misconfig exploit on HaloDAO contracts, `zodiac-module-reality` `DaoModule.sol#L261-L264`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-XaveFinance_exp` forks Ethereum at block **15,704,736**:

- PoC: `DaoModule.executeProposalWithIndex()` from `0xE167…86D3` executes a Reality question the attacker answers itself (timeout 1 s, minimum bond 0) → proposal calls `mint(attacker, 1e32)` and `transferOwnership(attacker)` on RNBW/LPOP/PrimaryBridge: **100 trillion RNBW** minted; swapped to xRNBW (tx `0xc18ec2eb…1f4a`).
- Registry notes: module `pragma solidity >=0.8.0`; Reality oracle `^0.4.x`-era; bug class "broken access control / misconfigured governance — the module's 'DAO vote' is a self-answerable Reality question with a 1-second timeout and zero minimum bond, executable by anyone".
