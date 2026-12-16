# 2024-02 — Game (`makeBid`): the auction **refunds the previous high bidder with a raw `call` before updating `bidAddress`/`bidEther`** — reenter `makeBid()` from the refund fallback while the stale high `bidEther` is still recorded and get refunded the same (large) amount repeatedly: 0.6 ETH seed → 31.308 ETH (+30.71 ETH)

**Incident summary:** **`Game`** (`0x52d69c67536f55EfEfe02941868e5e762538dBD6`, Solidity v0.8.23, opt 200) is an auction escrow (AnciliaInc analysis). When a new bid arrives, `makeBid()` **first refunds the previous high bidder their full `bidEther`** and only *afterwards* records the new `bidAddress`/`bidEther` (contracts_game_Game.sol:232-242). The refund is a raw `call`, handing control to the recipient **before `bidEther` has been updated** to the new (tiny) value — a classic checks→interactions→effects violation.

Attack (Ethereum mainnet, fork **19,213,946**, **February 13, 2024**, tx `0x0eb8f8d148508e752d9643ccf49ac4cb0c21cbad346b5bbcf2d06974d31bd5c4`; attacker EOA `0x145766a51ae96e69810fe76f6f68fd0e95675a0b`, contract `0x8d4de2bc1a566b266bd4b387f62c21e15474d12a`):
1. the attacker contract becomes the high bidder at some `bidEther`;
2. when another (attacker-controlled) account outbids with a tiny bid, `makeBid` calls the attacker's fallback to refund the **stale** `bidEther`;
3. inside the fallback, the attacker **reenters `makeBid()`** — the storage still shows the stale large `bidEther` for the attacker's address, so the refund fires again, repeatedly;
4. the PoC scales seed capital to **0.6 ETH → 31.308 ETH**, net **+30.7083 ETH** intra-tx; ~20 ETH extracted on-chain.

**Loss: ~20 ETH on-chain.** Bug class: **reentrancy with stale state (checks → interaction → effects), enabling repeated over-refund of a stale `bidEther`**.

| Field | Value |
|---|---|
| Date | Feb 13, 2024 (fork **19,213,946**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Game` `0x52d69c67536f55EfEfe02941868e5e762538dBD6` (v0.8.23, opt 200) |
| Victim | `Game` auction escrow |
| Attacker | EOA `0x145766a5…5a0b` / contract `0x8d4de2bc…d12a` |
| Attack tx | `0x0eb8f8d148508e752d9643ccf49ac4cb0c21cbad346b5bbcf2d06974d31bd5c4` |
| Loss | **+30.7083 ETH (PoC); ~20 ETH on-chain** |
| Bug class | Stale `bidEther` refund reentrancy |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *Game_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (Ancilia)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "Game_exp" (rewrite)

Refund `call` → fallback reenters `makeBid` → stale `bidEther` refunded again → **+30.7083 ETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-Game_exp` forks Ethereum at block **19,213,946**:

- PoC: 0.6 ETH → 31.308 ETH; net **+30.7083** (tx `0x0eb8f8d1…d5c4`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
