# 2026-07 — Hinkal: Hinkal Shielded Pool — Legacy Note Multi-Nullifier Double-Spend

**Incident summary:** 1. Hinkal is a shielded pool: deposits become commitments in an on-chain Merkle tree; spends present a ZK proof plus a nullifier. The contract records each nullifier and rejects *reuse of that exact value* — it does not link a nullifier to a unique leaf (HinkalBase.sol:155-171). 2. prooflessDeposit() accepts tokens and inserts commitments from caller-supplied StealthAddressStructure without a ZK proof (Hinkal.sol:199-238). Public analysis (BlockSec + client de-obfuscation): the legacy format packs isNewStyle=0 in bit 255 of extraRandomization and only binds the nullifying key nk via the product e*nk, so many (e,nk) pairs can share one commitment while producing different nullifiers. 3. transact() verifies a proof, checks the Merkle root, applies balance-diff rules, then insertNullifiers + insertCommitments (Hinkal.sol:40-196). Every individually valid proof with a fresh nullifier settles as a normal withdrawal. 4. Attacker flow: legacy prooflessDeposit(25_000 USDC) → many intermediate private transact() ops (0-value public ERC-20 logs) that mint spendable notes via the multi-nullifie

**Loss: ~$800K–$822K USDC (+ other assets) drained from Hinkal privacy pool(s).** Bug class: **vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/auth/signature-validation · vuln/input-validation/missing-validation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork 25448344 / ~2026-07-02 |
| Chain / block | Ethereum mainnet / fork 25448344 / ~2026-07-02 |
| Vulnerable contract | Hinkal proxy — 0x25e5e82f5702A27C3466fE68f14abDbbAdFca826 |
| Attacker | 0xbB3f01a1b1C68F3DEB36C55342b5F5706c32fc20 |
| Loss | ~$800K–$822K USDC (+ other assets) drained from Hinkal privacy pool(s) |
| Bug class | vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/auth/signature-validation · vuln/input-validation/missing-validation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-07-Hinkal_exp/Hinkal_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-07-Hinkal_exp" (rewrite)

1. Hinkal is a shielded pool: deposits become commitments in an on-chain Merkle tree; spends present a ZK proof plus a nullifier. The contract records each nullifier and rejects *reuse of that exact value* — it does not link a nullifier to a unique leaf (HinkalBase.sol:155-171). 2. prooflessDeposit() accepts tokens and inserts commitments from caller-supplied StealthAddressStructure without a ZK proof (Hinkal.sol:199-238). Public analysis (BlockSec + client de-obfuscation): the legacy format packs isNewStyle=0 in bit 255 of extraRandomization and only binds the nullifying key nk via the product e*nk, so many (e,nk) pairs can share one commitment while producing different nullifiers. 3. transact() verifies a proof, checks the Merkle root, applies balance-diff rules, then insertNullifiers + insertCommitments (Hinkal.sol:40-196). Every individually valid proof with a fresh nullifier settles as a normal withdrawal. 4. Attacker flow: legacy prooflessDeposit(25_000 USDC) → many intermediate private transact() ops (0-value public ERC-20 logs) that mint spendable notes via the multi-nullifie

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-07-Hinkal_exp`: loss ~$800K–$822K USDC (+ other assets) drained from Hinkal privacy pool(s); date Ethereum mainnet / fork 25448344 / ~2026-07-02.
- Registry classes: `vuln/logic/missing-check · vuln/logic/incorrect-state-transition · vuln/auth/signature-validation · vuln/input-validation/missing-validation`.
