# 2025-05 — unverified Base airdrop `0x91a1…193D`: public `claim()` pays a fixed 13,888,888,888,888,888 wei per `msg.sender` and tracks eligibility **only by caller address** (no nonce / code-hash / allow-list) — deploy 15 helper contracts, each claims from its constructor: 0.2083 ETH

**Incident summary:** The unverified Base contract `0x91a1Dd68dc0bA6526d560ba9E9a3715E0634193D` is an airdrop/faucet-style claim contract: **anyone may call the parameterless `claim()`**, which transfers a **fixed** `13,888,888,888,888,888` wei (≈0.013889 ETH) to `msg.sender` (event `0x258f59fa…`, topic1 = claimant) or drains the remainder on the final claim (event `0xf8664cce…`), records the claim in a `mapping(address => address)`-shaped slot plus a per-claimant "amount paid" slot, and increments a global claim counter at slot 3. **`claim()`'s per-claimant eligibility is keyed on `msg.sender` with no nonce, code-hash, or allow-list check** — so a freshly-deployed contract that calls `claim()` from its constructor is always a "new" claimant: broken access logic / missing check (a one-per-claimant guarantee that binds the claimant to nothing scarce).

Attack (Base, fork block **30,841,258**, **May 2025**, tx `0x2d57862be191d62342b320bd3595b9a747fad10c7c3920ed86a2f7ac8a4c2cc7`; attacker EOA `0xc0082433ac0928eCB63D9A1b87fDd8567F956f11`, attack contract `0x7F05e20F02F92AC5801C410cb76D2F8531068208`):
1. deploys **15 fresh helper contracts**;
2. each calls `claim()` from its constructor — receives `13,888,888,888,888,888` wei from the victim and forwards it to the attacker;
3. drains the full victim balance: **0.208333333333333384 ETH ≈ $551.22**.

**Loss: 0.2083 ETH (~$551).** Bug class: **`claim()` eligibility keyed on `msg.sender` with no nonce/code/allow-list guard**.

| Field | Value |
|---|---|
| Date | May 2025 (fork block **30,841,258**) |
| Chain / block | Base |
| Vulnerable contract | `0x91a1Dd68dc0bA6526d560ba9E9a3715E0634193D` (unverified) |
| Attacker | EOA `0xc0082433…6f11` / contract `0x7F05e20F…8208` |
| Attack tx | `0x2d57862be191d62342b320bd3595b9a747fad10c7c3920ed86a2f7ac8a4c2cc7` |
| Loss | **0.208333333333333384 ETH (~$551.22)** |
| Bug class | Claim spam via constructor |

## Sources (analysis articles)

1. **Registry write-up** — `2025-05-unverified_91a1_exp/unverified_91a1_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_91a1_exp" (rewrite)

15 helper contracts call `claim()` in their constructors → each gets 0.013888 ETH → drain 0.2083 ETH.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-05-unverified_91a1_exp` forks Base at block **30,841,258**:

- PoC: 15 claims × 13,888,888,888,888,888 wei; **0.208333333333333384 ETH** (tx `0x2d57862b…c2cc7`).
- Registry notes: classes `vuln/access-control/broken-logic · vuln/logic/missing-check · vuln/dos/griefing`.
