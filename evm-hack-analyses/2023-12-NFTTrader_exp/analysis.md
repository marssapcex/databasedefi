# 2023-12 — NFTTrader: `closeSwapIntent()` has **no reentrancy guard** and **re-reads `addressTwo` from storage** in the second transfer loop, while `editCounterPart()` can mutate it at any time by the creator — inside the `onERC721Received` callback flip `addressTwo` from attacker to **victim** so the second leg pulls the victim's NFTs: 5 CloneX (~$3M total)

**Incident summary:** NFTTrader's **`BatchSwap`** (`0xC310e760778ECBca4C65B6C559874757A4c4Ece0`, Solidity v0.7.6, opt 200) is a p2p NFT swap escrow: the creator lists `nftsOne` and expects `nftsTwo` from `addressTwo`; `closeSwapIntent()` moves `nftsOne` to the counterpart, then `nftsTwo` from the counterpart to the creator. Three flaws compose: (1) **`closeSwapIntent()` is not `nonReentrant`**; (2) it **re-reads `addressTwo` from storage in the *second* transfer loop** instead of a cached value (contracts_BatchSwap.sol:246-264); (3) **`editCounterPart()` can mutate `addressTwo` at any time, by the creator, with no status check and no reentrancy guard** (lines 346-349). The attacker is **both** creator (`addressOne`) and counterpart (`addressTwo`) of their own swap: they list one of their own NFTs (a freshly minted Uni V3 position) in `nftsOne` and a *victim's* NFT in `nftsTwo`.

Attack (Ethereum mainnet, block **18,799,414** (fork base), **Dec 16, 2023**, tx `0xec7523660f8b66d9e4a5931d97ad8b30acc679c973b20038ba4c15d4336b393d`; attacker EOA `0xb1edf2a0ba8bc789cbc3dfbe519737cada034d2d`, contract `0x871f28e58f2a0906e4a56a82aec7f005b411f5c5`; victim `0x23938954BC875bb8309AEF15e2Dead54884B73Db`, had approved NFTTrader as CloneX operator; CloneX `0x49cF6f5d44E70224e2E23fDcdd2C053F30aDA28B`):
1. on `closeSwapIntent()` the first loop pulls the attacker's NFT via `safeTransferFrom`, firing the attacker's `onERC721Received`;
2. inside the callback the attacker calls **`editCounterPart(swapId, victim)`**, flipping `addressTwo` from attacker to **victim**;
3. the second loop now **re-reads** the mutated `addressTwo` and pulls `nftsTwo` from the victim, who had approved NFTTrader — draining **5 CloneX NFTs** (tokenIds 6670, 6650, 4843, 5432, 9870) for ~0.051 ETH cost;
4. **~$3M total across victims** (per hacked.slowmist.io).

**Loss: ~$3M total; 5 CloneX this PoC.** Bug class: **reentrancy — state mutation (`editCounterPart`) during an in-flight `safeTransferFrom` callback, combined with re-reading mutable swap state mid-settlement**.

| Field | Value |
|---|---|
| Date | Dec 16, 2023 (block **18,799,414**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | NFTTrader `BatchSwap` `0xC310e760778ECBca4C65B6C559874757A4c4Ece0` (v0.7.6) |
| Victim (this PoC) | `0x23938954…73Db`; CloneX `0x49cF6f5d…A28B` ids 6670, 6650, 4843, 5432, 9870 |
| Attacker | EOA `0xb1edf2a0…4d2d` / contract `0x871f28e5…f5c5` |
| Attack tx | `0xec7523660f8b66d9e4a5931d97ad8b30acc679c973b20038ba4c15d4336b393d` |
| Loss | **~$3M total; 5 CloneX here** |
| Bug class | Reentrancy mutates `addressTwo` mid-swap |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *NFTTrader_exp* reproduction, 2023-12 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "NFTTrader_exp" (rewrite)

`closeSwapIntent` → `onERC721Received` → `editCounterPart(victim)` → second loop pulls victim's CloneX → 5 NFTs.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-12-NFTTrader_exp` forks Ethereum at block **18,799,414**:

- PoC: attack cost ~0.051 ETH; 5 CloneX stolen (tx `0xec752366…393d`).
- Registry notes: classes `vuln/reentrancy/cross-function`.
