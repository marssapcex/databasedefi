# 2026-09 — NotionalFinance: Notional V1 escrow — unbacked fCash mint overflows uint128 ladders and settles as cash

**Incident summary:** Notional V1 books an ERC-1155 fCash transfer as a minted pair: a CASH_PAYER (debt / short, assetType 2) on from and a CASH_RECEIVER (claim / long, assetType 3) on to — even when from never held the token. Escrow nets each account's fCash in uint128 cash ladders. Minting a short of value ~2^128 overflows that ladder. The offsetting long on a helper account is then a real cash claim. After the near-market maturity (ts 1788480000, ~73s after TX1), Portfolios.settleMaturedAssets + Escrow.withdraw pull the escrow's entire DAI and USDC balances. Two permissionless txs from the attacker EOA. Four helper contracts (A1 seed counterparty, B_HUB mule, C_DAI / D_USDC claim holders) keep per-account ladders separate. Overflow-triggering sizes are the escrow's own live balances. Public surface the PoC calls (verified Notional V1): The mint-from-empty-from path is the bug: Notional creates CASH_PAYER on from and CASH_RECEIVER on to regardless of prior holdings. Netting value ≈ 2^128 - 1 through a uint128 ladder wraps. CertiK's public note matches: mintfCashPair(1) rounds a −1 liability to 0 in DAI→

**Loss: $1.727M — 69,257.372677950923155658 DAI + 1,658,524.864122 USDC (exact) output.txt.** Bug class: **vuln/arithmetic/overflow · vuln/logic/missing-validation · vuln/input-validation/missing**.

| Field | Value |
|---|---|
| Date | Ethereum / fork 25,900,219 / 2026-09-03 |
| Chain / block | Ethereum / fork 25,900,219 / 2026-09-03 |
| Vulnerable contract | ERC-1155 trade proxy 0xBbA89957…f08 · Portfolios 0x0A472111…920 · Escrow 0x9abd0b88…683 |
| Attacker | 0xDaCC235a494750193695A111D715c2ca12b5Ce38 |
| Attack tx | TX1 0xe1589a19…d60a (block 25,900,220) mints overflowed fCash. TX2 0xc3f3e318…4efa (block 25,900,234) settles + withdraws |
| Loss | $1.727M — 69,257.372677950923155658 DAI + 1,658,524.864122 USDC (exact) output.txt |
| Bug class | vuln/arithmetic/overflow · vuln/logic/missing-validation · vuln/input-validation/missing |

## Sources (analysis articles)

1. **Registry write-up** — `2026-09-NotionalFinance_exp/NotionalFinance_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-09-NotionalFinance_exp" (rewrite)

Notional V1 books an ERC-1155 fCash transfer as a minted pair: a CASH_PAYER (debt / short, assetType 2) on from and a CASH_RECEIVER (claim / long, assetType 3) on to — even when from never held the token. Escrow nets each account's fCash in uint128 cash ladders. Minting a short of value ~2^128 overflows that ladder. The offsetting long on a helper account is then a real cash claim. After the near-market maturity (ts 1788480000, ~73s after TX1), Portfolios.settleMaturedAssets + Escrow.withdraw pull the escrow's entire DAI and USDC balances. Two permissionless txs from the attacker EOA. Four helper contracts (A1 seed counterparty, B_HUB mule, C_DAI / D_USDC claim holders) keep per-account ladders separate. Overflow-triggering sizes are the escrow's own live balances. Public surface the PoC calls (verified Notional V1): The mint-from-empty-from path is the bug: Notional creates CASH_PAYER on from and CASH_RECEIVER on to regardless of prior holdings. Netting value ≈ 2^128 - 1 through a uint128 ladder wraps. CertiK's public note matches: mintfCashPair(1) rounds a −1 liability to 0 in DAI→

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-09-NotionalFinance_exp`: loss $1.727M — 69,257.372677950923155658 DAI + 1,658,524.864122 USDC (exact) output.txt; date Ethereum / fork 25,900,219 / 2026-09-03.
- Registry classes: `vuln/arithmetic/overflow · vuln/logic/missing-validation · vuln/input-validation/missing`.
