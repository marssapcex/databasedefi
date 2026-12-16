# 2023-07 — AzukiDAO (BEAN): `claim()` **writes** `signatureClaimed[_signature] = true` and `tokenClaimed[...]` but **never reads them as guards** — one valid ECDSA signature (binds sender, tokenIds, amount, endTime; no enforced nonce) is replayed 200× in a single transaction: 200 × 31,250 = 6,250,000 BEAN (~$69K)

**Incident summary:** **`Bean`** (`0x8189AFBE7b0e81daE735EF027cd31371b3974FeB`, Solidity v0.8.6, optimizer off) is the AzukiDAO airdrop token: `claim()` lets an NFT holder redeem an off-chain-signed allowance of BEAN. The signature check is a sound OZ `ECDSA.recover` against the trusted `signatureManager` (`0x706DDc29B3fC5CE86b78bF9aaFd2B155C1772A4d`), and the contract even maintains `tokenClaimed[contract][tokenId]` and `signatureClaimed[signature]` maps. The fatal flaw: **`claim()` *writes* `signatureClaimed[_signature] = true` but never *reads* it as a guard, and likewise never checks `tokenClaimed[...]`** (Bean.sol lines 87, 91) — no `require(!signatureClaimed[_signature])`. The signed message binds `msg.sender`, `_tokenIds`, `_claimAmount` and `_endTime` but **no nonce and no enforced usage flag**, so a legitimately issued signature can be replayed by that holder unlimited times while `block.timestamp <= _endTime`.

Attack (Ethereum mainnet, fork at block **17,593,308**, ~2 July 2023, tx `0x6233c9315dd3b6a6fcc7d653f4dca6c263e684a76b4ad3d93595e3b8e8714d34`; attacker EOA `0x85D231C204B82915c909A05847CCa8557164c75e`; MAX_SUPPLY 1,000,000,000 BEAN, half held by the claim contract): the attacker (holder of Azuki #3748) took one valid signature from the AzukiDAO backend and called **`claim(...)` 200 times in one transaction** with identical arguments; each call minted **31,250 BEAN** from the contract's reserve → **6,250,000 BEAN (~$69K)**.

**Loss: ~$69,000 (6,250,000 BEAN).** Bug class: **signature replay — claimed-signature guard written but never read (broken anti-replay)**.

| Field | Value |
|---|---|
| Date | ~2023-07-02 (fork at block **17,593,308**) |
| Chain / block | Ethereum mainnet |
| Vulnerable contract | `Bean` `0x8189AFBE7b0e81daE735EF027cd31371b3974FeB` (v0.8.6) — `claim()` |
| Victim | Claim contract's BEAN reserve (500,000,000 BEAN) |
| Attacker EOA | `0x85D231C204B82915c909A05847CCa8557164c75e` |
| Attack tx | `0x6233c9315dd3b6a6fcc7d653f4dca6c263e684a76b4ad3d93595e3b8e8714d34` |
| Loss | **6,250,000 BEAN (~$69K)** |
| Bug class | Signature replay via unenforced `signatureClaimed` |

## Sources (analysis articles)

1. **DeFiHackLabs (SunWeb3Sec)** — *AzukiDAO_exp* reproduction, 2023-07 — <https://github.com/SunWeb3Sec/DeFiHackLabs>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. DeFiHackLabs — "AzukiDAO_exp" (rewrite)

`signatureClaimed` is written but never checked. One signature → `claim()` 200× → 200 × 31,250 BEAN = **6,250,000 BEAN**.

---

## Addendum — the registry reproduction in numbers

The registry entry `2023-07-AzukiDAO_exp` forks Ethereum at block **17,593,308**:

- PoC: claim ×200 → **6,250,000 BEAN** (tx `0x6233c931…4d34`).
- Registry notes: classes `vuln/auth/signature-replay · vuln/logic/missing-check`.
