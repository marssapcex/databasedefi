# 2025-06 — BitCrown distributor (BSC): its public `batchTransfer(token, recipients, amounts)` runs `IERC20(token).transfer(recipient, amount)` **from the distributor's own balance with no access check** — sweep all 100,000 BITCROWN held by the distributor and dump: ~7,939 USDT

**Incident summary:** BitCrown (BITCROWN, `0x3f74…26d4`, BSC, 2% fee-on-transfer BEP-20) keeps a large portion of supply inside a dedicated **distributor contract** `0x93b621a9f8f1821a6a693a29672ca3d6612a2a7e` (unverified) intended to release tokens to holders. The distributor exposes **`batchTransfer(address token, address[] recipients, uint256[] amounts)`**, which loops and calls `IERC20(token).transfer(recipient, amount)` **from the distributor's own balance with no access control / modifier / validation**. At the attack block the distributor held exactly **100,000 BITCROWN — its entire balance**. A pure permissionless access-control failure: no privileged role, no flash loan, no oracle, no reentrancy (missing modifier / missing auth / missing validation).

Attack (BSC, block **51,131,921**, **2025-06**, tx `0x442ce0af4d10b23968a66b0b53d7b95f5bb611d55f19dc5a1963c763f65128f0`; attacker EOA `0xF499F7A82dE632cFD194025A51C88D1B44C8155e`, contract `0x728F4DfeC4cbeF3B51F493Fdb13b5A1824e6d24d` deployed in the same tx, logic only in constructor):
1. the constructor calls `batchTransfer(BITCROWN, [pair/attacker], [100,000e18])`;
2. the distributor transfers its whole 100,000 BITCROWN balance out;
3. the attacker dumps the tokens (2% fee → 98,000 BITCROWN received by the pair);
4. **≈7,939.27 USDT (~$7,939)** extracted.

**Loss: ≈7,939.27 USDT.** Bug class: **public `batchTransfer(token, recipients, amounts)` transfers from the distributor's own balance with no access check**.

| Field | Value |
|---|---|
| Date | 2025-06 (block **51,131,921**) |
| Chain / block | BSC |
| Vulnerable contract | BitCrown Distributor `0x93b621a9f8f1821a6a693a29672ca3d6612a2a7e` (unverified) |
| Attacker | EOA `0xF499F7A8…155e` / contract `0x728F4Dfe…d24d` |
| Attack tx | `0x442ce0af4d10b23968a66b0b53d7b95f5bb611d55f19dc5a1963c763f65128f0` |
| Loss | **≈7,939.27 USDT** |
| Bug class | Public `batchTransfer` sweep |

## Sources (analysis articles)

1. **Registry write-up** — `2025-06-BitCrown_exp/BitCrown_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "BitCrown_exp" (rewrite)

Constructor calls `batchTransfer(BITCROWN, [..], [100,000e18])` → distributor's whole balance out → dump → ~7,939 USDT.

---

## Addendum — the registry reproduction in numbers

The registry entry `2025-06-BitCrown_exp` forks BSC at block **51,131,921**:

- PoC: distributor held 100,000 BITCROWN; 98,000 received by pair (2% fee); **≈7,939.27 USDT**.
- Registry notes: classes `vuln/access-control/missing-modifier · vuln/access-control/missing-auth · vuln/logic/missing-validation`.
