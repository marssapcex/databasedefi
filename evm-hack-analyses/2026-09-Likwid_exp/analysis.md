# 2026-09 — Likwid: Likwid leverage == 0 borrow — frozen pair reserves re-quote the same BNB on every collateral add

**Incident summary:** Likwid margin positions can be opened in two modes. leverage > 0 is a real leveraged swap: it writes delta.pairDelta, and the vault's marginBalance moves the pool. leverage == 0 is "post TOKEN collateral, borrow BNB." That path still asks getAmountOut for a quote against poolState.pairReserves, then fills lendDelta, mirrorDelta, and marginDelta and leaves pairDelta at its zero default. The quote source never sees the trade. addMargin is permissionless. It mints a fresh position NFT to the caller and _requireAuth only checks that the caller owns that NFT, so there is no admin or signer. The attacker repeats addMargin 24 times with marginForOne = true, leverage = 0, and borrowAmount = type(uint256).max ("borrow the max the quote allows"). The first 15 calls each pull the identical 4.787036565697387419 BNB out of the vault [output.txt:457] against 13,661,559.550241944241919791 TOKEN of collateral. Later calls shrink only because borrowMaxAmount is also capped at 20% of the shrinking *real* BNB reserve, not because the marginal price moved. The last call borrows just 0.000019556097259383

**Loss: 74.310377807370642618 BNB taken from LikwidVault in this transaction (reported ~74.31 BNB). Attacker BNB before the call is 0 [output.txt:369].** Bug class: **vuln/logic/missing-state-update · vuln/defi/price-manipulation · vuln/logic/incorrect-accounting**.

| Field | Value |
|---|---|
| Date | BSC (chain id 56) / exploit block 122,525,331, fork parent 122,525,330 / 18 September 2026 |
| Chain / block | BSC (chain id 56) / exploit block 122,525,331, fork parent 122,525,330 / 18 September 2026 |
| Vulnerable contract | LikwidMarginPosition — 0x6bec0c1dc4898484b7f094566ddf8bc82ed7abe8 |
| Victim / pool | LikwidVault — 0x065d449ec9D139740343990B7E1CF05fA830e4Ba |
| Attacker | 0x90bde1e0Bb16B3DEEb9d638aCf8D01F19fD2F31e |
| Attacker contract | 0xC63FB27F52ed8d06673c60c3075B2D3bD26Cf4AA (pre-held 218,584,952.803871107870716658 TOKEN) |
| Attack tx | 0x83cbd07d59aedc2f114c351c568d3386ff5bc7caa87d12bc6494e2dc7bf16f4d |
| Loss | 74.310377807370642618 BNB taken from LikwidVault in this transaction (reported ~74.31 BNB). Attacker BNB before the call is 0 [output.txt:369] |
| Bug class | vuln/logic/missing-state-update · vuln/defi/price-manipulation · vuln/logic/incorrect-accounting |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-Likwid_exp/Likwid_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-Likwid_exp" (rewrite)

Likwid margin positions can be opened in two modes. leverage > 0 is a real leveraged swap: it writes delta.pairDelta, and the vault's marginBalance moves the pool. leverage == 0 is "post TOKEN collateral, borrow BNB." That path still asks getAmountOut for a quote against poolState.pairReserves, then fills lendDelta, mirrorDelta, and marginDelta and leaves pairDelta at its zero default. The quote source never sees the trade. addMargin is permissionless. It mints a fresh position NFT to the caller and _requireAuth only checks that the caller owns that NFT, so there is no admin or signer. The attacker repeats addMargin 24 times with marginForOne = true, leverage = 0, and borrowAmount = type(uint256).max ("borrow the max the quote allows"). The first 15 calls each pull the identical 4.787036565697387419 BNB out of the vault [output.txt:457] against 13,661,559.550241944241919791 TOKEN of collateral. Later calls shrink only because borrowMaxAmount is also capped at 20% of the shrinking *real* BNB reserve, not because the marginal price moved. The last call borrows just 0.000019556097259383

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-Likwid_exp`: loss 74.310377807370642618 BNB taken from LikwidVault in this transaction (reported ~74.31 BNB). Attacker BNB before the call is 0 [output.txt:369]; date BSC (chain id 56) / exploit block 122,525,331, fork parent 122,525,330 / 18 September 2026.
- Registry classes: `vuln/logic/missing-state-update · vuln/defi/price-manipulation · vuln/logic/incorrect-accounting`.
