# 2021-09 — SushiSwap MISO Dutch Auction: `batch()` reuses `msg.value` across `delegatecall`s

**Incident summary:** SushiSwap's MISO launchpad ran its raises with two auction types: batch auctions and **Dutch auctions**. The DutchAuction contract (`0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e`) imported a mixin library, **`BoringBatchable`**, whose `batch(bytes[] calls, bool revertOnFail)` executes every call in `calls[]` via `address(this).delegatecall(...)`. Inside a `delegatecall`, `msg.sender` and **`msg.value` persist**. So a user could batch several calls to `commitEth()` — each of which checks `msg.value` for the commitment — against the **same ETH**, committing more than they actually sent, and (worse) once the auction's hard cap had been reached, `commitEth()` **refunded any ETH over the cap instead of reverting**, so the batched calls could repeatedly refund the same ETH and drain the raise. On **17 August 2021** (17:40 UTC), **samczsun of Paradigm** found the bug while browsing a LobsterDAO discussion about the BIT-ETH MISO raise; he wrote a proof-of-concept within minutes (the vulnerability reused the same `msg.value`-in-a-loop pattern as the Opyn hack a year earlier — "two rights might make a wrong"). The BIT-ETH Dutch auction had already reached its max commitment, so the team chose to **admin-finalize the auction** (a rescue contract took a flash loan, bought up to the hard cap, and finalized) to remove the refund path instead of white-hacking the funds; all raised ETH and unsold tokens were preserved. **No funds were lost.** Over **109,000 ETH (~$350M at the time)** was reported at risk across the affected auctions. Sushi paused all future Dutch auctions with ETH commitments until a redeployed version. The registry PoC reproduces the bug on a fork at block 13,038,771: 100 ETH committed → 500 ETH returned → **+400 ETH** net.

| Field | Value |
|---|---|
| Date | Vulnerability reported 16 August 2021 to the team; exploited/seen 17 August 2021; the MISO incident announced 17 September 2021 (front-end supply-chain "hack" of 864.8 ETH, separate from this bug) |
| Chain / block | Ethereum mainnet; registry PoC forks at **13,038,771** |
| Vulnerable contract | `DutchAuction` (MISO market template 2) — `0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e` (Solidity v0.6.12, optimizer on, 200 runs), inheriting `BoringBatchable.batch()`; entry point `commitEth()` |
| Victim | The auction contract's own ETH balance / raised funds + unsold tokens |
| Reporter / whitehat | samczsun (Paradigm); rescue participants: Georgios Konstantopoulos, Dan Robinson, Duncan Townsend, Mitchell Amador, Joseph Delong, Mudit Gupta, Keno, Omakase |
| Attacker (PoC) | `ContractTest` harness `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` |
| Attack tx | — (bug found before exploitation; the exposure was ~109k ETH at risk) |
| Loss | **$0** — no user commitments or creator-minted tokens were lost; >109,000 ETH (~$350M) at risk |
| Bug class | `msg.value` reused across `delegatecall`s in a batched-call loop (value double-counting / refund amplification) |

## Sources (analysis articles)

1. **samczsun (Paradigm)** — *Two Rights Might Make A Wrong*, 17 August 2021 — <https://www.paradigm.xyz/2021/08/two-rights-might-make-a-wrong>
2. **SushiSwap / Omakase team** — *MISO Dutch Auction vulnerability postmortem*, 16 August 2021 — <https://hackmd.io/@353yQn6WTImF5o12LQXXfQ/Hy2ZDYFxF>

> The sections below are full English rewrites of the two articles (facts, figures and addresses preserved; wording is our own). The original articles at the links above are the authoritative text.

---

## 1. samczsun — "Two Rights Might Make A Wrong" (rewrite)

A common misconception in software is that if every component is individually verified safe, the system is also safe. In DeFi, where composability is second nature, composing two components might be safe most of the time — but it only takes one vulnerability to cause serious financial damage to hundreds or thousands of innocent users. samczsun tells how he found and helped patch a vulnerability that put over **109k ETH (~$350 million)** at risk.

### The encounter (9:42 AM)

Browsing the LobsterDAO group on Telegram, he noticed a discussion between @ivangbi_ and @bantg about a new raise on SushiSwap's **MISO** platform. MISO operates two kinds of auctions: **Dutch auctions** and **batch auctions**. The raise in question used a Dutch auction, so he opened the contract on Etherscan (`0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e`).

At 9:44 AM he skimmed the contract: the commit functions (`commitEth`, `commitTokens`, `commitTokensFrom`) seemed correctly implemented; the auction management functions (`setDocument`, `setList`, etc.) had proper access controls. Near the bottom he noticed `initMarket` had **no access controls**, and `initAuction` that it called had none either. He didn't expect that to be a vuln since `initAccessControls` checked the contract wasn't already initialized. But scrolling further he noticed the **`SafeTransfer` and `BoringBatchable`** libraries.

`BoringBatchable` is a mixin library that introduces batch calls to any contract that imports it, performing a **`delegatecall` on the current contract** for each calldata item provided:

