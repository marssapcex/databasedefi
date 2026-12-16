# 2022-04 — Akutar NFT auction: push-refund loop DoS freezes the auction, and a `refundProgress >= totalBids` unit mix-up locks 11,539.5 ETH forever

**Incident summary:** **AkuDreams (Akutar)** is an NFT project whose **AkuAuction** contract — `0xF42c318dbfBaab0EEE040279C6a2588Fa01a961d`, Solidity v0.8.13 (optimizer 200 runs, non-proxy) — raised **11,539.5 ETH (~$34M)** in a 2-stage bid auction, holding all bid ETH pending **refunds of losing bids** and a **`claimProjectFunds()`** withdrawal by the team. The contract had **two independent bugs**, found by **BlockSec on 23 April 2022** (after NBA NFT):

1. **Push-refund DoS — `processRefunds()`.** Instead of letting each bidder pull their refund, the function **loops over the bidder array and `.call{value: refund}("")`-pushes ETH to each address**, reverting the whole transaction with `"Failed to refund bidder"` if any call fails. A bidder who is a contract whose `fallback()`/`receive()` **reverts** (or burns all gas) makes **every** `processRefunds()` invocation revert, so **no honest bidder can be refunded**. This **griefing was actually executed during the live drop** — by a community member, with **non-malicious intent to raise awareness** of secure contract practices, using a **toggle** in their contract to switch off the griefing (which they did after the team acknowledged the issue).
2. **Unit-mismatch `require` — `claimProjectFunds()`.** After refunds the team should be able to withdraw the proceeds. Its guard is `require(refundProgress >= totalBids, "Refunds not yet processed")` — but `refundProgress` is a **bidder-index cursor** while **`totalBids` is an NFT-count accumulator**; it should have compared `refundProgress` with **`_bidIndex`**. Because `refundProgress` can never reach `totalBids`, the requirement **can never be satisfied** and the **11,539.5 ETH raised is locked in the contract forever** (~$34M; Halborn, BlockSec's post-mortem).

The registry PoC (`2022-04-AkutarNFT_exp`) reproduces the **reverting-bidder DoS** on a mainnet fork at block **14,636,844**: two local bids (3.5 ETH + 3.75 ETH) from a contract whose `fallback()` always reverts, the malicious bidder `AkutarNFTExploit` (`0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` in the trace) blocking `processRefunds()` for everyone; the PoC cites the real refund-processing tx `0x62d280abc60f8b604175ab24896c989e6092e496ac01f2f5399b2a62e9feaacf`. BlockSec's analysis states the ETH can be locked forever; the community griefing contract was toggled off after the team acknowledged the issue so the refund flow could proceed as normal, but the second bug remained and the 11,539.5 ETH could not be claimed by the project.

| Field | Value |
|---|---|
| Date | April 2022 (fork block **14,636,844**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `AkuAuction` — `0xF42c318dbfBaab0EEE040279C6a2588Fa01a961d` (Solidity v0.8.13, optimizer 200 runs) — `processRefunds()` (push-payment loop, no failure isolation), `claimProjectFunds()` (wrong `refundProgress >= totalBids` guard) |
| Attacker (griefer) | a community member's contract with a **reverting fallback** (toggleable); PoC `AkutarNFTExploit` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (non-malicious, no ETH stolen) |
| Attack tx | real refund-processing tx `0x62d280abc60f8b604175ab24896c989e6092e496ac01f2f5399b2a62e9feaacf` (reverted) |
| Loss | **none stolen; 11,539.5 ETH (~$34M) locked forever** in the auction contract |
| Bug class | (1) Push-payment refund DoS — a single reverting contract bidder blocks the whole refund loop; (2) unit mismatch in `require(refundProgress >= totalBids)` — bidder-index cursor vs NFT-count accumulator — makes `claimProjectFunds()` permanently unreachable |

## Sources (analysis articles)

1. **BlockSec** — *How Akutar NFT loses 34M USD*, 23 April 2022 — <https://blocksecteam.medium.com/how-akutar-nft-loses-34m-usd-60d6cb053dff>
2. **Halborn** — *Explained: The Akutars NFT Incident (April 2022)*, 27 April 2022 — <https://www.halborn.com/blog/post/explained-the-akutars-nft-incident-april-2022>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording are our own).

---

## 1. BlockSec — "How Akutar NFT loses 34M USD" (rewrite)

We find two serious logic vulnerabilities in the **@AkuDreams** contracts (`0xf42c318dbfbaab0eee040279c6a2588fa01a961d`). The **first** vulnerability can cause a **DoS attack** and the **second** will make the project fund (**more than 34M USD**) **locked forever**.

The first vulnerability exists in **`processRefunds`**. This function has a loop that refunds each bid user's fund. However, the bidder can be a malicious contract that **reverts the transaction**. This can cause the invocation of `processRefunds` to revert, and **none of the users' refunds can be successful**. Fortunately, this vulnerability had not been exploited at the time of writing (BlockSec's note — a community griefing demonstration followed). We suggest the contract take these measures: ensure only **EOA** can bid; use an **ERC20 token (e.g. WETH)** instead of ETH; add a function that allows a user to get the refund by themselves.

The second vulnerability is a software bug. In **`claimProjectFunds`**, the project owner can claim the Ether in the contract. However, the `require` statement `require(refundProgress >= totalBids, "Refunds not yet processed")` has a bug: it should compare `refundProgress` with **`_bidIndex`** instead of `totalBids`. Due to this bug the requirement **will never be satisfied**, and the **11,539.5 Ether in the contract can be locked forever**. "We are surprised again (after the NBA NFT case yesterday) that how a high-profile project can neglect the basic software security practice. At least, the project should write enough test cases." The BlockSec team focuses on blockchain ecosystem security.

---

## 2. Halborn — "Explained: The Akutars NFT Incident (April 2022)" (rewrite)

In April 2022, the **Akutars NFT** project suffered a security incident due to multiple errors in the implementation of its auction smart contract. These errors caused **11,539.5 ETH** to be **permanently locked** within the smart contract.

The Akutars smart contract contained multiple logical and implementation errors. The first is an **out-of-gas Denial of Service (DoS)** vulnerability. Each instruction in the EVM has a gas cost, and Ethereum blocks have a gas limit; the contract's **`processRefunds`** function performs transfers to users' accounts, and if those accounts contain a smart contract, they execute its **fallback function**. Since these calls **do not restrict the gas usage** of the fallback, a malicious smart contract could consume all available gas, causing the transaction to revert. (Halborn's risk analysis: this DoS path was analyzed as un-triggered in their write-up.)

The smart contract code also included a bigger issue. The refund function included checks intended to verify a user didn't attempt to claim the same refund twice. However, instead of comparing the `refundProgress` variable to **`bidIndex`**, it required `refundProgress >= totalBids`. The value of `refundProgress` will never be equal to `totalBids`, so all attempts to claim refunds from the smart contract will fail. As a result, the **11,539.5 ETH** deposited into the smart contract is locked there permanently.

Both errors could have been detected and corrected during a smart contract audit. The failure to do so resulted in the permanent loss of approximately **$34 million** in ETH within the vulnerable smart contract.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-04-AkutarNFT_exp` reproduces the **push-payment DoS** on a mainnet fork at block **14,636,844**:

- The PoC sets up two local bids (**3.5 ETH + 3.75 ETH**) and a bidder contract `AkutarNFTExploit` whose **`fallback()` always reverts**; calling `processRefunds()` reverts for everybody — exactly the griefing done live (toggleable, non-malicious) during the drop.
- The PoC's fork state predates the token-distribution phase of the drop; the PoC notes the stranded amount is **11,539.5 ETH (~$34M)** per BlockSec/Halborn (the live contract's final balance) — no ETH was *stolen*; the funds became unrecoverable in-protocol.
- Registry notes: `AkuAuction` `0xF42c318dbfBaab0EEE040279C6a2588Fa01a961d`; Solidity v0.8.13 (`+commit.abaa5c0e`), optimizer on, 200 runs; real tx cited: `0x62d280ab…aacf`.
