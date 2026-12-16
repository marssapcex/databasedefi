# 2024-01 — NBLGAME `NblNftStake`: `withdrawNft()` transfers the staked NFT (`safeTransferFrom` → `onERC721Received`) **before clearing the slot's `nblStakeAmount`**, and it isn't `nonReentrant` — re-enter `withdrawNft(0)` in the callback, the stale amount pays out, the outer call pays again: deposit 1.7731e9 NBL once, withdraw 3.5462e9: ~$180K (164,967.66 USDT + 6.90 WETH)

**Incident summary:** **`NblNftStake`** (`0x5499178919C79086fd580d6c5f332a4253244D91`, Optimism, Solidity v0.8.18, opt 200) is NBLGAME's GameFi staking hub: each user owns up to 8 slots (line 1652), each with a game NFT, an optional inscription NFT and an NBL amount (`StakeInfo`, 1637-1642). **`withdrawNft()`** (1903-1932) returns a slot's NFT and staked NBL, but **performs the transfers before clearing the slot's stored amounts**: the first transfer `nft.safeTransferFrom(address(this), msg.sender, tokenid)` invokes the recipient's `onERC721Received` while `stakes[_index].nblStakeAmount` is still the full deposit, and `withdrawNft` is **not `nonReentrant`** (the contract inherits `ReentrancyGuard` but never applies it here) — a CEI violation.

Attack (Optimism, fork at **115,293,068**, **Jan 25, 2024**, tx `0xf4fc3b638f1a377cf22b729199a9aeb27fc62fe2983a65c4d14b99ee5c5b2328`; attacker EOA `0x1FD0a6A5e232EebA8020A40535AD07013Ec4ef12`, contracts `0xE4D41BDD6459198B33Cc795ff280cEE02d91087b` + `0xfc3b08555b1c328ecf8b8a0ccd85679bf59bba4c`; NBL `0x4B03afC91295ed778320c2824bAd5eb5A1d852DD`; flash from NBL/USDT Uni V3 `0xfAF037ca…3613`):
1. flash-borrows the stake contract's entire **1,773,100,000 NBL**;
2. `unlockSlot`, `depositNft` a borrowed NFT, `depositNbl` all 1.7731e9 NBL;
3. calls `withdrawNft(0)`; inside `onERC721Received` **re-enters `withdrawNft(0)`** — re-reading the stale, still-nonzero `nblStakeAmount` and paying the deposit out;
4. the outer call then pays the **same** deposit again (cached local) → 3.5462e9 NBL out for 1.7731e9 in;
5. repays the flash loan and swaps the surplus → **164,967.66 USDT + 6.90 WETH (~$180K)** (1,767,780,700 NBL retained pre-swap).

**Loss: ~$180K.** Bug class: **ERC-721 `safeTransferFrom` reentrancy (CEI violation) → withdraw the same deposit twice**.

| Field | Value |
|---|---|
| Date | Jan 25, 2024 (fork **115,293,068**) |
| Chain / block | Optimism |
| Vulnerable contract | `NblNftStake` `0x5499178919C79086fd580d6c5f332a4253244D91` (v0.8.18, opt 200) |
| Victim asset | NBL `0x4B03afC91295ed778320c2824bAd5eb5A1d852DD` (1,773,100,000 held) |
| Flash source | NBL/USDT V3 `0xfAF037ca…3613` |
| Attacker | EOA `0x1FD0a6A5…ef12` / contracts `0xE4D41BDD…087b` + `0xfc3b0855…ba4c` |
| Attack tx | `0xf4fc3b638f1a377cf22b729199a9aeb27fc62fe2983a65c4d14b99ee5c5b2328` |
| Loss | **~$180K (164,967.66 USDT + 6.90 WETH)** |
| Bug class | `withdrawNft` reentrancy double withdrawal |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NBLGAME_exp* reproduction, 2024-01 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NBLGAME_exp" (rewrite)

`withdrawNft(0)` → `onERC721Received` re-enters → stale `nblStakeAmount` pays twice → **~$180K**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-01-NBLGAME_exp` forks Optimism at block **115,293,068**:

- PoC: net NBL retained **1,767,780,700**; extracted 164,968 USDT + 6.9 WETH (tx `0xf4fc3b63…2328`).
- Registry notes: classes `vuln/reentrancy/cross-function · vuln/logic/incorrect-order-of-operations`.
