# 2022-10 — n00d (SushiBar fork): ERC-777 `tokensToSend` hook re-enters `enter()` before the `bar` mint settles, so share-price accounting inflates and 20.67 WETH is drained

**Incident summary:** **n00d** is a SushiSwap-style staking bar: `SushiBar` (xn00d) at `0x3561081260186E69369E6C32F280836554292E08` (Solidity v0.6.12) converts `n00dToken` into `bar` shares and back. The staking token **`n00dToken` is an ERC-777** (`0x2321537fd8EF4644BacDCEec54E5F35bf44311fA`, v0.8.16, optimizer 1 run), which means **every transfer fires a `tokensToSend` / `tokensReceived` hook on the sender/receiver**. In `enter()`, `SushiBar` transfers `n00d` in **before** it mints the matching `bar` shares — and because the ERC-777 hook runs in the middle of that `transferFrom`, an attacker contract re-enters **`enter()`** from `tokensToSend` while the bar's accounting is unsettled:

1. the attacker flash-swaps **n00d** from the **n00d/WETH Uniswap-V2 pair** `0x5476DB8B72337d44A6724277083b1a927c82a389`;
2. calls `SushiBar.enter(amount)`: `n00d` is pulled from the attacker, which triggers the **ERC-777 `tokensToSend` hook**;
3. in the hook the attacker **re-enters `enter()`** — repeatedly (3 times)** — while the bar's `totalSushi`/balance accounting has not yet been updated for the in-flight deposit, receiving `bar` shares computed against a stale `totalSupply`/balance ratio;
4. on `leave()` the inflated `bar` shares redeem for **42,752-worth of n00dToken** extra (the attacker "提取了 42,752 价值的 n00dToken");
5. the attacker swaps the extra n00d → **29,388-worth of WETH** on the n00d/WETH pair (repeating the cycle 4×, per the analysis), repays the flash swap and keeps **20.668 WETH** profit.

Registry: attack tx `0x8037b3dc0bf9d5d396c10506824096afb8125ea96ada011d35faa89fa3893aea`, Ethereum mainnet block **15,826,379**, 25 October 2022. **Loss: 20.668 WETH drained from the n00d/WETH Uniswap-V2 pair (~$26K at the Oct-2022 ETH price; SlowMist reported the full incident at ~$22.8K).** Bug class: **read-only/state reentrancy → share-price inflation via the ERC777 `tokensToSend` hook firing before balances settle**.

| Field | Value |
|---|---|
| Date | 25 October 2022 (block **15,826,379**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `SushiBar` (xn00d) `0x3561081260186E69369E6C32F280836554292E08` (v0.6.12) |
| Token | `n00dToken` (ERC777) `0x2321537fd8EF4644BacDCEec54E5F35bf44311fA` (v0.8.16, optimizer 1 run) |
| Victim pool | n00d/WETH Uniswap-V2 pair `0x5476DB8B72337d44A6724277083b1a927c82a389` |
| Attack tx | `0x8037b3dc0bf9d5d396c10506824096afb8125ea96ada011d35faa89fa3893aea` |
| Loss | **20.668 WETH** (~$26K; SlowMist: ~$22.8K) |
| Bug class | Read-only/state reentrancy → share-price inflation via the ERC777 `tokensToSend` hook |

## Sources (analysis articles)

1. **登链社区 (learnblockchain.cn)** — *Xn00d被攻击事件分析* (Xn00d attack analysis) — <https://learnblockchain.cn/article/5055>
2. **DeFiHackLabs (SunWeb3Sec)** — *N00d_exp* reproduction, 2022-10 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The sections below are full English rewrites of these sources (facts and figures and addresses preserved; wording are our own).

---

## 1. 登链社区 — "Xn00d attack analysis" (rewrite)

The pair contract `0x5476DB8B72337d44A6724277083b1a927c82a389` is the n00dToken/WETH pair (Uniswap V2). **SushiBar ERC20 contract:** `0x3561081260186E69369E6C32F280836554292E08`. **n00dToken ERC777 contract:** `0x2321537fd8EF4644BacDCEec54E5F35bf44311fA`. What is the relationship? The `SushiBar` contract holds a `sushi` variable pointing at n00dToken. Looking at asset flows, the final effect was: the hacker attacked the `SushiBar` contract — **extracting 42,752-worth of n00dToken** from it, swapping that n00dToken on Uniswap for **29,388-worth of WETH**, and finally converting the WETH to ETH.

`enter()` converts n00dToken into `bar` tokens: input is the amount of n00dToken to exchange, output `bar` tokens to `msg.sender`. Because `b'` (the minted amount) is derived from the current `b`, the call from `enter` re-enters `enter` — a loop, i.e., **reentrancy**. After executing 3 times, the attacker holds a large number of `bar` shares. `[SushiBar].leave` burns the shares and returns the n00dToken; the attacker returns the flash-loan principal + fee, converts the n00dToken to WETH on Uniswap, and repeats steps 2–5 four times, ending with **20.82 WETH**.

Because **n00dToken follows ERC-777, a hook can be set on n00dToken**, which intercepts the `transferFrom` in step 1 and **re-enters `enter` inside the hook**. (Research note: contracts that mint after transferring still have many of these problems; the standard reentrancy analysis applies.)

---

## 2. DeFiHackLabs — "N00d_exp" (rewrite)

`SushiBar` is a SushiBar fork: `enter()` stakes `n00d` for `bar` shares, `leave()` burns shares for `n00d`. Since `n00dToken` is ERC-777, the attacker registers a `tokensToSend` hook and re-enters `enter()` inside the `transferFrom`, while the bar's `totalSushi`/balance state is stale. The repeated `enter()` mints excess `bar` shares, which are redeemed via `leave()` for extra `n00d` (42,752 in value), swapped for **20.668 WETH** on the n00d/WETH pair, and the flash swap repaid.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-10-N00d_exp` forks Ethereum at block **15,826,379**:

- PoC: flash-swap n00d from pair `0x5476…a389`, `SushiBar.enter()` → ERC-777 `tokensToSend` hook re-enters `enter()` (3×) → inflated `bar` shares → `leave()` returns extra n00d → swap for **20.668 WETH** → repay (tx `0x8037b3dc…3aea`).
- Registry notes: token v0.8.16 optimizer 1 run, SushiBar v0.6.12; bug class "read-only/state reentrancy → share-price inflation via the ERC777 `tokensToSend` hook firing before balances settle".
