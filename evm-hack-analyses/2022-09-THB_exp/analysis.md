# 2022-09 — Thunder Brawl (THB): `claimReward()` deletes the win record *after* `_safeMint`, so the ERC-721 `onERC721Received` callback re-enters and the same 0.30828 BNB win is paid out five times

**Incident summary:** **Thunder Brawl** is an on-chain "roulette/shooting" game on BSC built from two Solidity v0.8.7 contracts (optimizer 200 runs): **`House_Wallet`** `0xae191Ca19F0f8E21d754c6CAb99107eD62B6fe53` (holds the BNB bankroll and runs the game) and **`THB_Roulette`** `0x72e901F1bb2BfA2339326DfB90c5cEc911e2ba3C` (the `THBR` ERC-721 reward NFT). Players call `shoot()` with a bet (0.006–0.32 BNB); if they "win", the winnings go into `winners[gameId][player]` and are collected later with **`claimReward()`**, which pays **`2× amount`**, then mints them a reward NFT — **and only after that deletes the win record** (`delete winners[_ID][_player]`). The mint is a `_safeMint`, which calls the recipient's **`onERC721Received`** hook **before** the `delete` runs. Because `winners[_ID][_player]` is still live during the callback, the attacker re-enters `claimReward()` with the *same* parameters, passes the `winners[_ID][_player] == _amount` check again, and is paid **`2× amount`** a second time — and a third, and so on.

In the reproduced trace (fork block **21,785,004**, September 2022) one legitimate **0.32 BNB** bet (recorded win `0.30828 BNB`) is cashed out **5 times** (5 × `0.6166 BNB` = **3.08 BNB**) and **5 THBR NFTs** (tokenIds 632–636) are minted before the attacker's own balance guard stops the recursion; the `delete` finally runs once, at the deepest frame. Two more design choices make the setup free:
1. the "win" and "claim validity" checks are `sha256(abi.encode(_x, name, _add)) == hashValue` with **hard-coded, on-chain-readable hashes** (`0x4061…c651`, `0x52ed…8265`) — the attacker just supplies the matching preimage constants;
2. **`THB_Roulette.reward()` has no access control** — anyone can mint reward NFTs, so the mint callback driving the reentrancy is fully attacker-reachable.

**Loss:** the single winning bet of 0.30828 BNB was paid out 5× (≈3.08 BNB of `2× amount` payouts for one 0.32 BNB deposit) plus 5 free NFTs; SlowMist historically reported the incident as a **~$2K** loss. Bug class: **classic reentrancy — external mint callback (`onERC721Received`) fires before the win record is cleared (CEI violation); compounded by a permissionless `reward()` mint and on-chain-derivable "secret" hashes**.

| Field | Value |
|---|---|
| Date | September 2022 (fork block **21,785,004**) |
| Chain / block | BSC |
| Vulnerable contracts | `House_Wallet` `0xae191Ca19F0f8E21d754c6CAb99107eD62B6fe53` · `THB_Roulette` (THBR NFT) `0x72e901F1bb2BfA2339326DfB90c5cEc911e2ba3C` (v0.8.7+commit.e28d00a7, optimizer 200) |
| Victim | `House_Wallet` BNB bankroll + `THB_Roulette` reward-mint slots |
| Attacker | Replayed in PoC as `ContractTest` `0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496` (Foundry default test sender) |
| Attack tx | Reproduced via fork; original incident Thunder Brawl Roulette, BSC, Sept 2022 |
| Loss | A 0.30828 BNB win paid **5×** (≈3.08 BNB total); 5 NFTs minted for free; SlowMist: **~$2K** |
| Bug class | Reentrancy — ERC-721 mint callback before the win record is cleared (CEI violation) |

## Sources (analysis articles)

1. **SlowMist Hacked** — Thunder Brawl entry (Sept 2022, ~$2K) — <https://hacked.slowmist.io/>
2. **DeFiHackLabs (SunWeb3Sec)** — *THB_exp* reproduction — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The sections below are full English rewrites of these sources (facts, figures and addresses preserved; wording are our own).

---

## 1. SlowMist Hacked — Thunder Brawl entry (rewrite)

SlowMist's incident log records the **Thunder Brawl** exploit (BSC, September 2022) as a **~$2K** loss: the `House_Wallet.claimReward()` reentrancy via the `THB_Roulette` ERC-721 mint callback.

---

## 2. DeFiHackLabs — "THB_exp" (rewrite)

`House_Wallet.claimReward()` pays a winner **`2× amount`**, then mints them a reward NFT, **and only after that deletes the win record** (`delete winners[_ID][_player]`). The NFT mint is a `_safeMint`, which calls the recipient's `onERC721Received` hook **before** `delete` runs. Because `winners[_ID][_player]` is still live during the callback, the attacker re-enters `claimReward()` with the *same* parameters, passes the `winners[_ID][_player] == _amount` check again, and is paid `2× amount` a second time — and a third, and so on. In the reproduced trace one legitimate **0.32 BNB** bet (recorded win = `0.30828 BNB`) is cashed out **5 times** (5 × `0.6166 BNB` = 3.08 BNB), and **5 THBR NFTs** (tokenIds 632–636) are minted, before the attacker's own balance guard stops the recursion. The `delete` finally runs once, at the deepest frame.

Two design choices make the bet itself free to set up: (1) the "win"/"claim validity" checks are `sha256(abi.encode(_x, name, _add)) == hashValue` with **hard-coded, on-chain-readable hashes** — the attacker just supplies the matching preimage constants; (2) **`THB_Roulette.reward()` has no access control** — anyone can mint reward NFTs, so the mint callback that drives the reentrancy is fully attacker-reachable.

**Background.** `House_Wallet` holds the BNB bankroll and runs the game — players call `shoot()` with a bet between `0.006` and `0.32` BNB; if they "win", winnings are recorded in `winners[gameId][player]` and later claimed via `claimReward()` (`2× amount` + a reward NFT). `THB_Roulette` is the `THBR` ERC-721 reward NFT (OpenZeppelin `ERC721Enumerable`); `House_Wallet.sendReward()` mints it via `reward(msg.sender, 1)`. At the fork block: `gameMode` true, `hashValue` `0x4061…c651`, `hashValueTwo` `0x52ed…8265`, `winners[1][attacker]` = 0.30828 BNB, `claimReward` payout = 0.6166 BNB, `reward()` unrestricted, `rewardTotal` = 0.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-09-THB_exp` forks BSC at block **21,785,004**:

- PoC (`House_Wallet` v0.8.7 / `THB_Roulette` v0.8.7): the attacker supplies the preimage constants, calls **`claimReward()`**; the `_safeMint` of the THBR NFT calls back into the attacker's `onERC721Received`, which re-enters `claimReward()` four more times — **5 × 0.6166 BNB = 3.08 BNB paid for a 0.32 BNB bet**, **5 NFTs (632–636)** minted.
- Live: SlowMist logged the incident at ~$2K.
- Registry notes: bug class "classic reentrancy — external mint callback (`onERC721Received`) fires before the win record is cleared (CEI violation); compounded by a permissionless `reward()` mint and on-chain-derivable secret hashes".
