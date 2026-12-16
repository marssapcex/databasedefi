# 2026-01 — Truebit: Truebit Exploit — Inverted getPurchasePrice Lets Anyone Buy TRU For Free, Then Sell For ETH

**Incident summary:** Truebit's bonding-curve pool prices TRU purchases with a function getPurchasePrice(amount) whose arithmetic is inverted: instead of returning numerator / denominator, it returns denominator / numerator, where the numerator grows with the requested amount (it contains 200·A·R·T + 100·A²·R). For a sufficiently large amount, the numerator exceeds the (fixed) denominator and integer division floors the price to 0. So buyTRU(amount) becomes free: pass a big enough amount, pay 0 wei, and the token contract mints that amount of TRU straight to you. But the *sell* side is honest — sellTRU(amount) pays out a proportional share of the pool's ETH reserve: payout = reserve · amount / totalSupply. The asymmetry is total. The attacker, starting from 1 ETH: 1. Reads the pool's live reserve (R), TRU totalSupply (T) and THETA (75). 2. Computes the smallest amount that floors getPurchasePrice to 0. 3. buyTRU(amount) — pays 0 ETH, receives amount TRU (minted, totalSupply jumps to T+amount). 4. sellTRU(amount) — burns it back, the pool pays out R · amount / (T+amount) ETH (~50–99% of the whole reserve,

**Loss: 8,539.41 ETH drained from the bonding-curve pool (the PoC starts with 1 ETH and ends with 8,540.41 ETH).** Bug class: **vuln/logic/price-calculation · vuln/arithmetic/division-before-multiply**.

| Field | Value |
|---|---|
| Date | Ethereum mainnet / 24,191,018 / 2026-01-08 |
| Chain / block | Ethereum mainnet / 24,191,018 / 2026-01-08 |
| Vulnerable contract | Truebit bonding-curve pool proxy 0x764C64b2A09b09Acb100B80d8c505Aa6a0302EF2 — explorer (logic impl 0xC186e6F0163e21be057E95aA135eDD52508D14d3, unverified) |
| Victim / pool | The pool's own ETH reserve (slot 154) — sole counterparty for buyTRU/sellTRU |
| Attacker | 0x6C8EC8f14bE7C01672d31CFa5f2CEfeAB2562b50 |
| Attacker contract | 0x1De399967B206e446B4E9AeEb3Cb0A0991bF11b8 |
| Attack tx | 0xcd4755645595094a8ab984d0db7e3b4aabde72a5c87c4f176a030629c47fb014 |
| Loss | 8,539.41 ETH drained from the bonding-curve pool (the PoC starts with 1 ETH and ends with 8,540.41 ETH) |
| Bug class | vuln/logic/price-calculation · vuln/arithmetic/division-before-multiply |

## Sources (analysis articles)

1. **Registry write-up** — `2026-01-Truebit_exp/Truebit_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-01-Truebit_exp" (rewrite)

Truebit's bonding-curve pool prices TRU purchases with a function getPurchasePrice(amount) whose arithmetic is inverted: instead of returning numerator / denominator, it returns denominator / numerator, where the numerator grows with the requested amount (it contains 200·A·R·T + 100·A²·R). For a sufficiently large amount, the numerator exceeds the (fixed) denominator and integer division floors the price to 0. So buyTRU(amount) becomes free: pass a big enough amount, pay 0 wei, and the token contract mints that amount of TRU straight to you. But the *sell* side is honest — sellTRU(amount) pays out a proportional share of the pool's ETH reserve: payout = reserve · amount / totalSupply. The asymmetry is total. The attacker, starting from 1 ETH: 1. Reads the pool's live reserve (R), TRU totalSupply (T) and THETA (75). 2. Computes the smallest amount that floors getPurchasePrice to 0. 3. buyTRU(amount) — pays 0 ETH, receives amount TRU (minted, totalSupply jumps to T+amount). 4. sellTRU(amount) — burns it back, the pool pays out R · amount / (T+amount) ETH (~50–99% of the whole reserve,

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-01-Truebit_exp`: loss 8,539.41 ETH drained from the bonding-curve pool (the PoC starts with 1 ETH and ends with 8,540.41 ETH); date Ethereum mainnet / 24,191,018 / 2026-01-08.
- Registry classes: `vuln/logic/price-calculation · vuln/arithmetic/division-before-multiply`.
