# 2022-10 — Rabby SwapRouter: `_swap()` executes whatever target and calldata the caller supplies, so an attacker makes the router call `transferFrom` on the users who had approved it — ~$200K (114 ETH + 179 BNB)

**Incident summary:** **Rabby** (the DeBank team's browser wallet) launched a built-in **Swap** feature on 14 September 2022; users had to approve Rabby's swap contract (`SwapRouter` `0x6eb211CAF6d304A76efE37D9AbDFAdDC2d4363d1`, Ethereum) to spend their tokens. On **11 October 2022** (block **15,724,451**; reproduced tx `0x914c1ae4f03657064f0b1d5ddc6e06f39e82bce6fb2f726efdca52c092fbfc26`, 19 txs total in the campaign) an attacker found that the contract would perform whatever instructions a caller gave it: "the contract does not validate the user-passed arguments, which causes an **arbitrary external call** issue. This is what the attacker takes advantage of to steal money from users who have approved the swap contract" (Neptune Mutual). The affected entry point is the router's token-exchange function calling the caller-specified DEX router via OpenZeppelin's **`functionCallWithValue`** — with **no validation** of the target contract or call data, and no `require(amount == msg.value)` when `srcToken == address(0)`.

Attack (Neptune Mutual):
1. the attacker passes a token (or `address(0)`/ETH) with attacker-chosen `dexRouter` target and `callData`;
2. `_swap` invokes `dexRouter.call{value: amount}(callData)` — the attacker makes the router call **`transferFrom(user, attacker, allowance)`** on tokens whose owners had approved the router (Rabby had advertised the swap contract as audited by PeckShield, but the flaw was missed);
3. the stolen tokens were swapped and sent to **Tornado Cash**; Rabby quickly told anyone who had used Swap to **revoke approvals on all chains**; the contract was deployed on **19 chains** and never patched.

**Loss: ~$200,000** — 114 ETH (~$146,000) + 179 BNB (~$48,500); this PoC's USDC tranche alone is **46,750.75 USDC drained from 27 pre-approved EOAs** (29 candidates probed, 27 had `allowance ≥ balance`). Attacker EOA `0xb687550842a24d7fbc6aad238fd7e0687ed59d55`, contract `0x9682f31b3f572988f93c2b8382586ca26a866475`. Rabby reimbursed affected users from its insurance fund. Bug class: **arbitrary external call with attacker-controlled target + calldata, executed with the router's own `msg.sender` authority**.

| Field | Value |
|---|---|
| Date | 11 October 2022 (block **15,724,451**) |
| Chain / block | Ethereum mainnet (same contract on 19 chains) |
| Vulnerable contract | Rabby `SwapRouter` `0x6eb211CAF6d304A76efE37D9AbDFAdDC2d4363d1` |
| Victims | Any EOA that had granted ERC-20 allowance to the SwapRouter (27 of 29 probed had `allowance ≥ balance`) |
| Attacker | EOA `0xb687550842a24d7fbc6aad238fd7e0687ed59d55`; contract `0x9682f31b3f572988f93c2b8382586ca26a866475` |
| Attack tx | `0x914c1ae4f03657064f0b1d5ddc6e06f39e82bce6fb2f726efdca52c092fbfc26` (USDC theft; 19 txs total) |
| Loss | **~$200,000** (114 ETH + 179 BNB); PoC: 46,750.75 USDC from 27 EOAs |
| Bug class | Arbitrary external call with attacker-controlled target + calldata, executed with the router's `msg.sender` authority |

## Sources (analysis articles)

1. **Neptune Mutual** — *Decoding Rabby's Smart Contract Vulnerability* — <https://medium.com/neptune-mutual/decoding-rabbys-smart-contract-vulnerability-873120014c22>
2. **Revoke.cash** — *2022 Rabby Swap Hack: Check If You're Affected* — <https://revoke.cash/exploits/rabby>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. Neptune Mutual — "Decoding Rabby's Smart Contract Vulnerability" (rewrite)

On October 11, 2022, Rabby was the victim of a smart-contract exploit in which the hacker stole **114 ETH (~$146,000)** and **179 BNB (~$48,500)** — a total loss of **~$200,000**. The root cause is the contract's token-exchange function, called externally via **`functionCallWithValue`** in the OpenZeppelin Address library:

1. The attacker address and one attack tx are public.
2. The interface for users to swap tokens in a given DEX router is provided by the `RabbyRouter` contract.
3. When the source token is `address(0)`, it intends to buy tokens with Ether — and there was a **redundant Ether transfer**.
4. When `srcToken` is Ether, the Ether value is `msg.value`; the redundant transfer moved the specified amount of Ether from the contract to itself.
5. There was **no validation (`require(amount == msg.value)`)** ensuring the source amount matched `msg.value`.
6. `_swap` thus calls the `dexRouter(token)` address via `functionCallWithValue`.
7. **A user can pass in the target contract and the call data, and the contract does not validate the user-passed arguments — an arbitrary external call issue**, which the attacker exploited to steal money from users who had approved the swap contract.
8. All stolen funds were deposited into **Tornado Cash**; the team said it was looking for the assets and advised users to **rescind all prior approvals** for Rabby Swap contracts on all chains.

---

## 2. Revoke.cash — "2022 Rabby Swap Hack" (rewrite)

Rabby is a multi-chain wallet made by the DeBank team. On 14 September 2022 it launched a Swap feature, which meant approving Rabby's swap contract to spend users' tokens. About a month later, on 11 October 2022, an attacker found that **this contract would carry out whatever instructions a caller gave it without checking them**, and told token contracts to send them the tokens users had approved to Rabby Swap. The attacker took **114 ETH and 179 BNB (~$200k)** on Ethereum and BNB Chain and sent the funds through Tornado Cash. Rabby warned that anyone who had used Swap should revoke approvals on all chains; the contract had been **audited by PeckShield**, but the flaw was missed. Rabby reimbursed affected users from its **insurance fund**. The same vulnerable swap contract was **deployed on 19 chains and cannot be changed** — it was never paused or patched, so approvals given to it stay dangerous.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-RabbyWallet_SwapRouter_exp` forks Ethereum at block **15,724,451**:

- The PoC probes 29 addresses that had approved the `SwapRouter` `0x6eb211CA…63d1` and drains the approved balances by making the router call `transferFrom` on each: **46,750.75 USDC from 27 pre-approved EOAs** (tx `0x914c1ae4…fc26`); the full campaign (19 txs) took 114 ETH + 179 BNB (~$200K).
- Registry notes: victim router predates the 0.8.34 PoC harness; bug class "arbitrary external call with attacker-controlled target + calldata, executed with the router's own `msg.sender` authority".
