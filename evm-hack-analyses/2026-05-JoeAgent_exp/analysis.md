# 2026-05 — JoeAgent: Joe Agent (JOE) Exploit — removeLiquidityViaContract Reentrancy on Pooled LP Custody

**Incident summary:** JoeAgentToken lets users "zap" native BNB into a JOE/WBNB LP position that is custodied by the token contract itself and merely *credited* to the user via lpInfo[user].lpAmount (struct LPInfo: *"protocol-held LP units credited to the account"*). Many users' LP therefore pile up in one balance held by the contract. removeLiquidityViaContract(liquidity, …) (:1045-1111) pulls liquidity LP out of PancakeSwap, receives the JOE + BNB, forwards the unwrapped BNB to the user with a raw call — and only after that call decrements lpInfo[user].lpAmount: The function's only "guard" is the lockTheSwap modifier, which does not revert on re-entry — it merely flips an inSwap flag used to skip fee/tax logic. There is no nonReentrant anywhere in the contract. So when the BNB lands in the attacker's receive(), lpInfo[attacker].lpAmount is still the full 434.9 LP. The attacker re-calls removeLiquidityViaContract(434.9 LP, …), the require(lpInfo[user].lpAmount >= liquidity) check still passes (it was never decremented), and a fresh slice of LP — belonging to *other* depositors — is burned and paid out. R

**Loss: ~$45K — 62.5 BNB + 1,848,087 JOE drained from the protocol's pooled LP.** Bug class: **vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations · vuln/logic/state-update**.

| Field | Value |
|---|---|
| Date | BSC / 100,812,531 / May 27, 2026 |
| Chain / block | BSC / 100,812,531 / May 27, 2026 |
| Vulnerable contract | JoeAgentToken (impl) — 0xb12Ce0a21f67a9fc3c8AD1C7DBC4B017B7E67319 |
| Victim / pool | JOE/WBNB PancakeSwap pair — 0x7e5396A6b56372D1Ee42ab6b199bc2d5A8540f9c |
| Attacker | 0xAA761779945dCC5f26064fC6dCb36FFaB6AC7610 |
| Attacker contract | 0x31F81FCD91025728F24bD6f0E4EfB156e345A4CF |
| Attack tx | 0xd16a1c3dcd84427b2c7dcccbe1854c1c5bf65900460e1a44a95c1aaaf140c3a5 |
| Loss | ~$45K — 62.5 BNB + 1,848,087 JOE drained from the protocol's pooled LP |
| Bug class | vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations · vuln/logic/state-update |

## Sources (analysis articles)

1. **Registry write-up** — `2026-05-JoeAgent_exp/JoeAgent_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-05-JoeAgent_exp" (rewrite)

JoeAgentToken lets users "zap" native BNB into a JOE/WBNB LP position that is custodied by the token contract itself and merely *credited* to the user via lpInfo[user].lpAmount (struct LPInfo: *"protocol-held LP units credited to the account"*). Many users' LP therefore pile up in one balance held by the contract. removeLiquidityViaContract(liquidity, …) (:1045-1111) pulls liquidity LP out of PancakeSwap, receives the JOE + BNB, forwards the unwrapped BNB to the user with a raw call — and only after that call decrements lpInfo[user].lpAmount: The function's only "guard" is the lockTheSwap modifier, which does not revert on re-entry — it merely flips an inSwap flag used to skip fee/tax logic. There is no nonReentrant anywhere in the contract. So when the BNB lands in the attacker's receive(), lpInfo[attacker].lpAmount is still the full 434.9 LP. The attacker re-calls removeLiquidityViaContract(434.9 LP, …), the require(lpInfo[user].lpAmount >= liquidity) check still passes (it was never decremented), and a fresh slice of LP — belonging to *other* depositors — is burned and paid out. R

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-05-JoeAgent_exp`: loss ~$45K — 62.5 BNB + 1,848,087 JOE drained from the protocol's pooled LP; date BSC / 100,812,531 / May 27, 2026.
- Registry classes: `vuln/reentrancy/single-function · vuln/logic/incorrect-order-of-operations · vuln/logic/state-update`.
