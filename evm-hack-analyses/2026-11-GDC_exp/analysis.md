# 2026-11 — GDC: referral callbacks rewrite the pair reserves before the floor burn syncs them

**Incident summary:** Selling GDC into its Pancake pair pays referral rewards in the middle of the sell. The token looks up the seller's uplines and calls each of them with empty calldata and a BNB stipend, before it burns the pair down to a reserve floor and syncs. Whoever sits on those upline addresses can run arbitrary code against the pair while the sell is still open. The attacker EOA is already bound, so bindReferral on that address reverts. A fresh seller binds two uplines. Each upline has enough deposited downlines to qualify (effectiveReferralCount 1 and 3). The uplines are EIP-7702 delegations, reconstructed here as ReferralPush and ReferralSwap rather than replayed bytecode. Referral A quotes the post-tax reserves and pushes only the WBNB whose Pancake output leaves the sold GDC plus 1,000 wei. Referral B swaps that quoted GDC to the dead address. The floor burn then syncs the rewritten reserves. The exploit swaps the excess GDC balance for WBNB. The sell consumes 41,047.699284897040065420 GDC the attacker EOA already held. The test moves that balance. It does not mint it. The receipt and the s

**Loss: 37.745954125452158109 BNB to the seller in this reconstruction. The pair loses 51.225608092426029503 WBNB. The on-chain transaction netted about 50.009 BNB. Reported loss about 51.22 WBNB.** Bug class: **vuln/reentrancy/cross-contract · vuln/oracle/spot-price · vuln/logic/price-calculation**.

| Field | Value |
|---|---|
| Date | BNB Chain / fork block 132,546,182 / 2026-11-09 |
| Chain / block | BNB Chain / fork block 132,546,182 / 2026-11-09 |
| Vulnerable contract | GDC 0x39a90d082e19bd2ac30da6964d3d2fda50077777 |
| Victim / pool | 0xe3349ca6ac1656e02b20b8d5a4c095e28255eb0a |
| Attacker | 0x09343312e8a2fd4f8c8ee130a7715587ab21125f |
| Attack tx | 0x1427d8e6f543710413886a1624e08f0b1cff8e62e9aa3e00eb04a61b86c30872 |
| Loss | 37.745954125452158109 BNB to the seller in this reconstruction. The pair loses 51.225608092426029503 WBNB. The on-chain transaction netted about 50.009 BNB. Reported loss about 51.22 WBNB |
| Bug class | vuln/reentrancy/cross-contract · vuln/oracle/spot-price · vuln/logic/price-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-GDC_exp/GDC_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-GDC_exp" (rewrite)

Selling GDC into its Pancake pair pays referral rewards in the middle of the sell. The token looks up the seller's uplines and calls each of them with empty calldata and a BNB stipend, before it burns the pair down to a reserve floor and syncs. Whoever sits on those upline addresses can run arbitrary code against the pair while the sell is still open. The attacker EOA is already bound, so bindReferral on that address reverts. A fresh seller binds two uplines. Each upline has enough deposited downlines to qualify (effectiveReferralCount 1 and 3). The uplines are EIP-7702 delegations, reconstructed here as ReferralPush and ReferralSwap rather than replayed bytecode. Referral A quotes the post-tax reserves and pushes only the WBNB whose Pancake output leaves the sold GDC plus 1,000 wei. Referral B swaps that quoted GDC to the dead address. The floor burn then syncs the rewritten reserves. The exploit swaps the excess GDC balance for WBNB. The sell consumes 41,047.699284897040065420 GDC the attacker EOA already held. The test moves that balance. It does not mint it. The receipt and the s

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-GDC_exp`: loss 37.745954125452158109 BNB to the seller in this reconstruction. The pair loses 51.225608092426029503 WBNB. The on-chain transaction netted about 50.009 BNB. Reported loss about 51.22 WBNB; date BNB Chain / fork block 132,546,182 / 2026-11-09.
- Registry classes: `vuln/reentrancy/cross-contract · vuln/oracle/spot-price · vuln/logic/price-calculation`.
