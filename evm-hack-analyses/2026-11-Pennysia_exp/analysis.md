# 2026-11 — Pennysia: executeSyncAttempt calls attacker calldata and pays out someone else's USDC

**Incident summary:** PennysiaSettlement is a swap router. Users approve it once so later swaps can pull the token they are selling. executeSwap tries caller-supplied routes. A SYNC route names a venue and raw callData. The contract calls that venue, then checks that its balance of spendAs went down and its balance of buyToken went up. Whatever buy-token increase it measures is paid to the caller. Nothing requires the venue to be a DEX. The attacker sets the venue to USDC and the calldata to transferFrom(victim, settlement, 5000e6). The settlement contract is the caller, so the victim's old approval is spent and the USDC lands in the settlement contract. spendAs is a token the attacker just deployed. Its balanceOf returns a smaller number once that USDC arrives, so the spend check passes. The contract then transfers the 5,000 USDC to the attacker as if it were swap output. An honest token, whose balance does not drop, makes the same route revert AllSoftAttemptsFailed. The victim's USDC does not move. The approval is not the bug. The bug is that the contract will call anything while it is the spender on th

**Loss: 5,000 USDC from one wallet that had already approved the settlement contract. The incident transaction also took 6.133489 USDC, 0.05 wstETH, and 101,000 YUNO from three other wallets. SlowMist put the combined loss near .** Bug class: **vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / fork block 26,399,313 / 2026-11-12 |
| Chain / block | Ethereum mainnet / fork block 26,399,313 / 2026-11-12 |
| Vulnerable contract | Pennysia settlement 0xf2ff84d45783bd64913903516fa44b419f266998 |
| Victim / pool | 0xf2ff84d45783bd64913903516fa44b419f266998 |
| Attacker | 0x813a5ab666adeba907548235fbac087642878300 |
| Loss | 5,000 USDC from one wallet that had already approved the settlement contract. The incident transaction also took 6.133489 USDC, 0.05 wstETH, and 101,000 YUNO from three other wallets. SlowMist put the combined loss near $5.1K |
| Bug class | vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth |

## Sources (analysis articles)

1. **Registry write-up** — `2026-11-Pennysia_exp/Pennysia_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-11-Pennysia_exp" (rewrite)

PennysiaSettlement is a swap router. Users approve it once so later swaps can pull the token they are selling. executeSwap tries caller-supplied routes. A SYNC route names a venue and raw callData. The contract calls that venue, then checks that its balance of spendAs went down and its balance of buyToken went up. Whatever buy-token increase it measures is paid to the caller. Nothing requires the venue to be a DEX. The attacker sets the venue to USDC and the calldata to transferFrom(victim, settlement, 5000e6). The settlement contract is the caller, so the victim's old approval is spent and the USDC lands in the settlement contract. spendAs is a token the attacker just deployed. Its balanceOf returns a smaller number once that USDC arrives, so the spend check passes. The contract then transfers the 5,000 USDC to the attacker as if it were swap output. An honest token, whose balance does not drop, makes the same route revert AllSoftAttemptsFailed. The victim's USDC does not move. The approval is not the bug. The bug is that the contract will call anything while it is the spender on th

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-11-Pennysia_exp`: loss 5,000 USDC from one wallet that had already approved the settlement contract. The incident transaction also took 6.133489 USDC, 0.05 wstETH, and 101,000 YUNO from three other wallets. SlowMist put the combined loss near $5.1K; date Ethereum mainnet / fork block 26,399,313 / 2026-11-12.
- Registry classes: `vuln/dependency/unsafe-external-call · vuln/access-control/missing-auth`.
