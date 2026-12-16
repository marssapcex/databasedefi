# 2025-02 — `0xD4F1…7Cb3` (BSC): an OpenZeppelin `Initializable` + `OwnableUpgradeable` arb helper deployed **without anyone ever calling `initialize()`** — `owner()` is `address(0)` — so anyone calls `initialize()` to become owner, then the `onlyOwner` **`withdrawFees(address, uint256)`** takes the contract's whole 23.007 BNB

**Incident summary:** The contract `0xD4F1AFD0331255e848c119CA39143D41144f7Cb3` (BSC, **unverified**) is a PancakeSwap V2/V3 arbitrage/swap-helper bot built on OpenZeppelin's upgradeable base (`Initializable` + `OwnableUpgradeable`). It accumulated **23.007 BNB** of profit/fees and exposes an `onlyOwner`-gated **`withdrawFees(address _to, uint256 _amount)`**. **The fatal mistake: it was deployed without anyone ever calling `initialize()`** — on-chain reads confirm `owner()` returns the zero address and the OZ `Initializable` slot is still `0`; because the initializer was both *unprotected* and *unused*, **any address could call `initialize()`** and become owner (uninitialized implementation / unprotected initializer).

Attack (BSC, fork block **46,681,362**, drained at **46,681,363**, **2025-02-15**, tx `0xc7fc7e066ec2d4ea659061b75308c9016c0efab329d1055c2a8d91cc11dc3868`; attacker EOA `0xF30Be320c55038d7F784c561E56340439Dd1a283`, contract `0x009E64c02848dc51aA3f46775c2cfBf1190C2841`):
1. calls `initialize()` and becomes the owner;
2. calls `withdrawFees(attacker, 23.00702629 ether)` (the `onlyOwner` check now passes);
3. net **23.00702629 BNB ≈ $15.2K** — the contract's entire native balance.

**Loss: 23.007 BNB (~$15.2K).** Bug class: **uninitialized implementation / unprotected initializer (`initialize()` never called ⇒ `owner == address(0)` ⇒ anyone claims ownership)**.

| Field | Value |
|---|---|
| Date | 2025-02-15 (block **46,681,363**) |
| Chain / block | BSC |
| Vulnerable contract | `0xD4F1AFD0331255e848c119CA39143D41144f7Cb3` (unverified) |
| Victim | The contract itself (accumulated BNB) |
| Attacker | EOA `0xF30Be320…a283` / contract `0x009E64c0…2841` |
| Attack tx | `0xc7fc7e066ec2d4ea659061b75308c9016c0efab329d1055c2a8d91cc11dc3868` |
| Loss | **+23.00702629 BNB ≈ $15.2K** |
| Bug class | Uninitialized owner |

## Sources (analysis articles)

1. **Registry write-up** — `2025-02-unverified_d4f1_exp/unverified_d4f1_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "unverified_d4f1_exp" (rewrite)

Call `initialize()` → become owner → `withdrawFees(attacker, 23.007 BNB)`.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-02-unverified_d4f1_exp` forks BSC at block **46,681,362**:

- PoC: **+23.00702629 BNB** (tx `0xc7fc7e06…3868`).
- Registry notes: classes `vuln/access-control/uninitialized-owner · vuln/access-control/missing-auth`.
