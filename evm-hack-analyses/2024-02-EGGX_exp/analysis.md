# 2024-02 — EGGX (ERC404): receiving fractional balance **auto-mints NFTs** (1 NFT per 10,000 EGGX unit), and the airdrop `check(ids)` only verifies `ownerOf(id) == msg.sender` at that instant — flash-borrow 12,092,425.48 EGGX from the V3 pool → receive it → 1,209 fresh NFTs minted to the attacker → claim 8,000 EGGX per NFT ×36: 288,000 EGGX → 1.9878 WETH

**Incident summary:** `EGGX` (`0xe2f95ee8B72fFed59bC4D2F35b1d19b909A6e6b3`, Solidity v0.8.23, opt 200) is an **ERC404** token: every `_getUnit()` = `10000 * 10**18` of fractional balance corresponds to one NFT, and NFTs are minted/burned automatically when a non-whitelisted address's balance crosses a unit boundary inside `_transfer`. The airdrop contract **`EGGXClaim`** (`0xFb35DE57B117FA770761C1A344784075745F84F9`) exposes `check(uint256[] ids)` which verifies `EGGX.ownerOf(id) == msg.sender` for each id, pays the caller **8,000 EGGX per NFT** from a pre-funded reserve, and records a per-id claim timestamp — trusting that holding an NFT *right now* proves collection participation. But ERC404 NFTs are fungible-on-demand and flash-mintable.

Attack (Ethereum mainnet, fork at **19,252,566** (one before 19,252,567), **Feb 2024**, EGGX/WETH Uni V3 pool `0x26beBB6995a4736F088D129E82620eBA899B944F`; PeiQi analysis pointer):
1. flash-borrows the **entire** EGGX balance of the pool (**12,092,425.48 EGGX**) via `pool.flash(...)` — since the attacker contract is **not whitelisted**, receiving that balance **mints 1,209 brand-new NFTs** (IDs 29,986 → 31,194) for free;
2. inside the same callback calls `EGGXClaim.check(...)` **6 times** with 36 of those fresh IDs — each passes `ownerOf` and pays 48,000 EGGX → **288,000 EGGX claimed**;
3. repays the flash loan (principal + 36,277.28 EGGX fee), keeps **251,722.72 EGGX**, swaps through the pool → **+1.9878 WETH (~2 ETH)**.

**Loss: ~2 ETH (1.9878 WETH).** Bug class: **flash-mintable ERC404 NFTs used to satisfy a per-NFT claim that checks only instantaneous `ownerOf`, with no eligibility snapshot**.

| Field | Value |
|---|---|
| Date | Feb 2024 (fork at **19,252,566**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `EGGXClaim` `0xFb35DE57B117FA770761C1A344784075745F84F9` |
| Enabling contract | `EGGX` (ERC404) `0xe2f95ee8B72fFed59bC4D2F35b1d19b909A6e6b3` (v0.8.23) |
| Flash source | EGGX/WETH V3 `0x26beBB69…944F` (12,092,425.48 EGGX) |
| Attack tx | (pool `0x26beBB69…944F`) |
| Loss | **+1.9878 WETH** |
| Bug class | Flash-minted ERC404 NFTs claim airdrop |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *EGGX_exp* reproduction, 2024-02 — <https://github.com/SunWeb3Sec/DeFiHackLabs> (PeiQi)

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "EGGX_exp" (rewrite)

Flash 12,092,425.48 EGGX → 1,209 NFTs auto-minted → `check` ×6 on 36 IDs → 288,000 EGGX → **1.9878 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2024-02-EGGX_exp` forks Ethereum at block **19,252,566**:

- PoC: 1,209 NFTs (IDs 29,986 → 31,194); 288,000 EGGX claimed; net 251,722.72 EGGX → **1.9878 WETH**.
- Registry notes: classes `vuln/logic/missing-check · vuln/logic/incorrect-state-transition`.
