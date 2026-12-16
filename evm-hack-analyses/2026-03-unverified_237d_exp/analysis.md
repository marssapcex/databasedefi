# 2026-03 — unverified_237d: StakeOnMe JAKE owner-wrapper reserve asymmetry — public owner-privileged mint vs. burn pays out against an inflated ETH reserve

**Incident summary:** The JAKE meToken (0x277697FA…, a Bancor-style bonding-curve token) is governed by an unverified public contract at 0x237d…4b3f that the meToken reports as its owner() [output.txt:1591]. Because it is the owner, this wrapper can call the privileged mint/burn paths on the meToken on behalf of any caller. The wrapper exposes a payable fallback for minting and a public burn(uint256) for redeeming. The fatal asymmetry is in which ETH reserve each side prices the curve against. The mint path computes JAKE output via calculatePurchaseReturn(supply, reserve≈1.919 ETH, …) — the JAKE token's own small reserve [output.txt:1628]. The burn path computes the ETH payout via calculateSaleReturn(supply, poolBalance≈2.767 ETH, …) — the wrapper's full ETH balance, which was ~44% larger because the wrapper had accumulated funding outside the JAKE curve's accounting [output.txt:1664]. Since burn pays out against a larger pool than mint debits, every mint→burn cycle returns more ETH than it cost. The attacker wrapped a Balancer WETH flash loan (1.5 ETH, zero-fee) into native ETH and ran 80 such cycles in

**Loss: 0.28 ETH (≈ 0.2793 ETH net to attacker; 1.919 ETH drained from the wrapper pool).** Bug class: **vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/defi/fee-manipulation**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 24,664,322 / March 2026 |
| Chain / block | Ethereum mainnet / 24,664,322 / March 2026 |
| Vulnerable contract | StakeOnMe JAKE Owner Wrapper — 0x237d59bF98Ec4f4F013bc35D66f22d2Bc9504b3f (also the owner() of the JAKE meToken) |
| Attacker | 0xbDcdC1D072DFd2a1401e88959c31071FC585CE8E |
| Attacker contract | 0x8a9be1b19895798287a5a9b64db3d133e0297cda |
| Attack tx | 0xed71e72ba1be2cff06438fab558a79936414d24dd1f6d3e58ecadc2a8f673fe5 |
| Loss | 0.28 ETH (≈ 0.2793 ETH net to attacker; 1.919 ETH drained from the wrapper pool) |
| Bug class | vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/defi/fee-manipulation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-03-unverified_237d_exp/unverified_237d_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-03-unverified_237d_exp" (rewrite)

The JAKE meToken (0x277697FA…, a Bancor-style bonding-curve token) is governed by an unverified public contract at 0x237d…4b3f that the meToken reports as its owner() [output.txt:1591]. Because it is the owner, this wrapper can call the privileged mint/burn paths on the meToken on behalf of any caller. The wrapper exposes a payable fallback for minting and a public burn(uint256) for redeeming. The fatal asymmetry is in which ETH reserve each side prices the curve against. The mint path computes JAKE output via calculatePurchaseReturn(supply, reserve≈1.919 ETH, …) — the JAKE token's own small reserve [output.txt:1628]. The burn path computes the ETH payout via calculateSaleReturn(supply, poolBalance≈2.767 ETH, …) — the wrapper's full ETH balance, which was ~44% larger because the wrapper had accumulated funding outside the JAKE curve's accounting [output.txt:1664]. Since burn pays out against a larger pool than mint debits, every mint→burn cycle returns more ETH than it cost. The attacker wrapped a Balancer WETH flash loan (1.5 ETH, zero-fee) into native ETH and ran 80 such cycles in

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-03-unverified_237d_exp`: loss 0.28 ETH (≈ 0.2793 ETH net to attacker; 1.919 ETH drained from the wrapper pool); date Ethereum mainnet / 24,664,322 / March 2026.
- Registry classes: `vuln/logic/price-calculation · vuln/access-control/missing-auth · vuln/defi/fee-manipulation`.
