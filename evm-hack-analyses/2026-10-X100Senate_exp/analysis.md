# 2026-10 — X100Senate: X100 Senate — two flash-bought seats pass a same-block vote that dumps treasury X into the attacker's pool

**Incident summary:** X100's treasury is governed by a three-seat Senate. A seat is "freeze X and call applyForSenate". There is no timelock between propose, vote, and execute, and the proposer is already a Yes. Two seats are a majority. The attacker flash-borrows 1,942,457.64 USDT from Aave V3 output.txt:373, buys 38,200.000002 X on the deep Uniswap V3 X/USDT pool for 1,942,356.637245 USDT output.txt:403, output.txt:412, and splits it across two contracts. Each freezes 19,000.000001 X and pays the 100 X candidacy fee output.txt:461, output.txt:491. Both isSenator checks then succeed output.txt:567. They create a Pancake V3 X/USDT pool at sqrtPriceX96 = 806000000000000000000000000 and seed it with 100 USDT only, ticks [-100000, -92000] output.txt:616. Senator A proposes v3Swap of 400,000 X into that pool with amountOutMinimum = 0. Senator B votes. execute(7) runs in the same call and the treasury receives 35.675313 USDT for the 400,000 X output.txt:681, output.txt:698. Burning the position returns 399,986.799998 X and 64.324680 USDT output.txt:776, output.txt:782. Selling 131,702.92 X on the deep pool ret

**Loss: 4,749,726.037865 USDT output.txt:357, output.txt:872. The test says the historical tx netted 4,749,726.10 USDT. Difference 0.062135 USDT. The assert allows 1 USDT of slack output.txt:881.** Bug class: **vuln/governance · vuln/access-control · vuln/defi · vuln/logic**.

| Field | Value |
|---|---|
| Date | Ethereum / fork parent 26,263,021 / block.timestamp 1,792,851,107 = 2026-10-24 14:11:47 UTC output.txt:361, output.txt:363 |
| Chain / block | Ethereum / fork parent 26,263,021 / block.timestamp 1,792,851,107 = 2026-10-24 14:11:47 UTC output.txt:361, output.txt:363 |
| Vulnerable contract | X100 Senate / Freezer / DexTreasury, one contract 0x79F35A33FE2813414851c4Ae8daeacD14d822A46. v3Swap delegatecalls impl 0xcd5762AC6013fA762782ac1797Ab09152C1028e8 output.txt:683. Test says Sourcify-verified. sources/ in this folder is empty |
| Victim / pool | 0x100A2C7F45Fd48e217fdcE72e658dc78Fd43A100, 6 decimals |
| Attacker | 0x7ec2afdF3eC5964899894f8D58afa95cbB8FfD63. The PoC pays this address directly output.txt:872 |
| Attack tx | 0x38c60844f1923d53fdce7d99e9bc2a2d8c73a08e793341dfbb479f8cc74d81d0 block 26,263,022 |
| Loss | 4,749,726.037865 USDT output.txt:357, output.txt:872. The test says the historical tx netted 4,749,726.10 USDT. Difference 0.062135 USDT. The assert allows 1 USDT of slack output.txt:881 |
| Bug class | vuln/governance · vuln/access-control · vuln/defi · vuln/logic |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-X100Senate_exp/X100Senate_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-X100Senate_exp" (rewrite)

X100's treasury is governed by a three-seat Senate. A seat is "freeze X and call applyForSenate". There is no timelock between propose, vote, and execute, and the proposer is already a Yes. Two seats are a majority. The attacker flash-borrows 1,942,457.64 USDT from Aave V3 output.txt:373, buys 38,200.000002 X on the deep Uniswap V3 X/USDT pool for 1,942,356.637245 USDT output.txt:403, output.txt:412, and splits it across two contracts. Each freezes 19,000.000001 X and pays the 100 X candidacy fee output.txt:461, output.txt:491. Both isSenator checks then succeed output.txt:567. They create a Pancake V3 X/USDT pool at sqrtPriceX96 = 806000000000000000000000000 and seed it with 100 USDT only, ticks [-100000, -92000] output.txt:616. Senator A proposes v3Swap of 400,000 X into that pool with amountOutMinimum = 0. Senator B votes. execute(7) runs in the same call and the treasury receives 35.675313 USDT for the 400,000 X output.txt:681, output.txt:698. Burning the position returns 399,986.799998 X and 64.324680 USDT output.txt:776, output.txt:782. Selling 131,702.92 X on the deep pool ret

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-X100Senate_exp`: loss 4,749,726.037865 USDT output.txt:357, output.txt:872. The test says the historical tx netted 4,749,726.10 USDT. Difference 0.062135 USDT. The assert allows 1 USDT of slack output.txt:881; date Ethereum / fork parent 26,263,021 / block.timestamp 1,792,851,107 = 2026-10-24 14:11:47 UTC output.txt:361, output.txt:363.
- Registry classes: `vuln/governance · vuln/access-control · vuln/defi · vuln/logic`.
