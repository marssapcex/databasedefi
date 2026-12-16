# 2025-02 — StepHeroNFTs (BSC): `claimReferral(address)` pays the caller with a **plain native-BNB transfer *before* zeroing the referral balance** — the attacker's `receive()` re-enters and is paid the same 3 BNB again: 137.9 BNB

**Incident summary:** **`StepHeroNFTs`** (`0x9823E10A0bF6F64F59964bE1A7f83090bf5728aB`, BSC, unverified NFT marketplace) pays **referral commissions in native BNB**: when an NFT sells, a fixed commission (here **3 BNB**) is credited to a "referral balance" inside the contract, withdrawn via **`claimReferral(address)`**. The withdraw function pays the caller with a **plain native-BNB transfer that runs *before* the referral balance is reset to zero** — a textbook checks-effects-interactions violation (classic reentrancy, single-function). Because the recipient is the attacker's own contract, its `receive()` re-enters `claimReferral()` and is paid the same 3 BNB again, and again, recursing until out of gas.

Attack (BSC, block **46,843,424** (forked at −1), **Feb 2025**, tx `0xef386a69ca6a147c374258a1bf40221b0b6bd9bc449a7016dbe5240644581877`; attacker EOA `0xFb1cc1548D039f14b02cfF9aE86757Edd2CDB8A5`, contract `0xb4c32404de3367ca94385ac5b952a7a84b5bdf76`; PancakeSwap V3 WBNB flash `0x172fcD41E0913e95784454622d1c3724f546f849`; PoC author rotcivegaf):
1. acquires a referral balance (3 BNB) in the marketplace;
2. calls `claimReferral(attackerContract)`; the BNB send happens before the balance is zeroed;
3. `receive()` re-enters `claimReferral(...)` repeatedly, each time receiving the same 3 BNB out of the marketplace's accumulated sale proceeds;
4. net **+137.9 BNB (~$92K)**.

**Loss: 137.9 BNB (~$92K).** Bug class: **classic reentrancy — external `call` paying out before the referral balance is zeroed (CEI violation)**.

| Field | Value |
|---|---|
| Date | Feb 2025 (block **46,843,424**) |
| Chain / block | BSC |
| Vulnerable contract | `StepHeroNFTs` `0x9823E10A0bF6F64F59964bE1A7f83090bf5728aB` (unverified) |
| Victim | The marketplace's native BNB balance |
| Flash source | PancakeSwap V3 WBNB `0x172fcD41E0913e95784454622d1c3724f546f849` |
| Attacker | EOA `0xFb1cc154…B8A5` / contract `0xb4c32404…df76` |
| Attack tx | `0xef386a69ca6a147c374258a1bf40221b0b6bd9bc449a7016dbe5240644581877` |
| Loss | **+137.9 BNB (~$92K)** |
| Bug class | Reentrancy in `claimReferral` |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-StepHeroNFTs_exp/StepHeroNFTs_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "StepHeroNFTs_exp" (rewrite)

`claimReferral` sends BNB before zeroing balance → `receive()` re-enters → repeats for 137.9 BNB.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-StepHeroNFTs_exp` forks BSC at block **46,843,423**:

- PoC: **+137.9 BNB** (~$92K) (tx `0xef386a69…1877`).
- Registry notes: classes `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations`.
