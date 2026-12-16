# 2023-11 — TheNFTV2: `transferFrom()`'s `regulated` modifier blocks the dead address only as a **destination**, never as a **source** — burn(id) for 1 wrapped DAO, `transferFrom(deadAddress, attacker, id)` pulls the same NFT straight back for free, repeat 201 times on tokenId 1071 → 2.01 DAO dumped into the Uniswap TheDAO/WETH pair: 1.906 WETH

**Incident summary:** **`TheNFTV2`** (`0x79a7D3559D73EA032120A69E59223d4375DEb595`, Solidity v0.8.11, opt 2,000,000) is "TheDAO SEC Report NFT": each of 1,800 NFTs wraps exactly **1 DAO token** (`oneDao = 1e16` wei). `burn(id)` refunds 1 DAO to the caller and sends the NFT to a constant **dead address** (`0x…74eda0`); the intended restore path is `restore()`, which charges a 5-DAO fee. The bug: `transferFrom()` (TheNFTV2.sol:1092 region) authorizes the move whenever `msg.sender` is owner or approved — and the dead address is a plain address that can never grant approvals, **but the function never excludes it as a source**; the `regulated` modifier blocks the dead address only as a **destination**. So `transferFrom(deadAddress, attacker, id)` passes and the burned NFT comes back for free.

Attack (Ethereum mainnet, block **18,647,450**, ~**27 November 2023**, tx `0xd5b4d68432cbbd912130bbb5b93399031ddbb400d8f723c78050574de7533106`; attacker EOA `0x2F746bC70f72aAF3340B8BbFd254fd91a3996218`, contract `0x85301f7b943fd132c8dBc33f8FD9d77109A84f28`):
1. `burn(id)` → receive 1 DAO, NFT goes to dead address;
2. `transferFrom(deadAddress, attacker, id)` → same NFT back for free (no `restore()`, no fee);
3. loop a single NFT (`tokenId 1071`) **201 times** → **2.01 DAO** accumulated;
4. sell the DAO into the Uniswap TheDAO/WETH pair (`0xE1eCaDb5FEC254c2c893C230b935Db30b8FfF0db`, via flash-swap callback) → **+1.906 WETH (~$19K)**.

**Loss: ~$19K (1.906 WETH).** Bug class: **broken access control — `transferFrom` permits moving a token out of the burn ("dead") address with no approval, enabling infinite re-mint/re-burn of a single NFT and recovery of its wrapped DAO**.

| Field | Value |
|---|---|
| Date | ~Nov 27, 2023 (block **18,647,450**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `TheNFTV2` `0x79a7D3559D73EA032120A69E59223d4375DEb595` (v0.8.11, opt 2,000,000) |
| Victim asset | TheDAO wrapped in burned NFTs; TheDAO/WETH pair `0xE1eCaDb5…F0db` |
| Attacker | EOA `0x2F746bC7…6218` / contract `0x85301f7b…4f28` |
| Attack tx | `0xd5b4d68432cbbd912130bbb5b93399031ddbb400d8f723c78050574de7533106` |
| Loss | **+1.906 WETH (~$19K)** |
| Bug class | `transferFrom` from dead address |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *TheNFTV2_exp* reproduction, 2023-11 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "TheNFTV2_exp" (rewrite)

burn → `transferFrom(dead, attacker, id)` ×201 → 2.01 DAO → sell to TheDAO/WETH → **+1.906 WETH**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-11-TheNFTV2_exp` forks Ethereum at block **18,647,450**:

- PoC: tokenId 1071 looped 201× → 2.01 DAO; net **+1.906 WETH (~$19K)** (tx `0xd5b4d684…3106`).
- Registry notes: classes `vuln/access-control/missing-auth · vuln/access-control/missing-modifier`.
