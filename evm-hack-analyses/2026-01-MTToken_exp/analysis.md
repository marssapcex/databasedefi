# 2026-01 — MTToken: MT Token Exploit — Fee-on-Transfer Overcharge Drains the AMM Pair via skim()+sync()

**Incident summary:** MetaverseToken (MT) is a fee-on-transfer ERC20. On a normal transfer it takes a 5% fee (transactFeeValue = amount × 5 / 100) and is *supposed* to split that 5% among three "contractor" fee recipients. But the split percentages stored in ContractorsFee[setType=0] are [1000, 1200, 2200] — i.e. 1000%, 1200% and 2200% of the fee, totalling 4400% of transactFeeValue (≈ 220% of the transfer amount). There is no check that the shares sum to ≤ 100, and the function only deducts a single transactFeeValue from the recipient's credited amount (MetaverseToken.sol:907-925). The net effect: every MT transfer debits the *sender* ~315% of the nominal amount — 95% reaches the recipient and ~220% is shovelled to the three fee wallets. This is normally just a punitive sell-tax that users eat. It becomes catastrophic when the AMM pair itself is the sender of an MT transfer, because the pair has no idea its balance just dropped by 3.15× the amount it intended to move. The attacker engineers exactly that: 1. Flash-loan ~11.76M USDT from Moolah. 2. Buy MT directly from the pair (pair.swap) using 189,727 US

**Loss: ~36,995.24 USDT net pool loss (gross USDT pulled from pair: ~226,722.24 USDT, the rest recycled to repay the flash loan).** Bug class: **vuln/arithmetic/overflow · vuln/logic/fee-calculation**.

| Field | Value |
|---|---|
| Date | BSC / 74,937,080 / Jan 2026 (fork at 74,937,079) |
| Chain / block | BSC / 74,937,080 / Jan 2026 (fork at 74,937,079) |
| Vulnerable contract | MetaverseToken (MT) — 0x2f3f25046Ea518d1E524B8fB6147c656D6722CeD |
| Victim / pool | MT/USDT PancakeV2 pair — 0xbf4707B7f9F53e3aAE29Bf2558CB373419Ef4D45 |
| Attacker | 0xe918a1784ceca08e51a1b740f4036fd149339811 |
| Attacker contract | 0xb64f5d49656fae38655ef2e3c2e3768ddb5f3d5c |
| Attack tx | 0xe1e6aa5332deaf0fa0a3584113c17bedc906148730cbbc73efae16306121687b (CertiK SkyLens) |
| Loss | ~36,995.24 USDT net pool loss (gross USDT pulled from pair: ~226,722.24 USDT, the rest recycled to repay the flash loan) |
| Bug class | vuln/arithmetic/overflow · vuln/logic/fee-calculation |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-MTToken_exp/MTToken_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-MTToken_exp" (rewrite)

MetaverseToken (MT) is a fee-on-transfer ERC20. On a normal transfer it takes a 5% fee (transactFeeValue = amount × 5 / 100) and is *supposed* to split that 5% among three "contractor" fee recipients. But the split percentages stored in ContractorsFee[setType=0] are [1000, 1200, 2200] — i.e. 1000%, 1200% and 2200% of the fee, totalling 4400% of transactFeeValue (≈ 220% of the transfer amount). There is no check that the shares sum to ≤ 100, and the function only deducts a single transactFeeValue from the recipient's credited amount (MetaverseToken.sol:907-925). The net effect: every MT transfer debits the *sender* ~315% of the nominal amount — 95% reaches the recipient and ~220% is shovelled to the three fee wallets. This is normally just a punitive sell-tax that users eat. It becomes catastrophic when the AMM pair itself is the sender of an MT transfer, because the pair has no idea its balance just dropped by 3.15× the amount it intended to move. The attacker engineers exactly that: 1. Flash-loan ~11.76M USDT from Moolah. 2. Buy MT directly from the pair (pair.swap) using 189,727 US

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-MTToken_exp`: loss ~36,995.24 USDT net pool loss (gross USDT pulled from pair: ~226,722.24 USDT, the rest recycled to repay the flash loan); date BSC / 74,937,080 / Jan 2026 (fork at 74,937,079).
- Registry classes: `vuln/arithmetic/overflow · vuln/logic/fee-calculation`.