```solidity
function batch(bytes[] calldata calls, bool revertOnFail) external payable returns (bool[] memory successes, bytes[] memory results) {
    successes = new bool[](calls.length);
    results = new bytes[](calls.length);
    for (uint256 i = 0; i < calls.length; i++) {
        (bool success, bytes memory result) = address(this).delegatecall(calls[i]);
        require(success || !revertOnFail, _getRevertMsg(result));
        successes[i] = success;
        results[i] = result;
    }
}
```

The function looked correctly implemented — but something nagged. He had seen something very similar before.

### The discovery (9:47 AM)

A little over a year earlier he had been in a Zoom call with the Opyn team after their hack: Opyn exercised multiple options with a single payment of ETH because its contracts used **`msg.value` in a loop** — token payments involved a separate `transferFrom` per iteration, but ETH payments merely checked whether `msg.value` was sufficient, allowing the same ETH to be reused.

"I realized that I was looking at the exact same vulnerability in a different form. Inside a delegatecall, `msg.sender` and `msg.value` are persisted. This meant that I should be able to batch multiple calls to `commitEth` and reuse my `msg.value` across every commitment, allowing me to bid in the auction for free."

At 9:52 AM he wrote a Remix proof-of-concept (his fork environment was broken after the London hard fork, so he improvised a command-line fork) and confirmed the exploit worked. At 10:13 he pinged Georgios Konstantopoulos for a second look and went back to look for ways to elevate severity: he'd noticed refund logic earlier. A refund was issued for any ETH sent **over the auction's hard cap**, even once the cap was hit — instead of rejecting the transaction, the contract simply refunded all of the ETH. "Suddenly, my little vulnerability just got a lot bigger … a 350 million dollar bug."

### The disclosure (10:38 AM)

After verifying with Georgios, he asked Georgios and Dan Robinson to reach Joseph Delong of Sushi. Within minutes Joseph responded, and they were in a Zoom call with Georgios, Joseph, Mudit, Keno and Omakase. At 11:10 Joseph set up another call including Duncan and Mitchell from **Immunefi**.

There were three options: (1) leave the contract and hope no one notices; (2) rescue the funds using the exploit, probably via Flashbots; (3) **rescue the funds by purchasing the remaining allocation and immediately finalizing the auction**, requiring admin permissions. They chose option 3 as cleanest.

### The preparation (11:26 AM – 12:54 PM)

In the ops room they wrote a rescue contract: take a flash loan, purchase up to the hard cap, finalize the auction, and repay the flash loan from the auction proceeds. Then they hit a problem: another active auction — a **batch auction** with no hard cap. Fortunately, with no hard cap there were also no refunds, so there was no way to drain ETH from that contract.

*(The Paradigm post recounts the finalization; the team confirmed the BIT-ETH auction finalized successfully within hours and tokens were claimed.)*

---

## 2. SushiSwap / Omakase — MISO Dutch Auction vulnerability postmortem (rewrite)

**August 16th, 2021, 17:40 UTC** — Sushi was alerted of a vulnerability within the MISO Dutch Auction contract (`0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e`). **No user commitments or creator-minted tokens have been lost.** The contracts were not pausable or upgradeable, but since the auction had reached its max commitment the team recommended the auction creator **immediately finalize the auction**, safeguarding funds from harm. No user action was required.

The current BIT-SUSHI auction remains unaffected, and no outstanding auctions are affected. The potential vulnerability centers on the `commitETH` function on the Miso Dutch Auction. **Combining `batch` with `commitETH`** creates a two-pronged issue: a user can both put up a commitment higher than `msg.value` — thereby draining any unsold tokens — and additionally **drain the raised funds on the contract as refunds** once the auction has reached max commitment. This vulnerability is effectively mitigated if the auction is finalized. It is caused by **incorrect handling of `msg.value`**. Both cases can be achieved within one transaction, letting the user walk away with all underlying ETH funds (by attempting to refund as many times as the user calls `commitETH`) and the unsold tokens.

All future planned auctions using the specific Dutch auction contracts with ETH commitments have been paused until an updated version is redeployed. Sushi immediately called in **Immunefi** to help mitigate and advise on the vulnerability and response measures.

---

## Addendum — the registry reproduction in numbers

The registry entry `2021-09-Sushimiso_exp` reproduces the bug on a mainnet fork at block **13,038,771**:

- The PoC calls `BoringBatchable.batch()` with several `commitEth()` calldata entries on `DutchAuction` `0x4c4564a1FE775D97297F9e3Dc2e762e0Ed5Dda0e` while sending a single `msg.value`; because `delegatecall` preserves `msg.value`, each batched `commitEth` sees the same ETH.
- Outcome at the fork: **100 ETH committed → 500 ETH returned** by the repeated refunds, a net **+400.00 ETH** to the attacker (registry net profit line: +400.00). In the live event this path was closed by finalizing the auction before anyone exploited it.
- Registry notes: `DutchAuction` Solidity **v0.6.12+commit.27d51765**, optimizer on, 200 runs; the incident's 16 August 2021 disclosure is recorded; note also the **separate** MISO event of 17 September 2021 — a front-end supply-chain attack by an anonymous contractor ("AristoK3"), by which **864.8 ETH** was stolen (not the `batch`/`msg.value` bug described here).
