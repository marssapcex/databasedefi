# 2025-02 — GoldReserve (BSC): the profit marker `claimedProfitPerAddress` is keyed by **address** while entitlement is recomputed from **current `balanceOf`** — `safeTransferFrom` resets the per-address accumulator to moved tokens, so walking 8 NFTs through 23 fresh holder addresses re-claims the same profit each time: 12.74 BNB

**Incident summary:** **GoldReserve** (`0x7c77576a2b48504EBD9fF0810D799651f68742d3`, BSC, Solidity `^0.8.20`, verified single-file ERC1155) is a "gold-backed" NFT collection: 25 token IDs × 40 copies = 1,000 NFTs, `mintPrice = 1.5 BNB` per copy. Anyone can call `depositProfit{value}` to push BNB into a profit pool distributed via a global `accumulatedProfitPerNFT`; holders claim via `claimProfit`. State variables: `uint256 public accumulatedProfitPerNFT; mapping(address => uint256) public claimedProfitPerAddress; uint256 public circulatingSupply;`. **The flaw: the marker is keyed by address, but `claimProfit` recomputes the holder's entitlement from their current `balanceOf` on every call** — and the contract's own `safeTransferFrom` resets the per-address accumulator (moved tokens become "unclaimed" again), so moving tokens to a fresh address resets it. Class: state-update/missing-check; profit double-claim.

Attack (BSC, block **46,278,330**, **2025-02**, tx `0x79c2e41b10462d374f21ecd4da048029cc71692e0c9ef275d4aad228e6f8afe0`; attacker EOA `0xfBE2CF822e1361FB74421E2a0bD9844A48932cE2`, contract `0x3Fc424f13BE05D4F261877a4a9B9963C02222815`):
1. flash-borrows 120 WBNB (PancakeSwap V3), unwraps;
2. deposits 114 BNB of "profit" and mints **8 NFTs**;
3. walks those 8 NFTs through **23 fresh holder addresses**, calling `claimProfit` from each — each address is treated as having claimed 0;
4. net **12.74 BNB (≈ $7.3K)**.

**Loss: 12.74 BNB (~$7.3K).** Bug class: **profit-sharing withdrawal keyed by address while entitlement is read from current token balance; moving tokens to a fresh address resets the per-address accumulator**.

| Field | Value |
|---|---|
| Date | 2025-02 (block **46,278,330**) |
| Chain / block | BSC |
| Vulnerable contract | GoldReserve `0x7c77576a2b48504EBD9fF0810D799651f68742d3` (`^0.8.20`) |
| Attacker | EOA `0xfBE2CF82…2cE2` / contract `0x3Fc424f1…2815` |
| Attack tx | `0x79c2e41b10462d374f21ecd4da048029cc71692e0c9ef275d4aad228e6f8afe0` |
| Loss | **12.74 BNB (≈ $7.3K)** |
| Bug class | ERC1155 transfer resets profit marker |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-GoldReserve_exp/GoldReserve_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "GoldReserve_exp" (rewrite)

Flash 120 WBNB → deposit 114 BNB profit, mint 8 NFTs → claim from 23 fresh addresses → 12.74 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-GoldReserve_exp` forks BSC at block **46,278,330**:

- PoC: 8 NFTs × 23 addresses; **12.74 BNB** (tx `0x79c2e41b…afe0`).
- Registry notes: classes `vuln/logic/state-update · vuln/logic/missing-check · vuln/access-control/missing-auth`.
