# 2022-12 — JAY: `buyJay()` accepts arbitrary "ERC721 token addresses" and calls `transferFrom` on each — listing the attacker's own contract as the NFT reenters `sell()` before `_mint`, inflating the JAY minted for the same ETH — ~15.32 ETH profit

**Incident summary:** **`JAY`** (JayPeggers fractional-NFT vault, `0xf2919D1D80Aff2940274014bef534f7791906FF2`, Solidity v0.8.7+commit.e28d00a7, optimizer off, 200 runs) is a do-it-yourself AMM: users send ETH in and get minted JAY at a bonding-curve price (`ETHtoJAY`), and burn JAY to redeem ETH back out (`JAYtoETH`). The price derives purely from the contract's own balance and `totalSupply()` — both of which move **during** a trade. `buyJay()` lets the caller pass arbitrary **arrays of "ERC721 token addresses"** so the protocol can sweep NFTs in exchange for JAY, and calls `IERC721(tokenAddress[id]).transferFrom(...)` on each. The attacker simply listed **its own attack contract** as the "ERC721 token": its `transferFrom` ignores the arguments and **reenters `JAY.sell()`**, which burns the attacker's JAY and pays out ETH **before `buyJay` runs its `_mint`**. Because `_mint` uses `ETHtoJAY(msg.value) = msg.value * totalSupply / (balance - msg.value)` and the reentrant `sell` has *lowered* `totalSupply` and *raised* `address(this).balance`, the same `msg.value` mints an astronomically larger amount of JAY — which is then sold back for far more ETH than paid in.

Attack (Ethereum mainnet, block **16,288,199**, 29 December 2022, tx `0xd4fafa1261f6e4f9c8543228a67caf9d02811e4ad3058a2714323964a8db61f6`; attacker EOA `0x0348D20b74Ddc0ac9bfC3626e06d30bb6Fac213b`, attacker contract `0xed42cb11b9d03c807ed1ba9c2ed1d3ba5bf37340`): **two reentrancy cycles** in a single transaction, on top of a fully-repaid **72.5 ETH Balancer flash loan**, net **~15.32 ETH** of the vault's genuine deposits. There is **no `nonReentrant` guard anywhere**, and the "NFT" is never validated to be a real ERC721.

**Loss: ~15.32 ETH (attacker's net profit, fully flash-loan funded).** Bug class: **reentrancy via user-supplied "ERC721 token address" + missing `nonReentrant` on a price-forming buy/sell pair**.

| Field | Value |
|---|---|
| Date | Dec 29, 2022 (block **16,288,199**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `JAY` `0xf2919D1D80Aff2940274014bef534f7791906FF2` (v0.8.7, optimizer off, 200 runs) |
| Victim pool | the JAY contract itself (it IS the AMM — ETH principal, JAY as fractional claim) |
| Attacker EOA | `0x0348D20b74Ddc0ac9bfC3626e06d30bb6Fac213b` |
| Attacker contract | `0xed42cb11b9d03c807ed1ba9c2ed1d3ba5bf37340` |
| Flash-loan source | Balancer (72.5 ETH, repaid) |
| Attack tx | `0xd4fafa1261f6e4f9c8543228a67caf9d02811e4ad3058a2714323964a8db61f6` |
| Loss | **~15.32 ETH** |
| Bug class | Reentrancy via user-supplied "ERC721 token address" + missing `nonReentrant` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *JAY_exp* reproduction, 2022-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "JAY_exp" (rewrite)

`JAY` is a DIY AMM: ETH in → mint JAY via `ETHtoJAY`, burn JAY via `JAYtoETH` → ETH out; price derives from the contract balance and `totalSupply()`. `buyJay()` takes an array of arbitrary "ERC721 token addresses" and calls `IERC721(addr).transferFrom(...)` on each. The attacker passed **its own contract**; its `transferFrom` ignores the args and reenters `JAY.sell()`, burning JAY and paying ETH **before `buyJay`'s `_mint`**. Since `_mint` uses `ETHtoJAY(msg.value) = msg.value * totalSupply / (balance - msg.value)` and the reentrant sell lowered supply and raised balance, the same `msg.value` mints vastly more JAY, sold back for profit. No `nonReentrant`; no ERC721 validation. Two cycles inside one tx with a 72.5 ETH Balancer flash loan netted **~15.32 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2022-12-JAY_exp` forks Ethereum at block **16,288,199**:

- PoC: Balancer 72.5 ETH flash loan → 2× reentrant `buyJay`/`sell` cycles via fake ERC721 `transferFrom` → **+15.32 ETH** (tx `0xd4fafa12…61f6`).
- Registry notes: Solidity v0.8.7 optimizer off, 200 runs; bug class "reentrancy via user-supplied 'ERC721 token address' + missing `nonReentrant`".
