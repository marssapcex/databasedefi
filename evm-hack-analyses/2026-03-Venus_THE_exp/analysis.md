# 2026-03 — Venus_THE: Venus (vTHE) Exploit — Donation-Inflated Exchange Rate + borrowBehalf Drains a Victim's Pre-Approved Delegate

**Incident summary:** Venus is a Compound-V2 fork. A vToken's collateral value is vTokenBalance × exchangeRate × price × LTV, and the exchange rate is computed as where cash = IERC20(underlying).balanceOf(address(this)) — the *raw* token balance of the vToken contract (VBep20.sol:245-247, VToken.sol:1853-1883). A direct transfer of THE into the vTHE contract therefore inflates cash, the exchange rate, and the dollar value of every existing vTHE holder's balance — without minting any new vTHE. The attacker found a victim, 0x1A35…6231, who held 12,128,992 vTHE *and had pre-approved the (counterfactually deployed) attack-contract address as a Venus delegate* (comptroller.approvedDelegates(victim, attacker) == true). That single approval let borrowBehalf(victim, …) borrow against the victim's collateral while sending the borrowed cash to the attacker (VBep20.sol:128-131). The attacker, in one transaction: 1. Drained THE from six EOAs (including the victim) that had each pre-approved the attack contract as an ERC-20 spender, dumping 36,096,716 THE straight into the vTHE contract. This lifted vTHE's THE cash fr

**Loss: 913,858.26 CAKE + 1,972.53 WBNB borrowed onto the victim's account and walked off by the attacker (≈ low-seven-figures USD at CAKE≈$1.43 / WBNB≈$661). The victim is also saddled with 1,581,454.96 USDC of debt (used as in.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | BSC / fork at 86,731,940 (attack block 86,731,941) / March 2026 |
| Chain / block | BSC / fork at 86,731,940 (attack block 86,731,941) / March 2026 |
| Vulnerable contract | Venus VBep20Delegate (vToken implementation) — 0x1be1CE8352328278Ac4e0488436c0f1607282550, reached via the vTHE proxy 0x86e06EAfa6A1eA631Eab51DE500E3D474933739f |
| Victim / pool | Victim borrower 0x1A35bD28EFD46CfC46c2136f878777D69ae16231; markets vTHE, vUSDC 0xecA88125a5ADbe82614ffC12D0DB554E2e2867C8, vCAKE 0x86aC3974e2BD0d60825230fa6F355fF11409df5c, vWBNB 0x6bCa74586218dB34cdB402295796b79663d816e9 |
| Attacker | 0x43C743e316F40d4511762EEdf6f6D484F67b2F82 |
| Attacker contract | 0x737bc98F1D34E19539C074B8Ad1169d5d45dA619 |
| Attack tx | 0x4f477e941c12bbf32a58dc12db7bb0cb4d31d41ff25b2457e6af3c15d7f5663f |
| Loss | 913,858.26 CAKE + 1,972.53 WBNB borrowed onto the victim's account and walked off by the attacker (≈ low-seven-figures USD at CAKE≈$1.43 / WBNB≈$661). The victim is also saddled with 1,581,454.96 USDC of debt (used as intra-tx fuel) and the original honest THE depositors lost their THE (drained from 6 EOAs that had pre-approved the attack contract). |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-Venus_THE_exp/Venus_THE_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-Venus_THE_exp" (rewrite)

Venus is a Compound-V2 fork. A vToken's collateral value is vTokenBalance × exchangeRate × price × LTV, and the exchange rate is computed as where cash = IERC20(underlying).balanceOf(address(this)) — the *raw* token balance of the vToken contract (VBep20.sol:245-247, VToken.sol:1853-1883). A direct transfer of THE into the vTHE contract therefore inflates cash, the exchange rate, and the dollar value of every existing vTHE holder's balance — without minting any new vTHE. The attacker found a victim, 0x1A35…6231, who held 12,128,992 vTHE *and had pre-approved the (counterfactually deployed) attack-contract address as a Venus delegate* (comptroller.approvedDelegates(victim, attacker) == true). That single approval let borrowBehalf(victim, …) borrow against the victim's collateral while sending the borrowed cash to the attacker (VBep20.sol:128-131). The attacker, in one transaction: 1. Drained THE from six EOAs (including the victim) that had each pre-approved the attack contract as an ERC-20 spender, dumping 36,096,716 THE straight into the vTHE contract. This lifted vTHE's THE cash fr

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-Venus_THE_exp`: loss 913,858.26 CAKE + 1,972.53 WBNB borrowed onto the victim's account and walked off by the attacker (≈ low-seven-figures USD at CAKE≈$1.43 / WBNB≈$661). The victim is also saddled with 1,581,454.96 USDC of debt (used as intra-tx fuel) and the original honest THE depositors lost their THE (drained from 6 EOAs that had pre-approved the attack contract).; date BSC / fork at 86,731,940 (attack block 86,731,941) / March 2026.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/access-control/missing-auth`.
