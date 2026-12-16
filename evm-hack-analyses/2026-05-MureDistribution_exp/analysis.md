# 2026-05 — MureDistribution: Mure Distribution Exploit — Attacker-Controlled source Forges Both Verifier and Signature

**Incident summary:** MureDistribution is meant to let a user redeem a "distribution" of ERC-20 tokens that was authorized by a trusted pool's signer. The flaw is that nothing about the authorization is actually trusted: - The caller passes a source address inside the DistributionRecord. The contract only checks that source *claims* (via ERC-165) to implement the PoolMetadata interface — a check the attacker trivially passes by hard-coding supportsInterface to return true. - The contract then calls source.poolState(poolName) to learn who the signer is. Because source is the attacker's own contract, it returns the attacker's contract as the signer. - The signature is verified with SignatureChecker.isValidSignatureNow(signer, …). Since signer is a contract, this becomes an ERC-1271 isValidSignature call on the attacker's contract, which simply returns the magic value 0x1626ba7e. - With "authorization" satisfied, _transferAssets executes IERC20(token).transferFrom(repository, to, amount) where repository = the victim and to = the attacker. The only external precondition is that the victim has an outstanding

**Loss: ~5.45 ETH (≈ 4,848,683.8 QUEST drained from the victim, swapped to 5.4511 WETH).** Bug class: **vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/logic/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 25,141,106 / May 2026 |
| Chain / block | Ethereum mainnet / 25,141,106 / May 2026 |
| Vulnerable contract | MureDistribution (logic) — 0xEc9C8e3B9CBE8888D9095dBC97B22c0Da6Cc4137, behind ERC1967 proxy 0x365083717eFB17F3895290BA38f20F568C7A4D8a |
| Victim / pool | 0x29b0a315924E05aC0c898a63D96daA33CfD1cAc7 (had approved the distributor for QUEST) |
| Attacker | 0x08096e9ae70D7C5F2707b203A7801b75d1412156 |
| Attacker contract | 0x2B896760f8ad2ecf58ef93bdf71aC5e85C2B7F63 (deploys the inner MureSignerSource at 0x26e5…cD467) |
| Attack tx | 0xb83040361a0ec72fa2d06ad69493226518a5f8b5d96c19b400626248f9c5b798 |
| Loss | ~5.45 ETH (≈ 4,848,683.8 QUEST drained from the victim, swapped to 5.4511 WETH) |
| Bug class | vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/logic/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-MureDistribution_exp/MureDistribution_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-MureDistribution_exp" (rewrite)

MureDistribution is meant to let a user redeem a "distribution" of ERC-20 tokens that was authorized by a trusted pool's signer. The flaw is that nothing about the authorization is actually trusted: - The caller passes a source address inside the DistributionRecord. The contract only checks that source *claims* (via ERC-165) to implement the PoolMetadata interface — a check the attacker trivially passes by hard-coding supportsInterface to return true. - The contract then calls source.poolState(poolName) to learn who the signer is. Because source is the attacker's own contract, it returns the attacker's contract as the signer. - The signature is verified with SignatureChecker.isValidSignatureNow(signer, …). Since signer is a contract, this becomes an ERC-1271 isValidSignature call on the attacker's contract, which simply returns the magic value 0x1626ba7e. - With "authorization" satisfied, _transferAssets executes IERC20(token).transferFrom(repository, to, amount) where repository = the victim and to = the attacker. The only external precondition is that the victim has an outstanding

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-MureDistribution_exp`: loss ~5.45 ETH (≈ 4,848,683.8 QUEST drained from the victim, swapped to 5.4511 WETH); date Ethereum mainnet / 25,141,106 / May 2026.
- Registry classes: `vuln/access-control/missing-auth · vuln/auth/signature-validation · vuln/logic/missing-validation`.
