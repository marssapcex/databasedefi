# 2024-02 — Particle Trade: its `onERC721Received` push-based accept-bid branch credits `accountBalance[lien.borrower] += lien.tokenId + amount − lien.price` with **every field taken from caller-supplied `data`** — create a free lien via `offerBid(collection = attacker, …)` and feed a forged struct whose `tokenId` overloads the margin: `accountBalance[attacker] += 50.1268 ETH` out of thin air, `withdrawAccountBalance()` pays it

**Incident summary:** **`ParticleExchange`** (logic `0xE4764f9cd8ECc9659d3abf35259638B20ac536E4`, ERC1967 proxy `0x7c5C9AfEcf4013c43217Fb6A626A4687381f080D`, Solidity 0.8.x, UUPS) is an NFT margin-trading/lending protocol (`liens[lienId] => keccak256(abi.encode(Lien))`, per-user ETH ledger `accountBalance`, paid out by `withdrawAccountBalance()` lines 1068-1074). To save users a `setApprovalForAll`, it overrides **`onERC721Received`** so an NFT transfer can piggy-back an entire protocol action in its `data` bytes ("push-based" supply/repay/accept-bid, lines 977-1061). The accept-bid path credits the bidder's surplus: `accountBalance[lien.borrower] += lien.tokenId + amount - lien.price` (line 792) — where `lien.tokenId` is *re-purposed to store the bid's margin (an ETH amount)*, and `lien.borrower`, `lien.price` and `amount` are all taken from the caller's `data`. The only integrity check is that the supplied `lien` hashes to a stored `liens[lienId]` entry — which the attacker **creates for free** via `offerBid(...)`, choosing the "collection" to be a contract they control (defeating `msg.sender == lien.collection` / `ownerOf(...)` guards).

Attack (Ethereum mainnet, fork at **19,231,445**, **Feb 15, 2024**, tx `0xd9b3e229acc755881890394cc76fde0d7b83b1abd4d046b0f69c1fd9fd495ff6`; attacker EOA `0x2c903f97ea69b393ea03e7fab8d64d722b3f5559`, contract `0xe55607b2967ddbe5fa9a6a921991545b8277ef8f`):
1. `offerBid(collection = attacker, margin = 0, price = 0, rate = 0)` — creates `liens[76]` for free;
2. feeds a forged `lien` (with `tokenId` = **50.12 ETH** of "margin") into the push-based accept-bid branch of `onERC721Received`, the attacker's own contract impersonating the NFT collection;
3. writes `accountBalance[attacker] += 50.126827091960426151 ETH` **out of thin air** — no ETH deposited, no NFT sold;
4. `withdrawAccountBalance()` pulls that ETH from the pooled balance; net **+50.1268 ETH per lien**; live incident repeated it to drain the contract's full ETH balance.

**Loss: ~50.13 ETH per draining lien.** Bug class: **spoofable callback (`onERC721Received`) + unbacked credit to `accountBalance` (accounting created from attacker-controlled input)**.

| Field | Value |
|---|---|
| Date | Feb 15, 2024 (fork at **19,231,445**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `ParticleExchange` `0xE4764f9cd8ECc9659d3abf35259638B20ac536E4` (proxy `0x7c5C9AfE…080D`) |
| Victim | pooled ETH held by the proxy |
| Attacker | EOA `0x2c903f97…5559` / contract `0xe55607b2…ef8f` |
| Attack tx | `0xd9b3e229acc755881890394cc76fde0d7b83b1abd4d046b0f69c1fd9fd495ff6` |
| Loss | **+50.1268 ETH per loop** |
| Bug class | Forged-lien credit via `onERC721Received` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *ParticleTrade_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "ParticleTrade_exp" (rewrite)

`offerBid(attacker collection)` → forged lien in `onERC721Received` → `accountBalance += 50.1268 ETH` → withdraw.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-ParticleTrade_exp` forks Ethereum at block **19,231,445**:

- PoC: `liens[76]`; credit 50.126827091960426151 ETH; withdraw (tx `0xd9b3e229…5ff6`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/missing-validation`.
