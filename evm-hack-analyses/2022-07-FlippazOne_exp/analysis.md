# 2022-07 — FlippazOne: `ownerWithdrawAllTo(address)` has no `onlyOwner` and no auction-end guard, so anyone can send the auction's ETH balance to any address

**Incident summary:** **FlippazOne** was a single-NFT auction contract on Ethereum — **`0xE85A08Cf316F695eBE7c13736C8Cc38a7Cc3e944`** (Solidity v0.8.15, optimizer 200 runs). Its withdrawal function **`ownerWithdrawAllTo(address)`** sent the **contract's whole ETH balance to any address the caller chose** — unlike the other withdrawal paths, it had **no `onlyOwner` modifier and no auction-end check** (CWE-284 / SWC-105, unprotected withdrawal). The auction started on **5 July 2022**; over the next day, bidders' ETH was drained **twice**, **5.15 ETH in total**:
- At **19:30 UTC on 5 July**, a bot (`0x56d8…`) called `ownerWithdrawAllTo` at **1,000 gwei** (tx `0x8bded20c1db5a1d5f595b15e682a95ce11d3c895d6031147fa49c4ffa5729a30`); a **generalized Flashbots frontrunner** copied the pending call and **landed first in the same block** (tx `0xf2cc19d4c8bfb04e35789e9b716c5f1ba8b893df3a821b104ed5f845230a3762`), taking the **1.15 ETH** bid;
- the next day, a new **4 ETH** bid (~$4,700 at the time) was withdrawn by an EOA **11 minutes** after it arrived;
- the creator called **`endAuction`** about 80 minutes after the second drain.

Total reported loss: **~$7,000 (5.15 ETH)**. The registry's registry PoC (`2022-07-FlippazOne_exp`, fork block **15,083,765**) stands in for the incident on a fork where the contract holds **1.15 ETH** of honest bidders' funds: the attacker (PoC `DefaultSender` `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38`, recipient `0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf` = `vm.addr(1)`) places its own **2.0 ETH** bid and calls the unprotected `ownerWithdrawAllTo`, walking off with the **full 3.15 ETH** balance — **netting +1.15 ETH** of other people's money. The lesson: a fund-moving function missing the modifer that all its siblings have is invisible in a glance-through review — the real-world loss was small but the pattern (unprotected withdrawal; public mempool front-running) is universal.

| Field | Value |
|---|---|
| Date | 5–6 July 2022 (fork block **15,083,765**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `FlippazOne` — `0xE85A08Cf316F695eBE7c13736C8Cc38a7Cc3e944` (Solidity v0.8.15+commit.e14f2714, optimizer 200 runs) — `ownerWithdrawAllTo(address)` missing `onlyOwner` and auction-end check |
| Victim | Anyone who placed a bid in the auction; escrowed ETH sat in the contract balance with no access control protecting it |
| Attacker (PoC) | `msg.sender` = `0x1804c8AB1F12E6bbf3894d4083f33e07309d1f38`; withdrawal recipient `0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf` (`vm.addr(1)`) |
| Attack tx | live: bot's `ownerWithdrawAllTo` `0x8bded20c1db5a1d5f595b15e682a95ce11d3c895d6031147fa49c4ffa5729a30` (1,000 gwei); Flashbots frontrunner `0xf2cc19d4c8bfb04e35789e9b716c5f1ba8b893df3a821b104ed5f845230a3762` |
| Loss | **5.15 ETH (~$7K)** total across two drains (1.15 ETH + 4 ETH); PoC: full 3.15 ETH balance (net +1.15 ETH) |
| Bug class | Broken access control — fund-moving functions missing the `onlyOwner` modifier (CWE-284 / SWC-105 unprotected withdrawal) |

## Sources (analysis articles)

1. **Smart Contract Hacking** — *FlippazOne Hack (2022) — $7K* — <https://smartcontractshacking.com/hacks/flippazone-hack-2022>
2. **zzzuhaibmohd** — *defiHacks_via_Hardhat — FlippazOne Missing Access Control* — <https://github.com/zzzuhaibmohd/defiHacks_via_Hardhat>
3. **bertcmiller (Twitter)** — thread on the front-run drain, 5 July 2022 — <https://twitter.com/bertcmiller/status/1544496577338826752>

> The sections below are full English rewrites of the three sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Smart Contract Hacking — "FlippazOne Hack (2022) — $7K" (rewrite)

**Reported loss $7K — Jul 05, 2022 — Access Control.** FlippazOne was a single-NFT auction contract on Ethereum that **anyone could empty**. Its **`ownerWithdrawAllTo(address)`** function sent the contract's **whole ETH balance to any address the caller chose**. Unlike the other withdrawal paths, it had **no owner check and no auction-end check**. The auction started on July 5, 2022. Over the next day, bidders' ETH was drained twice, **5.15 ETH in total**.

1. At **19:30 UTC**, bot `0x56d8…` sent `ownerWithdrawAllTo` at **1,000 gwei** (tx `0x8bded20c1db5a1d5f595b15e682a95ce11d3c895d6031147fa49c4ffa5729a30`). A **generalized frontrunner copied the call and landed first in the same block through Flashbots** (`0xf2cc19d4c8bfb04e35789e9b716c5f1ba8b893df3a821b104ed5f845230a3762`).
2. The next day a new **4 ETH** bid, worth about **$4,700** at the time, was withdrawn by an EOA **11 minutes** after it arrived.
3. The creator called `endAuction` about 80 minutes after the second drain.

The case is catalogued as "Exploit/Access control" on the FlippazOne contract.

---

## 2. zzzuhaibmohd — "FlippazOne Missing Access Control" (rewrite)

The **`ownerWithdrawAllTo()`** function is missing the **`onlyOwner` modifier** check. Additionally, the check of whether the **auction is over is also missing**. As a result, any user can call the function and drain all the funds. (Related: 88mph's `init()` missing onlyOwner/initializer; the Parity Wallet `initWallet`; etc.) The Hardhat repo simulates the exploit on a mainnet fork.

---

## 3. bertcmiller — thread (rewrite)

The thread documents the public-mempool race: the withdrawal call submitted for the auction contract in the mempool was visible to generalized frontrunners, which copied the calldata and got included in the same block ahead of the original transaction via Flashbots, receiving the contract's ETH balance.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-07-FlippazOne_exp` forks Ethereum at block **15,083,765**:

- The contract `0xE85A08Cf316F695eBE7c13736C8Cc38a7Cc3e944` holds **1.15 ETH** of honest bidders' ETH; the attacker (PoC `DefaultSender`, recipient `vm.addr(1)`) bids **2.0 ETH** and then calls the unprotected **`ownerWithdrawAllTo(recipient)`**, which sends the **entire 3.15 ETH** balance out — netting **+1.15 ETH** of other people's money.
- Live: two drains within a day — 1.15 ETH via a Flashbots front-run of a 1,000-gwei call, then 4 ETH eleven minutes after it arrived; `endAuction` ~80 min later; total **5.15 ETH ≈ $7K**.
- Registry notes: deployed Solidity v0.8.15+commit.e14f2714, optimizer 200 runs; bug class "broken access control — fund-moving functions missing the `onlyOwner` modifier (CWE-284 / SWC-105)".
