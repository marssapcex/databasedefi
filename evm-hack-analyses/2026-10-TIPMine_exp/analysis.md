# 2026-10 — TIPMine: TIPMine — permissionless mine() burns TIP out of the Pancake pair and sync() leaves the SOL reserve in place

**Incident summary:** TIPMine is the public "mine" function for the TIP token. Once a day it releases 2% of the unmined supply. On the first call, lastMineTime is 0, so the timer is already open. Eighty percent of that release is burned and the rest is pushed to staking, nodes, a foundation, and a partner. Both the burn and the distributions take the TIP from pool, the Pancake V2 pair, and then pool.call(sync()). sync() sets reserves to current balances. It does not preserve x * y = k. Removing TIP and syncing leaves the SOL side unchanged, so TIP becomes expensive in SOL. The attacker holds TIP across that call and sells it back. SOL here is a BEP-20, 0x570A5D26f7765Ecb712C0924E4De545B89fD43dF, 18 decimals, not native Solana. The pair is 0xb1E0FB4129314F3AEDAeD1a4061B22c20b3F1219 (token0 TIP, token1 SOL). The router is Pancake V2 0x10ED43C718714eb63d5aA57B78B54704E256024E. The trace starts with 100,000,000,000 TIP and 715.000715000715000715 SOL in the pair output.txt:6–output.txt:7. After buying TIP, dumping 35,121 SOL in, and calling mine(), the TIP reserve is 53,839.578961186330694175 and the SOL reser

**Loss: Reconstructed profit 706.253909658913182860 SOL output.txt:12, output.txt:395. On-chain the EOA received 667.228863551156127021 SOL output.txt:13. The gap is the flash-loan cost that deal'd principal does not pay. The po.** Bug class: **vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check**.

| Field | Value |
|---|---|
| Date | BNB Chain (chain id 56) / fork block 128,188,933 / 17 October 2026, 14:47:45 UTC (trace deadline 1792248465) |
| Chain / block | BNB Chain (chain id 56) / fork block 128,188,933 / 17 October 2026, 14:47:45 UTC (trace deadline 1792248465) |
| Vulnerable contract | TIPMine 0x412c7bd213D4feA88b582A8A0E5B80e2F2d10993. TIP token 0x36D75b5A8c724B692FBA78aC2dd8cE933c0e1F4E |
| Attacker | 0x96bB3276f74Fd736a8BC89DF5B934F5b7F3Ef6ce |
| Attacker contract | On-chain 0xdaB0622E6bbbE2ac7E54f1269Fa87014f8dA5F04. PoC is the test contract 0x7FA9385bE102ac3EAc297483Dd6233D62b3e1496 |
| Attack tx | 0xa7b879b5d4252fa5b518db1f81be8a5cc670c5b978c7626fa287c0a1f37895a3, block 128,188,934 |
| Loss | Reconstructed profit 706.253909658913182860 SOL output.txt:12, output.txt:395. On-chain the EOA received 667.228863551156127021 SOL output.txt:13. The gap is the flash-loan cost that deal'd principal does not pay. The pool's SOL reserve ends at 8.746805341801817855 output.txt:11, down from 715.000715000715000715 output.txt:7 |
| Bug class | vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check |

## Sources (analysis articles)

1. **Registry write-up** — `2026-10-TIPMine_exp/TIPMine_exp.md` — <https://github.com/marssapcex/contracts>

> The section below is a full English rewrite of the registry's technical write-up (facts and figures preserved; wording are our own).

---

## 1. Registry — "2026-10-TIPMine_exp" (rewrite)

TIPMine is the public "mine" function for the TIP token. Once a day it releases 2% of the unmined supply. On the first call, lastMineTime is 0, so the timer is already open. Eighty percent of that release is burned and the rest is pushed to staking, nodes, a foundation, and a partner. Both the burn and the distributions take the TIP from pool, the Pancake V2 pair, and then pool.call(sync()). sync() sets reserves to current balances. It does not preserve x * y = k. Removing TIP and syncing leaves the SOL side unchanged, so TIP becomes expensive in SOL. The attacker holds TIP across that call and sells it back. SOL here is a BEP-20, 0x570A5D26f7765Ecb712C0924E4De545B89fD43dF, 18 decimals, not native Solana. The pair is 0xb1E0FB4129314F3AEDAeD1a4061B22c20b3F1219 (token0 TIP, token1 SOL). The router is Pancake V2 0x10ED43C718714eb63d5aA57B78B54704E256024E. The trace starts with 100,000,000,000 TIP and 715.000715000715000715 SOL in the pair output.txt:6–output.txt:7. After buying TIP, dumping 35,121 SOL in, and calling mine(), the TIP reserve is 53,839.578961186330694175 and the SOL reser

---

## Addendum — the registry reproduction in numbers

- Registry entry `2026-10-TIPMine_exp`: loss Reconstructed profit 706.253909658913182860 SOL output.txt:12, output.txt:395. On-chain the EOA received 667.228863551156127021 SOL output.txt:13. The gap is the flash-loan cost that deal'd principal does not pay. The pool's SOL reserve ends at 8.746805341801817855 output.txt:11, down from 715.000715000715000715 output.txt:7; date BNB Chain (chain id 56) / fork block 128,188,933 / 17 October 2026, 14:47:45 UTC (trace deadline 1792248465).
- Registry classes: `vuln/access-control/missing-auth · vuln/logic/incorrect-state-transition · vuln/logic/missing-check`.
