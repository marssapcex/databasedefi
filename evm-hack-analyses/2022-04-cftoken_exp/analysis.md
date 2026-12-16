# 2022-04 — Creat Future (CFToken): `_transfer` is declared `public` with no caller check, so anyone can move anyone's CF out of the PancakeSwap pair

**Incident summary:** **Creat Future** is a DeFi project on BNB Chain whose token **CF** ("Creat future", `0x8B7218CF6Ac641382D7C723dE8aA173e98a80196`, Solidity v0.6.12, optimizer 999 runs) implemented its ERC-20 transfer helper **`_transfer(address from, address to, uint256 amount)` as `public` instead of `internal`** — and did **not validate** the caller or the `from` address. On **11 April 2022**, an attacker (`0xde33456644c08c4CeFa05237D429CCDa158FE0b5`, via 6 transactions) **called `_transfer` directly with arbitrary `from` addresses** to move **4.2 million CF** out of holders' wallets and the **CF/USDT PancakeSwap pair** (`0x7FdC0D8857c6D90FD79E22511baf059c0c71BF8b`) — the registry PoC (`2022-04-cftoken_exp`, BSC fork block **16,841,980**) pulls **1,000 CF** straight out of the pair in a single external call and keeps **930 CF** after the token's 7% buy fee is skimmed and re-routed; the real tx is `0xc7647406542f8f2473a06fea142d223022370aa5722c044c2b7ea030b8965dd0`. The attacker **swapped the stolen CF for BNB** — at least **4,200 BNB** — and cashed out via **Tornado Cash**. Total loss: **~$1.9 million** (SlowMist; "around $1.9 million" per other trackers), and the CF price crashed to near zero in the CF/USDT pair. Some observers speculated the vulnerable public function may have been added intentionally (an inside job), given how gratuitous the exposure is; the project was an early-stage DeFi venture. The bug is the simplest kind of **access-control/visibility** flaw: never leave a balance-mover callable by anyone.

| Field | Value |
|---|---|
| Date | 11 April 2022 (fork block **16,841,980**) |
| Chain / block | BSC |
| Vulnerable contract | `CFToken` ("Creat future", CF) — `0x8B7218CF6Ac641382D7C723dE8aA173e98a80196` (Solidity v0.6.12, optimizer 999 runs) — `public` `_transfer` with no caller/`from` validation |
| Victim pool | CF/USDT PancakeSwap pair — `0x7FdC0D8857c6D90FD79E22511baf059c0c71BF8b` (plus any holder's balance) |
| Attacker | `0xde33456644c08c4CeFa05237D429CCDa158FE0b5` (BSC); PoC `DefaultSender` `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38` |
| Attack tx | `0xc7647406542f8f2473a06fea142d223022370aa5722c044c2b7ea030b8965dd0` (BSC) |
| Loss | **~$1.9M** (4.2M CF moved; ≥4,200 BNB cashed out via Tornado Cash); PoC: 1,000 CF pulled from the pair, 930 CF kept |
| Bug class | Access control / visibility — the ERC20 `_transfer` helper was declared `public` instead of `internal`, exposing an arbitrary `from`/`to`/`amount` balance-mover with no caller authorization |

## Sources (analysis articles)

1. **Fairyproof** — *Weekly Blockchain Security Report Apr 11 to Apr 17*, 18 April 2022 — <https://medium.com/coinmonks/weekly-blockchain-security-report-by-fairyproof-apr-11-to-apr-17-ee3c63e4b451>
2. **SlowMist** — *Hacked — CF* entry (2022-04-11), SlowMist Hacked database — <https://hacked.slowmist.io/?c=BSC&page=17>
3. **Web3 is Going Just Great** — *Attacker drains Creat Future tokens through flaw that allows anyone to transfer the contents of another person's wallet*, 11 April 2022 — <https://www.web3isgoinggreat.com/?id=2022-04-11-0>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Fairyproof — "Weekly Blockchain Security Report Apr 11 to Apr 17" (rewrite)

On **April 11, Creat Future**, an application deployed on the BNB Chain, was attacked. The attacker's address was `0xde33456644c08c4CeFa05237D429CCDa158FE0b5` on the BNB Chain; the attacked contract was deployed at `0x8B7218CF6Ac641382D7C723dE8aA173e98a80196`. In this incident the hacker exploited crypto assets valued at **$1.9 million**. The vulnerability was that the token contract **didn't have a proper validation for an input address**. The Creat Future token (CF) contract had a **`_transfer` function whose visibility was `public`**, and the function had a **`from` parameter which was an address but wasn't validated**. Therefore, **anyone could call this function to transfer the CF tokens from the "from" address specified**. The hacker exploited this vulnerability to launch **6 transactions** to transfer a total of **4.2 million CF tokens** and exchanged them into at least **4,200 BNB**, and cashed out via **Tornado Cash**.

---

## 2. SlowMist — Hacked database entry (rewrite)

**2022-04-11, CF.** "There is a fundamental vulnerability in the CF token contract that allows anyone to transfer someone else's CF balance. The losses so far are around **$1.9 million**, while the CF/USDT trading pair on PancakeSwap has been affected." Amount of loss: **$1,900,000**. Attack method: contract vulnerability.

---

## 3. Web3 is Going Just Great — entry (rewrite)

An attacker stole about **$1.9 million** after exploiting a bug in the smart contract for the **Creat Future** token. The contract's **transfer function was defined as `public`, with no validation on the caller**, allowing anyone to transfer tokens from any wallet. An attacker quickly exploited this flaw to drain millions of $CF tokens from various wallets, then exchange and tumble them to cover their tracks. The attacker made off with about $1.9 million, and the value of $CF crashed. $CF was an asset belonging to Creat Future, an early-stage DeFi project. Some have speculated that the hack was an inside job, and the vulnerable function was added intentionally.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-cftoken_exp` reproduces the drain at **BSC block 16,841,980** (real tx `0xc7647406542f8f2473a06fea142d223022370aa5722c044c2b7ea030b8965dd0`):

- With a single external call to the `public` `_transfer(pair, attacker, 1000e18)`, the attacker moves **1,000 CF** directly out of the **CF/USDT PancakeSwap pair** `0x7FdC0D8857c6D90FD79E22511baf059c0c71BF8b`; the token's 7% buy fee routes part of it back through the fee handler, leaving a net **930 CF** (`930,000,000,000,000,000,000` raw) to the attacker.
- Live: 6 transactions, **4.2M CF** stolen across wallets/pair, swapped for **≥4,200 BNB**, cashed out via Tornado Cash; loss **~$1.9M**; attacker `0xde33456644c08c4CeFa05237D429CCDa158FE0b5`.
- Registry notes: CFToken Solidity v0.6.12+commit.27d51765, optimizer enabled, 999 runs.
