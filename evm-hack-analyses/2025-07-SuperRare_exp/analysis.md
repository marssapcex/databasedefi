# 2025-07 — SuperRare Staking (ETH): `updateMerkleRoot()` guard is **`require(msg.sender != owner() || msg.sender != other)`** — a tautology, no access control — set root to a single-leaf `keccak256(attacker, amount)` and call `claim(amount, [])` with an empty proof: 11,907,874.713 RARE (~$730K)

**Incident summary:** `RareStakingV1` (`0xfFB512B9176D527C5D32189c3e310Ed4aB2Bb9eC`, impl, Solidity v0.8.28, optimizer disabled; UUPS behind the `ERC1967Proxy` SuperRare staking at `0x3f4D749675B3e48bCCd932033808a7079328Eb48`, Ethereum) is a staking + Merkle reward distributor for **RARE** (`0xba5BDe662c17e2aDFF1075610382B9B691296350`): `stake`/`unstake`/`delegate` (:69-140), and `claim` (:142-176) verifying `keccak256(recipient, value)` against `currentClaimRoot` via `MerkleProof.verify`. **The bug:** `updateMerkleRoot()` is meant to be callable only by the owner or one whitelisted address, but its guard is written with the comparison **inverted and joined by `||`**: `require((msg.sender != owner() || msg.sender != address(0xc2F3...)), "Not authorized ...")` — a **tautology** true for every caller (no address can equal both `owner()` and `0xc2F3...`). The function therefore has **no access control at all**: anyone can overwrite `currentClaimRoot` (broken logic / wrong condition).

Attack (Ethereum mainnet, block **23,016,423**, **July 28, 2025**, tx `0xd813751bfb98a51912b8394b5856ae4515be6a9c6e5583e06b41d9255ba6e3c1`; attacker EOA `0x5B9B4B4DaFbCfCEEa7aFbA56958fcBB37d82D4a2`, contract `0x08947cedf35f9669012bDA6FdA9d03c399B017Ab`):
1. computes a **single-leaf Merkle root** = `keccak256(abi.encodePacked(attacker, amount))` with `amount` = the contract's entire RARE balance;
2. calls `updateMerkleRoot(thatRoot)` — permitted by the broken guard;
3. calls `claim(amount, [])` with an **empty proof** — a one-element tree has leaf == root, so `MerkleProof.verify([], root, leaf)` returns true and the contract transfers **+11,907,874.713019… RARE (~$730K)** to the attacker;
4. no flash loan, no capital, no staked balance — two calls, total drain.

**Loss: ~$730K (11,907,874.713 RARE).** Bug class: **broken access control (inverted `!= ... ||` authorization predicate) → arbitrary Merkle-root injection → single-leaf proof forgery**.

| Field | Value |
|---|---|
| Date | 2025-07-28 (block **23,016,423**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `RareStakingV1` impl `0xfFB512B9176D527C5D32189c3e310Ed4aB2Bb9eC` (v0.8.28) |
| Victim | SuperRare staking proxy `0x3f4D749675B3e48bCCd932033808a7079328Eb48` |
| Token drained | RARE `0xba5BDe662c17e2aDFF1075610382B9B691296350` |
| Attacker | EOA `0x5B9B4B4D…D4a2` / contract `0x08947ce…17Ab` |
| Attack tx | `0xd813751bfb98a51912b8394b5856ae4515be6a9c6e5583e06b41d9255ba6e3c1` |
| Loss | **+11,907,874.713 RARE (~$730K)** |
| Bug class | Tautology guard → root injection |

## Sources (analysis articles)

1. **Registry write-up** — `2025-07-SuperRare_exp/SuperRare_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "SuperRare_exp" (rewrite)

`updateMerkleRoot(single-leaf root of (attacker, all RARE))` → `claim(amount, [])` → 11.9M RARE.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-07-SuperRare_exp` forks Ethereum at block **23,016,423**:

- PoC: **+11,907,874,713,019,104,529,057,960 wei RARE ≈ ~$730K** (tx `0xd813751b…e3c1`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/logic/wrong-condition`.
