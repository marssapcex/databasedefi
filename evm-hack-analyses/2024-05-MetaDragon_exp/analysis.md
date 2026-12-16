# 2024-05 — MetaDragon (P404, BSC): `_erc721ToErc20()` **has its `ownerOf` check commented out** and `P404NFT.burn()` also lacks the owner-or-approved check — pass any existing `tokenId`, someone else's NFT is burned and **9,800 ERC20** are minted to the caller: loop ids 0..39, mint 362,600 MetaToken, dump: 7.47 WBNB (~$180K aggregate)

**Incident summary:** **MetaToken** (`P404Token` `0xEF1f39d8391cdDcaee62b8b383cB992F46a6ce4f`, BSC, Solidity v0.8.24, optimizer 200) is an ERC-404-style dual asset split across two contracts: `P404Token` (the ERC20, which also impersonates the ERC721 interface by forwarding, and decides "NFT id" vs "token amount" purely by size: `isValidTokenId(x) => x < 30001`, token.sol:94-97) and **`P404NFT`** (`0x336a7675a863C12F7B49061B3ecb9E54bE5e2120`, an ERC721Enumerable). Sending the ERC721 side to the token contract is supposed to *redeem* one NFT for `TRANSFORM_PRICE × 98%` = **9,800** ERC20 — but the redemption path **`_erc721ToErc20()`** (token.sol:266-275) **has its ownership check commented out** (`// require(ownerOf(_tokenId) == msg.sender, "P404: not owner");`), and the downstream `P404NFT.burn()` (nft.sol:76-85) likewise has its owner-or-approved check commented out, requiring only that the caller is the token contract — which it always is. So any address can pass any existing `tokenId`: the NFT (owned by someone else) is burned and 9,800 fresh ERC20 minted to the attacker.

Attack (BSC, block **39,141,426**, ~**May 2024**, reference tx `0x3ad998a01ad1f1bbe6dba6a08e658c1749dabfa4a07da20ded3c73bcd6970d20`; MetaToken/WBNB pair `0x0a86a9Cc823f8FEbc1D26f1f880bE3C986e7C042`):
1. loops `transfer(metaToken, tokenId)` for `tokenId = 0..39`, burning whatever NFTs exist in that range (37 did);
2. mints **362,600 MetaToken** for free;
3. sells the lot into the MetaToken/WBNB pool for **7.47 WBNB (~$4.3K)**;
4. repeating over the whole id space drains the pool — **~$180K** reported aggregate.

**Loss: ~$180K aggregate (single-tx PoC 7.47 WBNB).** Bug class: **broken access control — missing ownership check on NFT→token conversion lets anyone burn other people's NFTs to mint themselves new ERC20**.

| Field | Value |
|---|---|
| Date | ~May 2024 (block **39,141,426**) |
| Chain / block | BSC |
| Vulnerable contract | `P404Token` `0xEF1f39d8391cdDcaee62b8b383cB992F46a6ce4f` (v0.8.24) |
| Paired NFT | `P404NFT` `0x336a7675a863C12F7B49061B3ecb9E54bE5e2120` |
| Victim pool | MetaToken/WBNB pair `0x0a86a9Cc823f8FEbc1D26f1f880bE3C986e7C042` |
| Attack tx | `0x3ad998a01ad1f1bbe6dba6a08e658c1749dabfa4a07da20ded3c73bcd6970d20` |
| Loss | **7.47 WBNB PoC (~$180K total)** |
| Bug class | Commented-out ownership check |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *MetaDragon_exp* reproduction, 2024-05 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "MetaDragon_exp" (rewrite)

Burn ids 0..39 via `transfer(metaToken, id)` → mint 362,600 ERC20 → dump into pool.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-05-MetaDragon_exp` forks BSC at block **39,141,426**:

- PoC: 37 NFTs burned, 362,600 MetaToken minted, **7.47 WBNB** out (tx `0x3ad998a0…0d20`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/logic/missing-validation`.
