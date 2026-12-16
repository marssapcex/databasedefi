# 2026-02 — LAXO_Token: LAXO Token Exploit — Uncompensated Pool-Side Burn on Every Sell Breaks x·y = k

**Incident summary:** LAXOToken is a deflationary "tax token." Whenever someone sells (transfers LAXO *to* the PancakeSwap pair), its _transfer override doesn't just tax the seller — it burns up to 95% of the sale amount directly out of the AMM pair's own balance and then calls pair.sync() (contracts_LAXOToken.sol:106-113). This is an *un-compensated* deletion of one side of the pool's reserves: it destroys LAXO sitting in the pair without any matching USDT outflow, then forces the pair to accept the reduced LAXO balance as its new reserve. The constant-product invariant x·y = k collapses in whoever-holds-LAXO's favor. The attacker, funded by a flash loan of 350,000 USDT: 1. Buys 43.2M LAXO from the pool with the flash-loaned USDT (a normal swap). The pool's LAXO reserve drops from 95.3M → 52.0M; its USDT reserve rises to 770K. 2. Sells almost all of that LAXO back into the pool in a single transfer. This trips the token's sell branch, which burns ~41.07M LAXO straight out of the pair (to 0xdead) and sync()s. The pool's LAXO reserve crashes 52.0M → ~13.1M while the USDT side stays high — so LAXO becomes a

**Loss: ~137,320 USDT (BSC-USD) drained from the LAXO/USDT PancakeSwap pair.** Bug class: **vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price**.

| Field | Value |
|---|---|
| Date | BSC / 82,730,141 / Feb 2026 |
| Chain / block | BSC / 82,730,141 / Feb 2026 |
| Vulnerable contract | LAXOToken — 0x62951CaD7659393BF07fbe790cF898A3B6d317CB |
| Victim / pool | LAXO/USDT PancakeSwap-V2 pair — 0xF05a6361e6F851BbFf39C4f1d9aD4b661d3180B3 |
| Attacker | 0x17f9132E66A78b93195b4B186702Ad18Fdcd6E3D |
| Attacker contract | 0x6588ACB7dd37887C707C08AC710A82c9F9A7C1E9 |
| Attack tx | 0xd58f3ef6414b59f95f55dae1acb3d5d6e626acf5333917c6d43fe422d98ac7d3 |
| Loss | ~137,320 USDT (BSC-USD) drained from the LAXO/USDT PancakeSwap pair |
| Bug class | vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price |

## Sources (analysis articles)

1. **Registry write-up** — `2026-02-LAXO_Token_exp/LAXO_Token_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-02-LAXO_Token_exp" (rewrite)

LAXOToken is a deflationary "tax token." Whenever someone sells (transfers LAXO *to* the PancakeSwap pair), its _transfer override doesn't just tax the seller — it burns up to 95% of the sale amount directly out of the AMM pair's own balance and then calls pair.sync() (contracts_LAXOToken.sol:106-113). This is an *un-compensated* deletion of one side of the pool's reserves: it destroys LAXO sitting in the pair without any matching USDT outflow, then forces the pair to accept the reduced LAXO balance as its new reserve. The constant-product invariant x·y = k collapses in whoever-holds-LAXO's favor. The attacker, funded by a flash loan of 350,000 USDT: 1. Buys 43.2M LAXO from the pool with the flash-loaned USDT (a normal swap). The pool's LAXO reserve drops from 95.3M → 52.0M; its USDT reserve rises to 770K. 2. Sells almost all of that LAXO back into the pool in a single transfer. This trips the token's sell branch, which burns ~41.07M LAXO straight out of the pair (to 0xdead) and sync()s. The pool's LAXO reserve crashes 52.0M → ~13.1M while the USDT side stays high — so LAXO becomes a

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-02-LAXO_Token_exp`: loss ~137,320 USDT (BSC-USD) drained from the LAXO/USDT PancakeSwap pair; date BSC / 82,730,141 / Feb 2026.
- Registry classes: `vuln/logic/incorrect-order-of-operations · vuln/oracle/spot-price`.
