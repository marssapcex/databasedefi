# 2022-03 — LI.FI: the pre-bridge swap facet executes arbitrary `callTo`/`callData`, so anyone can `transferFrom` every wallet that gave the diamond an infinite approval

**Incident summary:** **LI.FI** (Li.Finance) is a cross-chain swap/bridge aggregator. In March 2022 it had just deployed its own contracts — a **diamond** (`0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1`) whose **swap facet** (`0x73a499e043B03FC047189Ab1bA72EB595FF1fC8E`) performs **pre-bridge swaps** from caller-supplied parameters. The swap entry point accepts a list of swaps each with an **arbitrary `callTo` address and arbitrary calldata** — by design (to support any DEX) there was **no whitelist**, and the contract also lets the caller specify the **approve-to** target. On **20 March 2022 at 02:51 UTC** an attacker exploited this: instead of a real swap, they made the contract **call token contracts directly in its own context** — specifically `transferFrom` on **USDC, MATIC, RPL, GNO, USDT, MVI, AUDIO, AAVE, JRT and DAI** — pulling funds from **every wallet that had given LI.FI an unlimited approval** to a wallet the attacker controlled (29 wallets), starting with a small legitimate swap and then multiple direct token calls, and bridging the small amount at the end so the transaction looked normal. ~**$600K** was stolen ($587,500 or **205 ETH** at the time). LI.FI disabled all swap methods, reimbursed **29/29 wallets ($570k)** in under 18 hours (converting lost funds into an "angel investment" offer for the others), added a **whitelist of approved DEXs**, upgraded the diamond, and disabled **infinite approvals by default**. The registry PoC (`2022-03-LiFi_exp`, fork block **14,420,686**) reproduces a single batch sweeping tokens from **37 distinct prior approvers** into the attacker's receiver `0x878099F08131a18Fab6bB0b4Cfc6B6DAe54b177E` — the PoC's one transaction relies on all the addresses the diamond had ever been approved by. The Ethereum tx hash is `0xa055c1e29bfb3a71e752e2ef8dc5bf348f59d97884bb704abbf88b557139f790`.

| Field | Value |
|---|---|
| Date | 20 March 2022, 02:51 UTC (fork block **14,420,686**) |
| Chain / block | Ethereum mainnet (cross-chain aggregator; exploit on Ethereum) |
| Vulnerable contract | LI.FI diamond `0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1`; buggy swap facet `0x73a499e043B03FC047189Ab1bA72EB595FF1fC8E` |
| Attacker / receiver | receiver `0x878099F08131a18Fab6bB0b4Cfc6B6DAe54b177E`; PoC `from` user `0xC6f2bDE06967E04caAf4bF4E43717c3342680d76` + 37 other prior approvers |
| Attack tx | `0xa055c1e29bfb3a71e752e2ef8dc5bf348f59d97884bb704abbf88b557139f790` |
| Loss | **~$600K** ($587,500 / 205 ETH) from **29 wallets**; tokens: USDC, MATIC, RPL, GNO, USDT, MVI, AUDIO, AAVE, JRT, DAI; LI.FI reimbursed 29/29 wallets ($570k) |
| Bug class | Arbitrary external call / unvalidated `SwapData.callTo` + `approveTo` — the swap facet honours attacker-supplied `callTo.call(callData)` and `approve(approveTo, …)` with no whitelist, turning the "pre-bridge swap" step into a permissioned drain of every token the diamond was ever approved to spend |

## Sources (analysis articles)

1. **LI.FI (Zord4n)** — *LI.FI Smart Contract Vulnerability Post Mortem — 20th March: The Exploit*, 21 March 2022 — <https://blog.li.fi/20th-march-the-exploit-e9e1c5c03eb9>

> The section below is a full English rewrite of the article (facts, figures and addresses preserved; wording are our own). The original at the link above is the authoritative text.

---

## 1. LI.FI — "LI.FI Smart Contract Vulnerability Post Mortem — 20th March: The Exploit" (rewrite)

**TLDR:** ~$600K stolen from 29 wallets; users didn't have to do anything; the bug is fixed and deployed; 29/29 wallets reimbursed; the hacker was contacted.

**What happened?** On March 20th, 2022, an attacker exploited LI.FI's smart contract — specifically the **swapping feature which allows swaps before bridging**. Instead of actually swapping, they were able to **call token contracts directly in the context of LI.FI's contract**. Anyone who gave an **infinite approval** to the contract was vulnerable. As soon as the team was notified, they disabled all swap methods and worked on a fix. LI.FI alerted the community on Twitter, apologised, and took full responsibility for reimbursements.

**The attacker.** The exploit was done in **one transaction at 02:51 AM +UTC**, stealing around **$600k (current value $587,500 or 205 ETH) from 29 wallets**. The attacker took various tokens from users' wallets based on which token contracts the users had given infinite approvals: **USDC, MATIC, RPL, GNO, USDT, MVI, AUDIO, AAVE, JRT, DAI**. After the exploit the attacker swapped all tokens into ETH, still in the hacker's wallet. LI.FI contacted the attacker with no response, offering a generous bounty.

**The solution.** The vulnerability was located, a fix created, and the majority of affected users compensated in less than 18 hours: all 29 affected wallets were reimbursed, in the total amount of **$570k**. To reduce treasury damage, users were offered to transform the lost funds into an **angel investment into LI.FI** on the same terms as investors in the current funding round; of 4 users who got the offer, one accepted it partially and the rest were reimbursed.

**The vulnerability.** The hack took advantage of the **pre-bridge swap feature**. The contract allows a caller to pass an array of multiple swaps using **any address with arbitrary calldata** — a design that gave maximum flexibility in which DEXs and methods could be called, but also **allowed anyone to call other contracts, not just DEXs**. The contract only checks that the result of the swap(s) is enough tokens to continue the bridging operation. The attacker started with a **legitimate swap of a small amount**, followed by **multiple calls directly to various token contracts** — specifically the `transferFrom` method, which allowed funds to be transferred from users' wallets that had previously given infinite approval, **because the calls were performed within the context of the contract**, which had permission to transfer user funds. The attacker transferred the tokens to a separate wallet it controlled; once the transfers were done, the small amount swapped at the beginning was bridged and the transaction completed.

**Remediation:** disabled all swap methods; implemented a **whitelist** allowing calls only to approved DEXs; upgraded the contract to include the whitelist; re-enabled swaps; and **disabled infinite approvals by default**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-03-LiFi_exp` reproduces the exploit at block **14,420,686**:

- The PoC calls the LiFi diamond `0x5A9Fd7c39a6C488E715437D7b1f3C823d5596eD1`, which delegatecalls the swap facet `0x73a499e043B03FC047189Ab1bA72EB595FF1fC8E`; the attacker-supplied `callTo`/`callData` turns the "swap" into a sequence of `transferFrom` legs pulling tokens from **37 distinct prior approvers** (including the pranked `from` user `0xC6f2bDE06967E04caAf4bF4E43717c3342680d76`) to the receiver `0x878099F08131a18Fab6bB0b4Cfc6B6DAe54b177E`.
- Live impact: ~**$600K ($587,500 / 205 ETH)** from **29 wallets**; tokens drained: USDC, MATIC, RPL, GNO, USDT, MVI, AUDIO, AAVE, JRT, DAI; Ethereum attack tx `0xa055c1e29bfb3a71e752e2ef8dc5bf348f59d97884bb704abbf88b557139f790`.
- Registry source notes: bundled cBridge `Bridge` Solidity v0.8.9 (optimizer, 800 runs); PoC compiles under 0.8.10; the fix added a DEX whitelist and disabled infinite approvals by default.
