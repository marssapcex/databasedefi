# 2026-09 — ORB: ORB addPoolAndSell — BNB refund before the sell, then burnLP grinds the pair and a last swap takes the WBNB

**Incident summary:** Sending BNB to ORBToken is an implicit sell. receive() max-approves the sender to ORBCore and calls addPoolAndSell{value: msg.value}(msg.sender). On the sell branch (0.0001 BNB <= value < minBNB) Core sends the BNB back to the caller first, then computes a sell size from the caller's ORB balance and calls _sellToken. _sellToken swaps ORB for BNB through the router, sends the user's BNB out, and only then calls ORBToken.burnLP, which burns ORB from the pair itself and syncs if the burn is under 20% of the pair's ORB balance. Two facts make a naive loop useless. The attacker only holds 3,483 ORB, and the pair holds 45.318191860933453235 WBNB and 5,826,613.420079447654698344 ORB [output.txt:856]. burnLP cannot delete a 5.8M ORB reserve 20% at a time from a 3,483 ORB stack. The PoC first borrows Moolah's entire 241,591.119849192237224966 WBNB [output.txt:380] and 3,145.888591519450458468 BTCB [output.txt:390], posts the BTCB on Venus, and borrows 260,000 BNB. With that temporary WBNB it swapTokensForExactTokens 5,827,013.419914897198966118 ORB out of the pair, delivered to Core (a direct

**Loss: 45.302221034270454423 BNB net to the attacker after repaying every flash-loan and Venus leg. That is the ORB/WBNB pair's real ~45.318 WBNB reserve [output.txt:357].** Bug class: **vuln/reentrancy/cross-function · vuln/defi/reserve-manipulation · vuln/logic/incorrect-order-of-operations**.

| Field | Value |
|---|---|
| Date | BSC (chain id 56) / exploit block 121,296,110, fork parent 121,296,109 / 12 September 2026 |
| Chain / block | BSC (chain id 56) / exploit block 121,296,110, fork parent 121,296,109 / 12 September 2026 |
| Vulnerable contract | ORBToken 0xC4D27261C06407053Cad16Cb825ecc0eEE7ee7d7; ORBCore 0x24B6308AB84B182d0598b73d21a42f4C2bb33C18 |
| Victim / pool | PancakeV2 ORB/WBNB 0x64fad72e5dde70B2960497744B348FD64Cb4788c (token0 = WBNB) |
| Attacker | 0xd8B49172B1A33e77C2619a78e08471FaCFf5dAd3 (holds 3,483 ORB before the attack) |
| Attacker contract | 0x4f33733a40FAE6C19c3A4Faf9BC08cE9a1806831 |
| Attack tx | 0x5e6b33b7d69b505d8ae6e50ca6967e13bf513b61593d29011dbcc6d134515b34 |
| Loss | 45.302221034270454423 BNB net to the attacker after repaying every flash-loan and Venus leg. That is the ORB/WBNB pair's real ~45.318 WBNB reserve [output.txt:357] |
| Bug class | vuln/reentrancy/cross-function · vuln/defi/reserve-manipulation · vuln/logic/incorrect-order-of-operations |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-ORB_exp/ORB_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-ORB_exp" (rewrite)

Sending BNB to ORBToken is an implicit sell. receive() max-approves the sender to ORBCore and calls addPoolAndSell{value: msg.value}(msg.sender). On the sell branch (0.0001 BNB <= value < minBNB) Core sends the BNB back to the caller first, then computes a sell size from the caller's ORB balance and calls _sellToken. _sellToken swaps ORB for BNB through the router, sends the user's BNB out, and only then calls ORBToken.burnLP, which burns ORB from the pair itself and syncs if the burn is under 20% of the pair's ORB balance. Two facts make a naive loop useless. The attacker only holds 3,483 ORB, and the pair holds 45.318191860933453235 WBNB and 5,826,613.420079447654698344 ORB [output.txt:856]. burnLP cannot delete a 5.8M ORB reserve 20% at a time from a 3,483 ORB stack. The PoC first borrows Moolah's entire 241,591.119849192237224966 WBNB [output.txt:380] and 3,145.888591519450458468 BTCB [output.txt:390], posts the BTCB on Venus, and borrows 260,000 BNB. With that temporary WBNB it swapTokensForExactTokens 5,827,013.419914897198966118 ORB out of the pair, delivered to Core (a direct

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-ORB_exp`: loss 45.302221034270454423 BNB net to the attacker after repaying every flash-loan and Venus leg. That is the ORB/WBNB pair's real ~45.318 WBNB reserve [output.txt:357]; date BSC (chain id 56) / exploit block 121,296,110, fork parent 121,296,109 / 12 September 2026.
- Registry classes: `vuln/reentrancy/cross-function · vuln/defi/reserve-manipulation · vuln/logic/incorrect-order-of-operations`.
